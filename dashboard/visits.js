// From social to Myneball: how many people came from Instagram and TikTok, and how far they got. The totals come from PostHog
// through admin_social_visits() (supabase/social-visits.sql). This file is public and holds no data.
const Visits = (() => {
  const at = (id) => document.getElementById(id), nets = [['instagram', 'a', 'Instagram'], ['tiktok', 'l', 'TikTok']];
  const STEPS = [['visitors', 'Opened Myneball'], ['accounts', 'Made an account'], ['players', 'Added a player'], ['checkouts', 'Started checkout'], ['tickets', 'Bought a Season Ticket']];
  const WHY = {key: "PostHog didn't accept the key. Make a new one that can read queries, and connect again.", limit: "PostHog's limit for this hour is used up. Try again later.", late: "PostHog didn't answer. Reload the page to try again."};
  let sb, data = null, range = 28;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const say = (text) => at('sv-steps').replaceChildren(make('p', 'mb-sub', text));

  function draw(days) {
    range = days || range;
    if (!data) return;
    at('sv-connect').hidden = data.connected && data.error !== 'key'; at('sv-off').hidden = !data.connected; at('sv-note').hidden = !data.connected || !!data.error;
    if (!data.connected) { at('sv-steps').replaceChildren(); return; }
    if (data.error) return say(WHY[data.error] || WHY.late);
    const from = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10), rows = data.rows.filter((r) => r.day > from);
    const sum = (f, net) => rows.filter((r) => !net || r.network === net).reduce((n, r) => n + r[f], 0), most = sum('visitors');
    if (!most) return say('Nobody who came from Instagram or TikTok has been counted in this time.');
    at('sv-steps').replaceChildren(...STEPS.map(([f, name]) => {
      const s = make('div', 'mb-step'), l = make('span', '', name + ' '), bar = make('u', 'sv-bar');
      if (sum(f)) l.append(make('em', '', nets.filter(([n]) => sum(f, n)).map(([n, , label]) => `${sum(f, n)} from ${label}`).join(', ')));
      nets.forEach(([n, c]) => { if (!sum(f, n)) return; const i = make('i', c); i.style.width = 100 * sum(f, n) / most + '%'; bar.append(i); });
      s.append(l, make('b', '', sum(f).toLocaleString('en-GB')), bar); return s;
    }));
  }
  async function load() {
    const {data: d, error} = await sb.rpc('admin_social_visits');
    if (error) { say("These numbers didn't load. Reload the page to try again."); return; }
    data = d; draw();
  }
  at('sv-connect').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = at('sv-key'), err = at('sv-key-error'), go = e.target.querySelector('[type=submit]');
    err.textContent = '';
    if (!/^phx_[A-Za-z0-9]{20,200}$/.test(key.value.trim())) { err.textContent = 'Paste the whole personal key from PostHog. It starts with phx_.'; key.focus(); return; }
    go.disabled = true; go.textContent = 'Connecting';
    const {error} = await sb.rpc('admin_social_visits_connect', {p_key: key.value.trim()});
    if (error) err.textContent = "The key wasn't saved. Check your connection and try again."; else { key.value = ''; await load(); }
    go.disabled = false; go.textContent = 'Connect';
  });
  at('sv-off').addEventListener('click', async () => {
    const b = at('sv-off');
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to disconnect'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Disconnect PostHog'; }, 4000); return; }
    b.disabled = true; const {error} = await sb.rpc('admin_social_visits_connect', {p_key: ''}); b.disabled = false;
    if (error) b.textContent = "Didn't disconnect. Try again"; else load();
  });
  return {start(client) { sb = client; load(); }, draw};
})();
