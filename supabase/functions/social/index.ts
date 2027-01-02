// Posts what the social radar planned, through Buffer, and brings back the numbers.
// Deploy: supabase functions deploy social --no-verify-jwt
//
// Two ways in:
//   POST {"do":"tick"}      every 5 minutes from pg_cron, with the secret kept in the Vault (supabase/social-radar.sql)
//   PUT ?ticket=&path=      a picture or video from the daily run, with a pass that lasts 30 minutes
//
// Why Buffer: TikTok keeps posts from unreviewed apps private and doesn't review apps made for one's own accounts.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const BUFFER = Deno.env.get("BUFFER_URL") || "https://api.buffer.com";
const TYPES: Record<string, string> = { jpg: "image/jpeg", gif: "image/gif", mp4: "video/mp4" };

type Post = {
  id: number; platform: "instagram" | "tiktok"; format: string; kind: string; title: string; caption: string;
  media: { path: string; alt?: string }[]; cover_ms: number | null; buffer_id: string | null; sent_at: string; metrics_at: string | null;
};
type Channels = Record<string, { id: string; name: string }>;

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const must = async <T>(q: PromiseLike<{ data: T; error: { message: string } | null }>) => {
  const { data, error } = await q;
  if (error) throw new Error("Database: " + error.message);
  return data;
};

// Constant-time compare, so the secret can't be guessed one character at a time.
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (!y.length || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// Buffer said no, so nothing was posted. Any other error leaves that open.
class Refused extends Error {}

async function buffer(key: string, query: string, variables: Record<string, unknown> = {}, wait = 25000) {
  const r = await fetch(BUFFER, {
    method: "POST", signal: AbortSignal.timeout(wait),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, variables }),
  });
  const out = await r.json().catch(() => null);
  if (r.status === 401 || r.status === 403) throw new Refused("Buffer didn't accept the key. Make a new one and connect again.");
  if (r.status === 429) throw new Refused("Buffer's limit for now is used up.");
  if (r.status >= 400 && r.status < 500) throw new Refused("Buffer refused the request: " + (out?.errors?.[0]?.message ?? r.status));
  if (!r.ok || !out) throw new Error("Buffer answered " + r.status);
  if (out.errors?.length && !out.data) throw new Refused(out.errors[0].message);
  return out.data;
}

async function findChannels(key: string): Promise<Channels> {
  const { account } = await buffer(key, "query { account { organizations { id } } }");
  const found: Channels = {};
  for (const o of account.organizations) {
    const { channels } = await buffer(key, "query Channels($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service } }", { o: o.id });
    for (const c of channels) if ((c.service === "instagram" || c.service === "tiktok") && !found[c.service]) found[c.service] = { id: c.id, name: c.displayName || c.name };
  }
  return found;
}

export function postInput(p: Post, channelId: string) {
  const story = p.format === "story", file = (path: string) => `${URL_}/storage/v1/object/public/social/${path}`;
  return {
    // Instagram takes no caption, link or sticker on a Story that goes out by itself.
    channelId, ...(story ? {} : { text: p.caption }), schedulingType: "automatic", mode: "shareNow", needsApproval: false, aiAssisted: true,
    assets: p.media.map((m) => m.path.endsWith(".mp4")
      ? { video: { url: file(m.path), ...(p.cover_ms != null ? { metadata: { thumbnailOffset: p.cover_ms } } : {}) } }
      : { image: { url: file(m.path), metadata: { altText: m.alt || p.title } } }),
    // isBrandOrganic is TikTok's "promotes your own business" label, which its rules ask for.
    metadata: p.platform === "instagram"
      ? { instagram: { type: story ? "story" : p.format === "video" ? "reel" : "post", shouldShareToFeed: !story } }
      : { tiktok: { isBrandOrganic: true, ...(p.format === "video" ? {} : { title: p.title.slice(0, 90) }) } },
  };
}

