// The Social view: what the radar wants to post, when, and how it went. Everything comes from the admin-only functions in
// supabase/social-radar.sql. Like the rest of this page, this file is public and holds no data.
const Social = (() => {
  const FILES = 'https://yupvlozyvvdectcwzzxb.supabase.co/storage/v1/object/public/social/';
  const at = (id) => document.getElementById(id), NET = {instagram: 'Instagram', tiktok: 'TikTok'};
  const KIND = {trend: 'On a trend', 'how-to': 'How to', motivation: 'Motivation', promo: 'About the app'}, FORM = {picture: 'picture', carousel: 'carousel', video: 'video', story: 'Story'};
  const TOPIC = {football: 'Football', basketball: 'Basketball', kids: 'Kids and sport', format: 'Formats people are copying', calendar: 'Calendar'};
  let sb, data, timer;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const act = (text, on) => { const b = make('button', 'mb-act', text); b.type = 'button'; b.addEventListener('click', () => on(b)); return b; };
  const day = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
  const tell = (text) => { at('so-said').textContent = text; };
  function flash(b, text) { const was = b.dataset.was || b.textContent; b.dataset.was = was; b.textContent = text; tell(text); clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = was; }, 2400); }
  const link = (text, href) => { const a = make('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

  async function change(b, args, said) {
    b.disabled = true;
    const {error} = await sb.rpc('admin_social_post', args);
    b.disabled = false;
    if (error) { if (error.code === 'P0002') { await load(); tell('That post had already changed.'); } else flash(b, "Didn't save. Try again"); return false; }
    tell(said); await load(); return true;
  }
  const state = (p) => p.status === 'live' ? (p.by_hand ? 'Posted by you' : 'Posted') : p.status === 'planned' ? (data.connected && data.settings.autopost && data.settings.channels[p.platform] ? 'Goes out by itself' : 'Waiting')
    : {held: 'On hold', sending: 'Going out now', failed: "Didn't go out", unsure: 'Needs a look', missed: 'Not posted', skipped: 'Skipped'}[p.status];

  function media(p) {
    const box = make('div', 'so-media');
    p.media.forEach((m) => {
      if (m.path.endsWith('.mp4')) { const v = make('video'); v.controls = true; v.preload = 'metadata'; v.playsInline = true; v.src = FILES + m.path + (p.cover_ms != null ? '#t=' + p.cover_ms / 1000 : ''); v.setAttribute('aria-label', m.alt || p.title); box.append(v); }
      else { const i = make('img'); i.src = FILES + m.path; i.alt = m.alt || ''; i.loading = 'lazy'; i.width = 1080; i.height = p.format === 'story' ? 1920 : 1350; box.append(i); }
    });
    if (p.media.length > 1) { box.tabIndex = 0; box.setAttribute('role', 'group'); box.setAttribute('aria-label', `${p.media.length} pictures, scroll sideways`); }
    return box;
  }
  function editor(p, body, back) {
    const f = make('form', 'so-edit mb-form'), id = 'so-e' + p.id;
    f.noValidate = true;
    const field = (label, tag, type, value) => { const d = make('div'), l = make('label', 'lb', label), i = make(tag); l.htmlFor = i.id = id + label[0]; if (type) i.type = type; i.value = value; d.append(l, i); return [d, i]; };
    const [d1, dayIn] = field('Day', 'input', 'date', p.day), [d2, timeIn] = field('Time in Lisbon', 'input', 'time', p.time), [d3, capIn] = field('Caption', 'textarea', '', p.caption), row = make('div', 'so-when'), err = make('p', 'mb-err'), save = make('button', 'mb-btn', 'Save');
    dayIn.min = data.today; capIn.rows = 9; capIn.maxLength = 2200; save.type = 'submit'; err.setAttribute('role', 'alert'); err.id = id + 'err';
    [dayIn, timeIn, capIn].forEach((i) => i.setAttribute('aria-describedby', err.id));
    d3.hidden = p.format === 'story'; row.append(d1, d2); const acts = make('div', 'so-acts'); acts.append(save, act('Cancel', back)); f.append(row, d3, err, acts);
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      if (!d3.hidden && !capIn.value.trim()) { err.textContent = 'Write a caption.'; capIn.focus(); return; }
      if (!dayIn.value || !timeIn.value) { err.textContent = 'Pick a day and a time.'; (dayIn.value ? timeIn : dayIn).focus(); return; }
      save.disabled = true; save.textContent = 'Saving';
      const {error} = await sb.rpc('admin_social_post', {p_id: p.id, p_do: 'edit', p_day: dayIn.value, p_time: timeIn.value, p_caption: capIn.value});
      save.disabled = false; save.textContent = 'Save';
      if (error) { const past = error.code === '22008'; err.textContent = past ? 'That time has passed. Pick a later one.' : "It wasn't saved. Check your connection and try again."; if (past) timeIn.focus(); return; }
      tell('Saved'); load();
    });
    body.replaceChildren(f); dayIn.focus();
  }
  function detail(p) {
    const body = make('div', 'so-body'), text = make('div', 'so-text');
    text.append(p.caption ? make('p', 'so-cap', p.caption) : make('p', 'mb-sub', 'A Story has no caption, and is gone after a day.'));
    const why = make('p', 'mb-sub'); why.append(make('b', '', 'Why this, now. '), p.why); text.append(why);
    text.append(make('p', 'mb-sub', `Radar score ${p.score} of 100. Out of 5: right for our parents ${+p.fit}, talked about now ${+p.heat}, worth sending on ${+p.share}, leads to a sign-up ${+p.signup}.`));
    if (p.error) text.append(make('p', 'mb-err', p.error));
    const acts = make('div', 'so-acts'), open = ['planned', 'held', 'missed', 'failed'].includes(p.status);
    if (open) acts.append(act('Edit', () => editor(p, body, () => body.replaceWith(detail(p)))));
    if (p.status === 'planned') acts.append(act('Hold', (b) => change(b, {p_id: p.id, p_do: 'hold'}, 'On hold')));
    if (p.status === 'held') acts.append(act('Let it go out', (b) => change(b, {p_id: p.id, p_do: 'release'}, 'Back in the plan')));
    if (open) acts.append(act('Skip', (b) => change(b, {p_id: p.id, p_do: 'skip'}, 'Skipped')));
    if (p.live_url && /^https:\/\//.test(p.live_url)) acts.append(link(`Open on ${NET[p.platform]}`, p.live_url));
    if (acts.childNodes.length) text.append(acts);
    if (open || p.status === 'unsure') {
      const d = make('details', 'so-hand'), s = make('summary', '', 'Post it by hand'), a = make('div', 'so-acts');
      if (p.caption) a.append(act('Copy caption', async (b) => { try { await navigator.clipboard.writeText(p.caption); flash(b, 'Copied'); } catch (e) { flash(b, "Couldn't copy"); } }));
      p.media.forEach((m, i) => a.append(link(m.path.endsWith('.mp4') ? 'Save video' : p.media.length > 1 ? `Save ${i + 1}` : 'Save picture', FILES + m.path + '?download')));
      a.append(act("It's posted", (b) => change(b, {p_id: p.id, p_do: 'by_hand'}, 'Marked as posted')));
      d.append(s, a); text.append(d);
    }
    body.append(media(p), text); return body;
  }
  const about = (p) => `${KIND[p.kind]}, ${FORM[p.format]}. For ${p.audience}.`;
  function item(p, opened) {
    const d = make('details', 'so-post' + (['failed', 'unsure', 'missed'].includes(p.status) ? ' bad' : ['held', 'skipped'].includes(p.status) ? ' off' : '')), s = make('summary');
    d.dataset.id = p.id;
    s.append(make('b', 'so-time', p.time), make('span', 'so-name', p.title), make('span', 'so-net', NET[p.platform]), make('span', 'so-state', state(p)), make('span', 'so-about', about(p)));
    d.append(s);
    // Pictures and videos are only fetched for a post that is open.
    const fill = () => { if (d.open && d.childNodes.length === 1) d.append(detail(p)); };
    d.open = opened; fill(); d.addEventListener('toggle', fill); return d;
  }
  function draw() {
    const s = data.settings, got = Object.keys(NET).filter((n) => s.channels[n]), missing = Object.keys(NET).filter((n) => !s.channels[n]).map((n) => NET[n]);
    const opened = new Set([...document.querySelectorAll('.so-post[open]')].map((d) => d.dataset.id)), first = !document.querySelector('.so-post');
    at('so-lead').textContent = !data.connected ? 'Nothing goes out by itself yet, because Buffer isn\'t connected. Until then you can post by hand from here.'
      : s.buffer_error ? s.buffer_error
      : !s.checked_at ? 'Buffer is connected. Looking for your accounts, which can take a minute.'
      : !s.autopost ? 'Posting is paused. Nothing goes out until you switch it back on.'
      : got.length === 2 ? 'Posts go out by themselves on Instagram and TikTok, at the times below.'
      : got.length ? `Posts go out by themselves on ${NET[got[0]]}. Connect ${missing[0]} in Buffer to add it. It's picked up within half an hour.`
      : 'Buffer is connected, but there\'s no Instagram or TikTok account in it. Add them there. They\'re picked up within half an hour.';
    const sw = at('so-switch'); sw.replaceChildren();
    if (data.connected) sw.append(
      act(s.autopost ? 'Pause posting' : 'Start posting again', async (b) => { b.disabled = true; const {error} = await sb.rpc('admin_social_autopost', {p_on: !s.autopost}); b.disabled = false; if (error) flash(b, "Didn't change. Try again"); else load(); }),
      act('Disconnect Buffer', async (b) => { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to disconnect'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Disconnect Buffer'; }, 4000); return; } b.disabled = true; const {error} = await sb.rpc('admin_social_connect', {p_key: ''}); b.disabled = false; if (error) flash(b, "Didn't disconnect. Try again"); else load(); }));
    at('so-connect').hidden = data.connected && !s.buffer_error;

    const today = data.posts.filter((p) => p.day === data.today), next = data.posts.filter((p) => p.day > data.today), past = data.posts.filter((p) => p.day < data.today && p.status !== 'skipped').reverse();
    at('so-today').replaceChildren(...today.length ? today.map((p) => item(p, first ? !['skipped', 'live'].includes(p.status) : opened.has(String(p.id)))) : [make('p', 'mb-sub', 'Nothing planned for today.')]);
    const days = [...new Set(next.map((p) => p.day))];
    at('so-next').replaceChildren(...days.length ? days.flatMap((d) => [make('h4', '', day(d)), ...next.filter((p) => p.day === d).map((p) => item(p, opened.has(String(p.id))))]) : [make('p', 'mb-sub', 'The next plan is made in the morning.')]);
    at('so-saw').replaceChildren(...data.signals.length ? data.signals.map((g) => {
      const li = make('li'), dots = make('span', 'so-heat'), t = make('div');
      dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', `${g.heat} of 5 for how much people talk about it`);
      for (let i = 0; i < 5; i++) dots.append(make('i', i < g.heat ? 'y' : ''));
      t.append(make('b', '', g.title), make('p', 'mb-sub', g.why)); const f = make('p', 'mb-sub', TOPIC[g.topic] + '. ');
      if (g.source_url && /^https:\/\//.test(g.source_url)) f.append(link(new URL(g.source_url).hostname.replace('www.', ''), g.source_url));
      t.append(f); li.append(dots, t); return li;
    }) : [make('li', 'mb-sub', 'Nothing yet. The radar looks every morning.')]);
    drawPast(past, today);
  }
  function drawPast(past, today) {
    const rows = [...today.filter((p) => p.status === 'live'), ...past], box = at('so-past');
    if (!rows.length) { box.replaceChildren(make('p', 'mb-sub', 'Reach, shares and saves show here the day after a post goes out.')); return; }
    const wrap = make('div', 'mb-scroll'), t = make('table', 'mb-t'), h = t.createTHead().insertRow(), b = t.createTBody(), pick = (m, ...k) => { const f = k.find((x) => m && m[x] != null); return f ? Math.round(m[f]).toLocaleString('en-GB') : ''; };
    ['Day', 'Post', 'Seen', 'Shares', 'Saves'].forEach((n, i) => h.append(make('th', i > 1 ? 'r' : '', n)));
    rows.slice(0, 40).forEach((p) => {
      const r = b.insertRow(), name = make('td'), done = p.status === 'live';
      r.append(make('td', '', new Date(p.day + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'})), name);
      name.append(p.live_url && /^https:\/\//.test(p.live_url) ? link(p.title, p.live_url) : p.title, make('span', 'so-small', `${NET[p.platform]}, ${p.time}${done ? p.by_hand ? ', by hand' : '' : '. ' + state(p)}`));
      [pick(p.metrics, 'reach', 'viewers', 'views', 'impressions'), pick(p.metrics, 'shares', 'reposts'), pick(p.metrics, 'saves')].forEach((v) => r.append(make('td', 'r', v)));
    });
    wrap.append(t); box.replaceChildren(wrap);
  }
  async function load() {
    clearTimeout(timer);
    const {data: d, error} = await sb.rpc('admin_social');
    if (error) { at('so-lead').textContent = "The plan didn't load. Reload the page to try again."; return; }
    data = d; draw();
    if (d.connected && !d.settings.checked_at) timer = setTimeout(load, 5000);
  }
  at('so-connect').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = at('so-key'), err = at('so-key-error'), go = e.target.querySelector('[type=submit]');
    err.textContent = '';
    if (key.value.trim().length < 16 || /\s/.test(key.value.trim())) { err.textContent = 'Paste the whole key from Buffer.'; key.focus(); return; }
    go.disabled = true; go.textContent = 'Connecting';
    const {error} = await sb.rpc('admin_social_connect', {p_key: key.value});
    go.disabled = false; go.textContent = 'Connect';
    if (error) { err.textContent = "The key wasn't saved. Check your connection and try again."; return; }
    key.value = ''; tell('Connected'); load();
  });
  return {start(client) { sb = client; load(); }};
})();
