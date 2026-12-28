// Sends the Myneball welcome email through Resend, once a parent's email is confirmed.
// It's called by the database trigger in supabase/welcome-email.sql, never by the app.
// Deploy: supabase functions deploy welcome-email --no-verify-jwt
// Secrets (set with `supabase secrets set`, never committed):
//   RESEND_API_KEY      a Resend API key with "Sending access" only
//   MAIL_FROM           optional, defaults to Myneball <hello@mail.myneball.com>
//   MAIL_REPLY_TO       optional, where replies go
// The shared secret the trigger sends is read from the Vault (welcome_email_secret) through
// public.welcome_hook_secret(), which only the service role can call. WELCOME_HOOK_SECRET overrides it.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const APP_URL = "https://nunograzina10.github.io/mineball/";
const WORDMARK = "https://nunograzina10.github.io/mineball/email/wordmark.png";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );

const FROM = Deno.env.get("MAIL_FROM") || "Myneball <hello@mail.myneball.com>";

let cachedSecret = Deno.env.get("WELCOME_HOOK_SECRET") || "";
async function hookSecret() {
  if (!cachedSecret) {
    const { data } = await admin.rpc("welcome_hook_secret");
    cachedSecret = typeof data === "string" ? data : "";
  }
  return cachedSecret;
}

// Constant-time compare, so the secret can't be guessed one character at a time.
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

const STEPS = [
  "Add your player and set a grown-up PIN. The PIN keeps rewards, messages and settings for you.",
  "Before each training or match, your player opens Myneball and gets three goals picked for their age.",
  "Afterwards they check in on how it went and earn stars. You can set a reward for them to save up for.",
];

function html(name: string, email: string, canReply: boolean) {
  const hi = name ? `Hi ${esc(name)},` : "Hi,";
  const steps = STEPS.map((s, i) => `
              <tr>
                <td valign="top" style="width:30px;padding:0 0 14px;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:22px;font-weight:700;line-height:1.1;color:#e8c26a;">${i + 1}</td>
                <td valign="top" style="padding:0 0 14px;font-family:Barlow,Arial,sans-serif;font-size:16px;line-height:1.5;color:#f1edfa;">${s}</td>
              </tr>`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Your Myneball account is ready</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&family=Barlow:wght@400;600&display=swap" rel="stylesheet">
<style>
  body { margin: 0; padding: 0; background: #0f0b1a; }
  a { color: #e8c26a; }
  .btn:focus { outline: 2px solid #e8c26a; outline-offset: 3px; }
  @media (max-width: 480px) { .pad { padding-left: 22px !important; padding-right: 22px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:#0f0b1a;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Add your player and you're set for the next training.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0f0b1a;">
  <tr>
    <td align="center" style="padding:32px 12px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
        <tr>
          <td class="pad" style="padding:0 32px 22px;">
            <img src="${WORDMARK}" width="137" height="39" alt="Myneball" style="display:block;border:0;width:137px;height:auto;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:700;color:#f1edfa;">
          </td>
        </tr>
        <tr>
          <td class="pad" style="background:#1a1429;border-top:3px solid #e8c26a;border-radius:4px 4px 14px 14px;padding:30px 32px 32px;font-family:Barlow,Arial,sans-serif;color:#f1edfa;">
            <h1 style="margin:0 0 18px;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:28px;font-weight:700;line-height:1.1;color:#f1edfa;">Your Myneball account is ready</h1>
            <p style="margin:0 0 12px;font-size:16px;line-height:1.55;color:#f1edfa;">${hi}</p>
            <p style="margin:0 0 22px;font-size:16px;line-height:1.55;color:#f1edfa;">Your email is confirmed. Here is what happens next.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;">${steps}
            </table>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="background:#6b3df0;border-radius:10px;">
                  <a class="btn" href="${APP_URL}" style="display:inline-block;padding:14px 26px;font-family:Barlow,Arial,sans-serif;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open Myneball</a>
                </td>
              </tr>
            </table>
            <p style="margin:24px 0 0;font-size:14px;line-height:1.55;color:#a49cbc;">On a phone, open it in the browser and add it to your home screen, so your player finds it before training.${canReply ? " Something not working? Reply to this email." : ""}</p>
          </td>
        </tr>
        <tr>
          <td class="pad" style="padding:22px 32px 0;font-family:Barlow,Arial,sans-serif;font-size:13px;line-height:1.55;color:#a49cbc;">
            You're getting this because a Myneball account was made with ${esc(email)}. This is the only email we send when you sign up.
          </td>
        </tr>
        <tr>
          <td class="pad" style="padding:12px 32px 0;font-family:Barlow,Arial,sans-serif;font-size:13px;line-height:1.55;color:#a49cbc;">
            Myneball sets small goals for young football and basketball players before each training and match.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function text(name: string, email: string, canReply: boolean) {
  return [
    name ? `Hi ${name},` : "Hi,",
    "",
    "Your email is confirmed. Here is what happens next.",
    "",
    ...STEPS.map((s, i) => `${i + 1}. ${s}`),
    "",
    `Open Myneball: ${APP_URL}`,
    "",
    "On a phone, open it in the browser and add it to your home screen, so your player finds it before training." +
    (canReply ? " Something not working? Reply to this email." : ""),
    "",
    `You're getting this because a Myneball account was made with ${email}. This is the only email we send when you sign up.`,
  ].join("\n");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = await hookSecret();
  if (!secret || !same(req.headers.get("x-welcome-secret") ?? "", secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let userId = "";
  try {
    userId = String((await req.json()).user_id ?? "");
  } catch { /* handled below */ }
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return new Response("Bad request", { status: 400 });

  // Read the user from Auth rather than trusting the request body for the address.
  const { data, error } = await admin.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user?.email) return new Response("No such user", { status: 404 });
  if (!user.email_confirmed_at) return new Response("Email not confirmed", { status: 409 });
  if (user.app_metadata?.welcome_sent_at) return new Response("Already sent", { status: 200 });

  const meta = user.user_metadata ?? {};
  const name = String(meta.name || meta.full_name || "").trim().slice(0, 60);
  const replyTo = Deno.env.get("MAIL_REPLY_TO") || "";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      // Resend drops a repeat with the same key for 24 hours, so a retried trigger can't send twice.
      "Idempotency-Key": `welcome/${user.id}`,
    },
    body: JSON.stringify({
      from: FROM,
      to: [user.email],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: "Your Myneball account is ready",
      html: html(name, user.email, !!replyTo),
      text: text(name, user.email, !!replyTo),
      tags: [{ name: "kind", value: "welcome" }],
    }),
  });
  if (!res.ok) {
    console.error("Resend refused the welcome email", res.status, await res.text());
    return new Response("Send failed", { status: 502 });
  }

  // Remember it on the account, so a later change of email doesn't send it again.
  await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { ...user.app_metadata, welcome_sent_at: new Date().toISOString() },
  });
  return new Response("Sent", { status: 200 });
});