async function send(key: string, p: Post, channelId: string) {
  let change: Record<string, unknown>;
  try {
    const { createPost: r } = await buffer(key,
      "mutation Post($input: CreatePostInput!) { createPost(input: $input) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }",
      { input: postInput(p, channelId) }, 45000);
    change = r?.post?.id ? { buffer_id: r.post.id } : { status: "failed", error: r?.message || "Buffer refused the post." };
  } catch (e) {
    // After a timeout the post may still be out. It's never sent again by itself, and find() looks for it.
    change = e instanceof Refused ? { status: "failed", error: e.message } : { status: "unsure", error: "Buffer didn't answer. Check the account before posting it again." };
  }
  await must(db.from("social_posts").update(change).eq("id", p.id));
}

// Buffer can take a post and answer too late. This looks for those in its own list, and only reads.
type Listed = { id: string; text: string | null; createdAt: string; channelId: string };
export function match(p: Post, channelId: string, listed: Listed[], taken: Set<string>) {
  const at = Date.parse(p.sent_at), words = (t: string | null) => (t || "").replace(/\s+/g, " ").trim();
  return listed.find((b) => {
    const late = Date.parse(b.createdAt) - at;
    return b.channelId === channelId && !taken.has(b.id) && late > -6e4 && late < 6e5 && words(b.text) === (p.format === "story" ? "" : words(p.caption));
  });
}

async function find(key: string, channels: Channels, posts: Post[]) {
  const { account } = await buffer(key, "query { account { organizations { id } } }"), listed: Listed[] = [];
  const oldest = Math.min(...posts.map((p) => Date.parse(p.sent_at)));
  let all = true;
  for (const o of account.organizations) {
    const { posts: r } = await buffer(key, "query Recent($input: PostsInput!) { posts(first: 50, input: $input) { pageInfo { hasNextPage } edges { node { id text createdAt channelId } } } }",
      { input: { organizationId: o.id, sort: [{ field: "createdAt", direction: "desc" }], filter: { channelIds: Object.values(channels).map((c) => c.id) } } });
    const got = (r?.edges || []).map((e: { node: Listed }) => e.node) as Listed[];
    listed.push(...got);
    if (!r || (r.pageInfo.hasNextPage && !got.some((b) => Date.parse(b.createdAt) < oldest))) all = false;
  }
  console.log(`find: ${posts.length} in doubt, ${listed.length} in Buffer's list, newest ${listed[0]?.createdAt}, oldest ${listed.at(-1)?.createdAt}`);
  const known = await must(db.from("social_posts").select("buffer_id").not("buffer_id", "is", null)) as { buffer_id: string }[], taken = new Set(known.map((k) => k.buffer_id));
  for (const p of posts) {
    const b = channels[p.platform] && match(p, channels[p.platform].id, listed, taken);
    if (b) { taken.add(b.id); p.buffer_id = b.id; }
    const change = b ? { buffer_id: b.id } : all && channels[p.platform] && Date.now() - Date.parse(p.sent_at) > 12e5 ? { status: "failed", error: "Buffer never got it, so it didn't go out." } : null;
    if (change) await must(db.from("social_posts").update(change).eq("id", p.id).eq("status", "unsure"));
  }
}

// Asks about many posts in one request, because Buffer counts requests.
async function follow(key: string, posts: Post[]) {
  for (let i = 0; i < posts.length; i += 20) {
    const part = posts.slice(i, i + 20), ids = Object.fromEntries(part.map((p, n) => ["i" + n, p.buffer_id]));
    const data = await buffer(key, `query Follow(${part.map((_, n) => `$i${n}: PostId!`).join(", ")}) { ${part.map((_, n) =>
      `p${n}: post(input: { id: $i${n} }) { status externalLink sentAt error { message } metrics { type name value unit } metricsUpdatedAt }`).join(" ")} }`, ids);
    for (let n = 0; n < part.length; n++) {
      const b = data["p" + n], p = part[n];
      if (!b) continue;
      const change: Record<string, unknown> = {};
      if (b.status === "sent") Object.assign(change, { status: "live", live_url: b.externalLink, sent_at: b.sentAt || p.sent_at, error: null });
      if (b.status === "error") Object.assign(change, { status: "failed", error: b.error?.message || "The network refused the post." });
      if (b.metrics) Object.assign(change, { metrics: Object.fromEntries(b.metrics.map((m: { type: string; value: number }) => [m.type, m.value])) });
      if (b.status === "sent") change.metrics_at = new Date().toISOString();
      if (Object.keys(change).length) await must(db.from("social_posts").update(change).eq("id", p.id));
    }
  }
}

async function tick(key: string) {
  const s = await must(db.from("social_settings").select("*").single()) as { channels: Channels; checked_at: string | null; buffer_error: string | null };
  let channels = s.channels;
  const age = s.checked_at ? Date.now() - Date.parse(s.checked_at) : Infinity, both = channels.instagram && channels.tiktok;
  // Look again once a day, and every half hour while an account is missing.
  if (age > (both && !s.buffer_error ? 864e5 : 18e5)) {
    try {
      channels = await findChannels(key);
      await must(db.from("social_settings").update({ channels, buffer_error: null, checked_at: new Date().toISOString() }).eq("id", true));
    } catch (e) {
      await must(db.from("social_settings").update({ buffer_error: (e as Error).message, checked_at: new Date().toISOString() }).eq("id", true));
      if (e instanceof Refused) return { error: "Buffer said no" };
    }
  }
  const due = await must(db.rpc("social_claim", { p_platforms: Object.keys(channels) })) as Post[];
  for (const p of due) await send(key, p, channels[p.platform].id);

  const lost = await must(db.from("social_posts").select("*").eq("status", "unsure").is("buffer_id", null).gt("sent_at", new Date(Date.now() - 3 * 864e5).toISOString())) as Post[];
  if (lost.length) await find(key, channels, lost).catch((e) => console.error("find: " + (e as Error).message));

  const waiting = await must(db.from("social_posts").select("*").in("status", ["sending", "unsure"]).not("buffer_id", "is", null).gt("sent_at", new Date(Date.now() - 3 * 864e5).toISOString())) as Post[];
  const counted = await must(db.from("social_posts").select("*").eq("status", "live").not("buffer_id", "is", null)
    .gt("sent_at", new Date(Date.now() - 30 * 864e5).toISOString()).lt("metrics_at", new Date(Date.now() - 72e6).toISOString())) as Post[];
  const ask = [...waiting, ...counted];
  if (ask.length) await follow(key, ask);
  return { posted: due.length, asked: ask.length };
}

async function upload(req: Request, q: URLSearchParams) {
  const path = q.get("path") || "", ticket = q.get("ticket") || "", ext = path.split(".").pop()!;
  if (!(await must(db.rpc("social_ticket_ok", { p_ticket: ticket })))) return reply({ error: "This pass has run out." }, 401);
  if (!/^[a-z0-9-]+\/[a-z0-9-]+\.(jpg|gif|mp4)$/.test(path)) return reply({ error: "Not a path this takes." }, 400);
  const { error } = await db.storage.from("social").upload(path, await req.arrayBuffer(), { contentType: TYPES[ext], upsert: true, cacheControl: "300" });
  return error ? reply({ error: error.message }, 400) : reply({ path });
}

Deno.serve(async (req) => {
  try {
    if (req.method === "PUT") return await upload(req, new URL(req.url).searchParams);
    if (req.method !== "POST") return reply({ error: "Not found" }, 404);
    const keys = await must(db.rpc("social_keys")) as { secret: string | null; buffer: string | null };
    if (!same(req.headers.get("x-social-secret") || "", keys.secret || "")) return reply({ error: "Not allowed" }, 401);
    if (!keys.buffer) return reply({ posted: 0 });
    return reply(await tick(keys.buffer));
  } catch (e) {
    console.error(e);
    return reply({ error: "Something went wrong" }, 500);
  }
});
