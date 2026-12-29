// Control centre. Everything shown comes from admin_dashboard() in Supabase, which checks on the server that the person
// signed in is an admin (supabase/admin-dashboard.sql). Hiding things here protects nothing, so never put data in this file.
(() => {
if (location.hostname === 'nunograzina10.github.io' || location.hostname === 'www.myneball.com') { location.replace('https://myneball.com/dashboard/' + location.hash); return; }
const SUPABASE_URL = 'https://yupvlozyvvdectcwzzxb.supabase.co', SUPABASE_KEY = 'sb_publishable_dzPgQvPJh4YprzJer-b9Rw_GTP9FlNx';

// Measured by hand, middle of 3 loads from a fast connection. Update the date on the page with it.
const SPEED = [{device: 'Phone', lcp_ms: 428}, {device: 'Laptop', lcp_ms: 396}];

// Sources, worked-out tables, drawings and filters. A drawing runs when its data or a filter changes, and only while it is on screen.
const board = (() => {
  const calcs = {}, draws = {}, watchers = [], first = {range: 28, sport: '', type: '', family: '', skill: '', on: ''};
  let source = null, cache = {}, params = {...first};
  const run = (name) => document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => { if (source && !el.closest('[hidden]')) draws[name](el); });
  const all = () => { if (!source) return; watchers.forEach((f) => f()); Object.keys(draws).forEach(run); };
  const read = (id) => id in source ? source[id] : id in cache ? cache[id] : (cache[id] = calcs[id].fn(...calcs[id].inputs.map(read)));
  return {all, calc: (id, c) => { calcs[id] = c; }, draw: (name, f) => { if (f) draws[name] = f; else run(name); }, onData: (f) => watchers.push(f),
    data: (id) => source ? {status: 'ok', data: read(id)} : {status: 'loading', data: null},
    params: () => ({...params}), setParams: (p) => { params = {...params, ...p}; cache = {}; all(); },
    load: (s) => { source = s; cache = {}; all(); }};
})();

// Worked out from the sources
board.calc('checkins', {inputs: ['results'], fn: (results) => {
  const all = new Map();
  results.forEach((r) => {
    if (!all.has(r.checkin)) all.set(r.checkin, {checkin: r.checkin, day: r.day, hour: r.hour, family: r.family, sport: r.sport, type: r.type, feel: r.feel, stars: r.stars, did: 0, goals: 0});
    const c = all.get(r.checkin); c.goals += 1; if (r.result === 'did') c.did += 1;
  });
  return [...all.values()];
}});
board.calc('overview', {inputs: ['families', 'checkins', 'results', 'totals'], fn: (families, checkins, results, totals) => {
  if (!totals.length) return [];
  const ago = (n) => new Date(Date.parse(totals[0].today) - n * 864e5).toISOString().slice(0, 10);
  const now = checkins.filter((c) => c.day > ago(7));
  return [{families: families.length, active_7d: new Set(now.map((c) => c.family)).size, checkins_7d: now.length,
    checkins_prev: checkins.filter((c) => c.day <= ago(7) && c.day > ago(14)).length,
    goals_did: results.filter((r) => r.result === 'did').length, goals_all: results.length,
    new_28d: families.filter((f) => f.joined > ago(28)).length,
    paid: families.filter((f) => f.ticket === 'Yearly' || f.ticket === 'Monthly').length}];
}});
board.calc('weeks', {inputs: ['families', 'checkins', 'totals'], fn: (families, checkins, totals) => {
  if (!totals.length) return [];
  const t = Date.parse(totals[0].today), monday = t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5, iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return Array.from({length: 8}, (_, i) => {
    const from = iso(monday - (7 - i) * 6048e5), to = iso(monday - (6 - i) * 6048e5);
    const inside = checkins.filter((c) => c.day >= from && c.day < to);
    return {week: from, checkins: inside.length, active: new Set(inside.map((c) => c.family)).size, accounts: families.filter((f) => f.joined < to).length, joined: families.filter((f) => f.joined >= from && f.joined < to).length};
  });
}});
board.calc('days', {inputs: ['checkins', 'totals'], fn: (checkins, totals) => totals.length ? Array.from({length: 28}, (_, i) => {
  const day = new Date(Date.parse(totals[0].today) - (27 - i) * 864e5).toISOString().slice(0, 10);
  return {day, checkins: checkins.filter((c) => c.day === day).length};
}) : []});
board.calc('attention', {inputs: ['families', 'results', 'totals', 'overview'], fn: (families, results, totals, overview) => {
  if (!totals.length || !overview.length) return [];
  const o = overview[0], out = [], ago = (n) => new Date(Date.parse(totals[0].today) - n * 864e5).toISOString().slice(0, 10);
  const add = (n, one, many, view, bad) => { if (n > 0) out.push({n, text: n === 1 ? one : many, view, bad: !!bad}); };
  add(families.filter((f) => f.ticket_status === 'past_due').length, 'Season Ticket payment is overdue', 'Season Ticket payments are overdue', 'tickets', true);
  add(families.filter((f) => f.checkins > 0 && f.last_checkin <= ago(14)).length, "family has played before but hasn't checked in for 2 weeks", "families have played before but haven't checked in for 2 weeks", 'signups');
  add(families.filter((f) => f.checkins === 0 && f.players > 0 && f.joined <= ago(7)).length, 'family added a player over a week ago and never checked in', 'families added a player over a week ago and never checked in', 'signups');
  add(families.filter((f) => f.players === 0).length, 'account has no player yet', 'accounts have no player yet', 'signups');
  add(totals[0].confirm_sent - totals[0].confirm_done, "account hasn't confirmed its email", "accounts haven't confirmed their email", 'messages');
  add(o.checkins_prev - o.checkins_7d, 'check-in fewer than the week before', 'check-ins fewer than the week before', 'play');
  const skills = {};
  results.forEach((r) => { const s = skills[r.skill] || (skills[r.skill] = {skill: r.skill, tries: 0, missed: 0}); s.tries += 1; if (r.result !== 'did') s.missed += 1; });
  const hard = Object.values(skills).filter((s) => s.tries >= 3 && s.missed / s.tries >= 0.5).sort((a, b) => b.missed / b.tries - a.missed / a.tries)[0];
  if (hard) add(hard.missed, `of ${hard.tries} ${hard.skill} goals wasn't done, the hardest skill so far`, `of ${hard.tries} ${hard.skill} goals weren't done, the hardest skill so far`, 'play');
  return out.slice(0, 4);
}});
board.calc('picked', {inputs: ['results', 'totals'], fn: (results, totals) => {
  if (!totals.length) return [];
  const p = board.params(), from = new Date(Date.parse(totals[0].today) - (p.range || 28) * 864e5).toISOString().slice(0, 10);
  return results.filter((r) => r.day > from && (!p.sport || r.sport === p.sport) && (!p.type || r.type === p.type) && (!p.family || r.family === p.family));
}});
board.calc('picked_checkins', {inputs: ['picked'], fn: (picked) => {
  const all = new Map(), felt = ['Loved it', 'Good', 'Okay', 'Tough'];
  picked.forEach((r) => {
    if (!all.has(r.checkin)) all.set(r.checkin, {checkin: r.checkin, day: r.day, hour: r.hour, family: r.family, type: r.type, felt: felt[r.feel] || '', stars: r.stars, did: 0, goals: 0});
    const c = all.get(r.checkin); c.goals += 1; if (r.result === 'did') c.did += 1;
  });
  return [...all.values()];
}});
board.calc('play_total', {inputs: ['picked', 'picked_checkins'], fn: (picked, picked_checkins) => [{checkins: picked_checkins.length, families: new Set(picked_checkins.map((c) => c.family)).size, did: picked.filter((r) => r.result === 'did').length, goals: picked.length}]});
board.calc('buckets', {inputs: ['picked_checkins', 'totals'], fn: (picked_checkins, totals) => {
  if (!totals.length) return [];
  const range = board.params().range || 28, step = range > 28 ? 7 : 1, t = Date.parse(totals[0].today), iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const last = step === 7 ? t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5 : t, n = step === 7 ? Math.ceil(range / 7) + 1 : range;
  return Array.from({length: n}, (_, i) => {
    const from = iso(last - (n - 1 - i) * step * 864e5), to = iso(last - (n - 2 - i) * step * 864e5), inside = picked_checkins.filter((c) => c.day >= from && c.day < to);
    return {from, to, training: inside.filter((c) => c.type === 'Training').length, matches: inside.filter((c) => c.type !== 'Training').length};
  });
}});
board.calc('heat', {inputs: ['picked_checkins'], fn: (picked_checkins) => ['Morning', 'Afternoon', 'Evening'].flatMap((part, p) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((weekday, d) => ({weekday, part, checkins: picked_checkins.filter((c) => (new Date(c.day).getUTCDay() + 6) % 7 === d && (c.hour < 12 ? 0 : c.hour < 18 ? 1 : 2) === p).length})))});
board.calc('feelings', {inputs: ['picked_checkins'], fn: (picked_checkins) => ['Loved it', 'Good', 'Okay', 'Tough'].map((felt) => ({felt, checkins: picked_checkins.filter((c) => c.felt === felt).length}))});
board.calc('skill_results', {inputs: ['picked'], fn: (picked) => ['Passing', 'Dribbling', 'Shooting', 'Defending', 'Teamwork', 'Mindset'].map((skill) => {
  const r = picked.filter((x) => x.skill === skill);
  return {skill, tries: r.length, did: r.filter((x) => x.result === 'did').length, almost: r.filter((x) => x.result === 'almost').length, not_yet: r.filter((x) => x.result === 'not').length};
}).filter((r) => r.tries).sort((a, b) => b.tries - a.tries)});
board.calc('goal_results', {inputs: ['picked'], fn: (picked) => {
  const skill = board.params().skill, all = new Map();
  picked.filter((r) => !skill || r.skill === skill).forEach((r) => { if (!all.has(r.goal)) all.set(r.goal, {goal: r.goal, skill: r.skill, tries: 0, did: 0}); const g = all.get(r.goal); g.tries += 1; if (r.result === 'did') g.did += 1; });
  return [...all.values()].sort((a, b) => a.did / a.tries - b.did / b.tries || b.tries - a.tries);
}});
board.calc('log', {inputs: ['picked_checkins'], fn: (picked_checkins) => {
  const on = (board.params().on || '').split('/');
  return picked_checkins.filter((c) => !on[1] || (c.day >= on[0] && c.day < on[1])).sort((a, b) => b.day.localeCompare(a.day) || b.hour - a.hour);
}});
board.calc('funnel', {inputs: ['families'], fn: (families) => [
  {step: 'Made an account', families: families.length},
  {step: 'Added a player', families: families.filter((f) => f.players > 0).length},
  {step: 'Set goals for a session', families: families.filter((f) => f.planned || f.checkins > 0).length},
  {step: 'Checked in once', families: families.filter((f) => f.checkins > 0).length},
  {step: 'Checked in 3 times', families: families.filter((f) => f.checkins >= 3).length}]});
board.calc('presence', {inputs: ['families', 'checkins', 'weeks'], fn: (families, checkins, weeks) => [...families].sort((a, b) => (b.last_checkin || b.joined).localeCompare(a.last_checkin || a.joined)).slice(0, 20).flatMap((f) => weeks.map((w) => {
  const end = new Date(Date.parse(w.week) + 6048e5).toISOString().slice(0, 10);
  return {family: f.family, week: w.week, checkins: checkins.filter((c) => c.family === f.family && c.day >= w.week && c.day < end).length, joined: f.joined >= w.week && f.joined < end};
}))});
board.calc('tickets', {inputs: ['families'], fn: (families) => ['Yearly', 'Monthly', 'Given for free', 'Free plan'].map((plan) => ({plan, families: families.filter((f) => f.ticket === plan).length}))});
board.calc('monthly_value', {inputs: ['families'], fn: (families) => Math.round((families.filter((f) => f.ticket === 'Monthly').length * 4.99 + families.filter((f) => f.ticket === 'Yearly').length * 39.99 / 12) * 100) / 100});
board.calc('ticket_care', {inputs: ['families'], fn: (families) => [{overdue: families.filter((f) => f.ticket_status === 'past_due').length, cancelled: families.filter((f) => f.ticket_status === 'canceled').length}]});
board.calc('renewals', {inputs: ['families', 'totals'], fn: (families, totals) => totals.length ? families.filter((f) => f.ticket_until && f.ticket !== 'Free plan' && f.ticket_until >= totals[0].today).map((f) => ({family: f.family, plan: f.ticket, date: f.ticket_until})).sort((a, b) => a.date.localeCompare(b.date)) : []});
board.calc('mails', {inputs: ['totals'], fn: (totals) => totals.length ? [
  {email: 'Confirm sign-up', accounts: totals[0].confirm_sent, last: totals[0].confirm_last},
  {email: 'Reset password', accounts: totals[0].reset_sent, last: totals[0].reset_last},
  {email: 'Change email', accounts: totals[0].change_sent, last: totals[0].change_last}] : []});
board.calc('care', {inputs: ['families'], fn: (families) => [
  {what: 'Wrote a message', families: families.filter((f) => f.messages > 0).length, of: families.length},
  {what: 'Set up a reward', families: families.filter((f) => f.rewards > 0).length, of: families.length}]});

// Drawing
const ok = (id) => { const d = board.data(id); return d.status === 'ok' ? d.data : null; };
const wait = () => 'Loading';
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = (el, text) => el.replaceChildren(make('span', 'mb-sub', text));
const day = (s) => d3.utcFormat('%-d %b')(new Date(s));
const long = (s) => d3.utcFormat('%-d %b %Y')(new Date(s));
const ms = (v) => v >= 1000 ? (v / 1000).toFixed(1) + ' s' : Math.round(v) + ' ms';
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const value = (name, id, field) => board.draw(name, (el) => { const r = ok(id); el.textContent = r && r[0] ? Number(r[0][field]).toLocaleString('en-GB') : '—'; });
[['o-active', 'active_7d'], ['o-families', 'families'], ['o-checkins', 'checkins_7d'], ['o-prev', 'checkins_prev'], ['o-goals', 'goals_did'], ['o-goals_all', 'goals_all'], ['o-new', 'new_28d'], ['o-paid', 'paid']].forEach(([n, f]) => value(n, 'overview', f));
[['o-confirmed', 'confirm_done'], ['o-sent', 'confirm_sent'], ['t-codes', 'codes'], ['e-done', 'confirm_done'], ['h-db', 'db_mb']].forEach(([n, f]) => value(n, 'totals', f));
['checkins', 'families', 'did', 'goals'].forEach((f) => value('p-' + f, 'play_total', f));
board.draw('h-answer', (el) => { el.textContent = ms(ok('answer')); });
value('t-overdue', 'ticket_care', 'overdue'); value('t-cancelled', 'ticket_care', 'cancelled');
board.draw('t-value', (el) => { const d = board.data('monthly_value'); el.textContent = d.status === 'ok' ? '€' + d.data.toFixed(2) : '—'; });

const frame = (el, H, label) => { el.replaceChildren(); const W = el.clientWidth; return [d3.select(el).append('svg').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', label), W]; };
const tipper = (el, W) => { const t = d3.select(el).append('div').attr('class', 'mb-tip').attr('hidden', ''); return {
  show(text, x, y = 0) { t.attr('hidden', null).text(text); const w = t.node().offsetWidth; t.style('left', Math.max(0, Math.min(W - w, x - w / 2)) + 'px').style('top', y + 'px'); }, hide() { t.attr('hidden', ''); }}; };
const hover = (sel, on, off) => sel.on('pointerenter pointerdown', on).on('pointerleave', off);

// Stacked or single columns with a baseline, end labels and a tooltip
function columns(el, rows, {H, key, parts, tick, tip, every, pick, picked, numbers}) {
  const [svg, W] = frame(el, H, rows.map(tip).join('. ')), base = H - (tick ? 26 : 1), top = numbers ? 20 : 4;
  const total = (r) => d3.sum(parts, ([f]) => r[f]), x = d3.scaleBand(rows.map((r) => r[key]), [0, W]).paddingInner(.25).paddingOuter(.08), y = d3.scaleLinear([0, Math.max(3, d3.max(rows, total))], [base, top]);
  svg.append('line').attr('x2', W).attr('y1', base + .5).attr('y2', base + .5).style('stroke', 'var(--dim)');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(${x(r[key])},0)`).style('opacity', (r) => picked && picked !== `${r.from}/${r.to}` ? .35 : 1);
  g.each(function (r) { let at = 0; parts.forEach(([f, c]) => { if (!r[f]) return; d3.select(this).append('rect').attr('width', x.bandwidth()).attr('y', y(at + r[f]) + (at ? 0 : 0)).attr('height', Math.max(1, y(at) - y(at + r[f]) - (at ? 1.5 : 0))).style('fill', c); at += r[f]; }); });
  if (numbers && x.step() > 5 + 8 * String(d3.max(rows, total)).length) g.filter((r) => total(r) > 0).append('text').attr('class', 'v').attr('x', x.bandwidth() / 2).attr('y', (r) => y(total(r)) - 6).attr('text-anchor', 'middle').text(total);
  if (tick) { const n = every || Math.ceil(56 / x.step()); g.filter((r, i) => (rows.length - 1 - i) % n === 0).append('text').attr('x', x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', (r) => x(r[key]) + x.bandwidth() / 2 > W - 22 ? 'end' : x(r[key]) + x.bandwidth() / 2 < 22 ? 'start' : 'middle').attr('dx', (r) => { const c = x(r[key]) + x.bandwidth() / 2; return c > W - 22 ? W - c : c < 22 ? -c : 0; }).text((r) => tick(r[key])); }
  if (!tip || el.matches('.c')) return;
  const t = tipper(el, W), hit = g.append('rect').attr('x', -x.step() * .12).attr('width', x.step()).attr('height', H).style('fill', 'transparent');
  hover(hit, (e, r) => t.show(tip(r), x(r[key]) + x.bandwidth() / 2), t.hide);
  if (pick) hit.style('cursor', 'pointer').on('click', (e, r) => pick(r));
}
board.draw('trend', (el) => { const r = ok('weeks'); r ? columns(el, r, {H: 150, key: 'week', parts: [['checkins', 'var(--gold)']], tick: day, numbers: true, tip: (d) => `Week of ${day(d.week)}: ${count(d.checkins, 'check-in', 'check-ins')}`}) : say(el, wait('weeks')); });
board.draw('buckets', (el) => { const r = ok('buckets'); if (!r) return say(el, wait('buckets')); const p = board.params(), wk = p.range > 28;
  columns(el, r, {H: 230, key: 'from', parts: [['training', 'var(--vio)'], ['matches', 'var(--gold)']], tick: day, numbers: true, picked: p.on, tip: (d) => `${wk ? 'Week of ' : ''}${day(d.from)}: ${d.training} training, ${d.matches} matches`,
    pick: (d) => { const on = `${d.from}/${d.to}`; board.setParams({on: p.on === on ? '' : on}); if (p.on !== on) jump('#log'); }}); });
const nets = [['instagram', 'var(--vio)'], ['tiktok', '#c3b1ff']], seen = (d) => `${d.instagram.toLocaleString('en-GB')} on Instagram, ${d.tiktok.toLocaleString('en-GB')} on TikTok`;
board.draw('so-views', (el) => { const r = Social.results(); if (r) columns(el, r, {H: 230, key: 'from', parts: nets, tick: day, numbers: true, tip: (d) => `${Social.range() > 28 ? 'Week from ' : ''}${day(d.from)}: ${seen(d)}`}); });
board.draw('m-social', (el) => { const r = Social.results(28); if (r && Social.month() != null) columns(el, r, {H: 44, key: 'from', parts: nets, tip: (d) => `${day(d.from)}: ${seen(d)}`}); else el.replaceChildren(); });
board.draw('o-views', (el) => { const n = Social.month(); el.textContent = n == null ? '\u2014' : n.toLocaleString('en-GB'); });
board.draw('dots', (el) => { const o = ok('overview'); el.replaceChildren(); el.classList.toggle('bar', !!o && !!o[0] && o[0].families > 40); if (!o || !o[0]) return;
  const {families: n, active_7d: a} = o[0]; el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${a} of ${n} families`);
  if (n > 40) { const i = make('i', 'y'); i.style.width = 100 * a / n + '%'; el.append(i); } else for (let i = 0; i < n; i++) el.append(make('i', i < a ? 'y' : '')); });
board.draw('attention', (el) => { const r = ok('attention'); if (!r) return say(el, wait('attention')); if (!r.length) return say(el, 'Nothing needs you right now.');
  el.replaceChildren(...r.map((a) => { const b = make('button', a.bad ? 'bad' : ''); b.type = 'button'; b.append(make('b', '', a.n), make('span', '', a.text), make('em', '', 'Open ' + ({signups: 'Sign-ups'}[a.view] || a.view[0].toUpperCase() + a.view.slice(1)))); b.onclick = () => open(a.view); return b; })); });

board.draw('m-play', (el) => { const r = ok('days'); if (!r) return el.replaceChildren(); const [svg, W] = frame(el, 44, `${d3.sum(r, (d) => d.checkins)} check-ins in 28 days`), s = Math.min(W / 14, 22), most = Math.max(2, d3.max(r, (d) => d.checkins));
  svg.selectAll('rect').data(r).join('rect').attr('x', (d, i) => W - (14 - i % 14) * s).attr('y', (d, i) => i < 14 ? 22 - s : 22).attr('width', s - 3).attr('height', s - 3).attr('rx', 2).style('fill', (d) => d.checkins ? 'var(--gold)' : 'var(--line)').style('opacity', (d) => d.checkins ? .45 + .55 * d.checkins / most : 1); });
const stair = (el, H, big) => { const r = ok('weeks'); if (!r) return big ? say(el, wait('weeks')) : el.replaceChildren();
  const [svg, W] = frame(el, H, r.map((d) => `Week of ${day(d.week)}: ${d.accounts} accounts`).join('. ')), base = H - (big ? 26 : 2), end = W - (big ? 24 : 4), y = d3.scaleLinear([0, Math.max(3, d3.max(r, (d) => d.accounts))], [base, big ? 22 : 4]), w = end / r.length;
  let line = `M0 ${y(r[0].accounts)}`; r.forEach((d, i) => { line += `V${y(d.accounts)}H${(i + 1) * w}`; });
  svg.append('path').attr('d', `${line}V${base}H0Z`).style('fill', 'var(--vio)').style('opacity', .22);
  svg.append('path').attr('d', line).style('fill', 'none').style('stroke', 'var(--vio)').style('stroke-width', 2.5);
  if (!big) return; svg.append('line').attr('x2', W).attr('y1', base + .5).attr('y2', base + .5).style('stroke', 'var(--dim)');
  svg.append('text').attr('class', 'v').attr('x', end + 8).attr('y', y(r[7].accounts) + 5).text(r[7].accounts);
  const n = Math.ceil(56 / w); svg.selectAll('.t').data(r).join('text').filter((d, i) => (7 - i) % n === 0).attr('x', (d) => (r.indexOf(d) + .5) * w).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => day(d.week));
  svg.selectAll('.j').data(r.filter((d) => d.joined)).join('text').attr('class', 'v').attr('x', (d) => (r.indexOf(d) + .5) * w).attr('y', (d) => y(d.accounts) - 8).attr('text-anchor', 'middle').text((d) => '+' + d.joined);
  const t = tipper(el, W); hover(svg.append('g').selectAll('rect').data(r).join('rect').attr('x', (d, i) => i * w).attr('width', w).attr('height', H).style('fill', 'transparent'), (e, d) => t.show(`Week of ${day(d.week)}: ${d.joined} new, ${d.accounts} in all`, (r.indexOf(d) + .5) * w), t.hide); };
board.draw('growth', (el) => stair(el, 230, true)); board.draw('m-signups', (el) => stair(el, 44, false));

const strip = (el, parts, tall) => { const bar = make('div', 'mb-bar' + (tall ? ' tall' : '')); parts.filter((p) => p[1]).forEach(([c, n]) => { const s = make('span', c, tall ? n : ''); s.style.flex = n; bar.append(s); }); el.append(bar); };
const planClass = {Yearly: 'g', Monthly: 'l', 'Given for free': 'a', 'Free plan': 'n'};
board.draw('m-tickets', (el) => { const r = ok('tickets'); el.replaceChildren(); if (r) { strip(el, r.map((d) => [planClass[d.plan], d.families])); el.firstChild.style.marginTop = '11px'; } });
board.draw('m-messages', (el) => { const r = ok('totals'); el.replaceChildren(); if (r && r[0]) { strip(el, [['a', r[0].confirm_done], ['n', r[0].confirm_sent - r[0].confirm_done]]); el.firstChild.style.marginTop = '11px'; } });
board.draw('plans', (el) => { const r = ok('tickets'); if (!r) return say(el, wait('tickets')); el.replaceChildren(); if (!d3.sum(r, (d) => d.families)) return say(el, 'No accounts yet.'); strip(el, r.map((d) => [planClass[d.plan], d.families]), true);
  const key = make('p', 'mb-key'); r.forEach((d) => key.append(make('span', {Yearly: 'k-gold', Monthly: 'k-lil', 'Given for free': 'k-vio', 'Free plan': 'k-mut'}[d.plan], `${d.plan} ${d.families}`))); key.style.marginTop = '10px'; el.append(key); });
board.draw('renewals', (el) => { const r = ok('renewals'); if (!r) return say(el, wait('renewals')); if (!r.length) return say(el, 'No tickets with an end date.');
  const t0 = new Date(ok('totals')[0].today), [svg, W] = frame(el, 100, r.map((d) => `${d.family}, ${d.plan}, ${long(d.date)}`).join('. ')), x = d3.scaleUtc([t0, d3.max([d3.utcMonth.offset(t0, 12), ...r.map((d) => new Date(d.date))])], [8, W - 8]);
  svg.append('line').attr('x1', 8).attr('x2', W - 8).attr('y1', 62).attr('y2', 62).style('stroke', 'var(--dim)');
  const ticks = x.ticks(d3.utcMonth.every(W < 560 ? 3 : 2)); svg.selectAll('.t').data(ticks).join('text').attr('x', (d) => x(d)).attr('y', 88).attr('text-anchor', (d) => x(d) > W - 30 ? 'end' : x(d) < 24 ? 'start' : 'middle').text((d) => d3.utcFormat(d.getUTCMonth() === 0 ? '%b %Y' : '%b')(d));
  const t = tipper(el, W); hover(svg.selectAll('circle').data(r).join('circle').attr('cx', (d) => x(new Date(d.date))).attr('cy', 62).attr('r', 8).style('fill', (d) => d.plan === 'Yearly' ? 'var(--gold)' : 'var(--vio)').style('stroke', '#0f0b1a').style('stroke-width', 2), (e, d) => t.show(`${d.family}, ${d.plan}, ${long(d.date)}`, x(new Date(d.date)), 70), t.hide);
  const first = svg.append('text').attr('class', 'v').attr('y', 40).text(`Next: ${long(r[0].date)}`), w = first.node().getComputedTextLength(); first.attr('x', Math.max(0, Math.min(W - w, x(new Date(r[0].date)) - w / 2))); });

board.draw('family', (el) => { const r = ok('families') || [], p = board.params(); el.replaceChildren(new Option('All families', ''), ...r.map((f) => new Option(f.family))); el.value = p.family || ''; });
board.draw('skills', (el) => { const r = ok('skill_results'); if (!r) return say(el, wait('skill_results')); if (!r.length) return say(el, 'No check-ins fit these filters.'); const most = d3.max(r, (d) => d.tries), on = board.params().skill;
  el.replaceChildren(...r.map((d) => { const b = make('button', 'mb-skill'); b.type = 'button'; b.setAttribute('aria-pressed', String(on === d.skill)); b.setAttribute('aria-label', `${d.skill}: ${d.did} did it, ${d.almost} almost, ${d.not_yet} not yet`); const bar = make('span', 'mb-bar');
    [['did', 'g'], ['almost', 'a'], ['not_yet', 'n']].forEach(([f, c]) => { if (!d[f]) return; const s = make('span', c, d[f] / most * (el.clientWidth - 108) > 6 + 8 * String(d[f]).length ? d[f] : ''); s.style.width = 100 * d[f] / most + '%'; bar.append(s); }); b.append(make('span', '', d.skill), bar); b.onclick = () => { board.setParams({skill: on === d.skill ? '' : d.skill}); if (on !== d.skill) jump('#goals'); }; return b; })); });
board.draw('heat', (el) => { const r = ok('heat'); if (!r) return say(el, wait('heat')); const [svg, W] = frame(el, 128, r.filter((d) => d.checkins).map((d) => `${d.weekday} ${d.part}: ${d.checkins}`).join('. ') || 'No check-ins'), L = 76, x = d3.scaleBand([...new Set(r.map((d) => d.weekday))], [L, W]).paddingInner(.08), y = d3.scaleBand(['Morning', 'Afternoon', 'Evening'], [0, 102]).paddingInner(.1), most = Math.max(2, d3.max(r, (d) => d.checkins));
  svg.selectAll('.r').data(y.domain()).join('text').attr('y', (d) => y(d) + y.bandwidth() / 2 + 5).text(String); svg.selectAll('.k').data(x.domain()).join('text').attr('x', (d) => x(d) + x.bandwidth() / 2).attr('y', 122).attr('text-anchor', 'middle').text(String);
  const g = svg.selectAll('g').data(r).join('g').attr('transform', (d) => `translate(${x(d.weekday)},${y(d.part)})`); g.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 3).style('fill', (d) => d.checkins ? 'var(--gold)' : 'var(--field)').style('opacity', (d) => d.checkins ? .4 + .6 * d.checkins / most : 1);
  g.filter((d) => d.checkins).append('text').attr('x', x.bandwidth() / 2).attr('y', y.bandwidth() / 2 + 5).attr('text-anchor', 'middle').style('fill', '#1a1206').style('font-weight', 600).text((d) => d.checkins); });
board.draw('feel', (el) => { const r = ok('feelings'); if (!r) return say(el, wait('feelings')); const most = Math.max(1, d3.max(r, (d) => d.checkins)), box = make('div', 'mb-feel');
  r.forEach((d) => { const c = make('div'), u = make('u'), i = make('i'); i.style.height = 100 * d.checkins / most + '%'; u.append(i); c.append(u, make('b', '', d.checkins), d.felt); box.append(c); }); el.replaceChildren(box); });

const full = {goals: false, log: false};
const rowsInto = (name, id, cols, empty) => board.draw(name, (el) => { const r = ok(id); el.replaceChildren(); if (!r || !r.length) { const td = el.insertRow().insertCell(); td.colSpan = cols.length; td.textContent = r ? empty : wait(id); return; }
  (full[name] ? r : r.slice(0, 8)).forEach((d) => { const tr = el.insertRow(); tr.dataset.key = d[cols[0].key || cols[0].f]; cols.forEach((c) => { const td = tr.insertCell(); td.className = c.cls || ''; td.textContent = c.show ? c.show(d) : d[c.f]; }); }); });
rowsInto('goals', 'goal_results', [{f: 'goal'}, {f: 'skill', cls: 'wide'}, {f: 'tries', cls: 'r'}, {f: 'did', cls: 'r'}], 'No goals fit these filters.');
rowsInto('log', 'log', [{f: 'day', key: 'checkin', show: (d) => day(d.day)}, {f: 'family'}, {f: 'type'}, {f: 'felt', cls: 'wide'}, {f: 'did', cls: 'r', show: (d) => `${d.did} of ${d.goals}`}, {f: 'stars', cls: 'r'}], 'No check-ins fit these filters.');

const steps = (name, id, label, n, of, note, color) => board.draw(name, (el) => { const r = ok(id); if (!r) return say(el, wait(id)); el.replaceChildren(...r.map((d, i) => { const s = make('div', 'mb-step'), b = make('b', '', d[n]), u = make('u'), f = make('i'), top = of(d, r); f.style.width = (top ? 100 * d[n] / top : 0) + '%'; if (color) f.style.background = color; u.append(f); const l = make('span', '', d[label] + ' '), extra = note && note(d, i, r); if (extra) l.append(make('em', '', extra)); s.append(l, b, u); return s; })); });
steps('funnel', 'funnel', 'step', 'families', (d, r) => r[0].families, (d, i, r) => i && r[i - 1].families > d.families ? `${r[i - 1].families - d.families} not here yet` : '');
steps('mails', 'mails', 'email', 'accounts', (d, r) => Math.max(1, d3.max(r, (x) => x.accounts)), (d) => d.last ? `last on ${long(d.last)}` : 'never sent');
steps('care', 'care', 'what', 'families', (d) => d.of, (d) => `of ${count(d.of, 'family', 'families')}`, 'var(--gold)');

board.draw('presence', (el) => { const r = ok('presence'); if (!r) return say(el, wait('presence')); if (!r.length) return say(el, 'No families yet.');
  const fam = [...new Set(r.map((d) => d.family))], wk = [...new Set(r.map((d) => d.week))], h = 44, H = fam.length * h + 28, [svg, W] = frame(el, H, r.filter((d) => d.checkins).map((d) => `${d.family}, week of ${day(d.week)}: ${d.checkins}`).join('. ')), x = d3.scaleBand(wk, [84, W]), size = d3.scaleSqrt([0, Math.max(3, d3.max(r, (d) => d.checkins))], [0, Math.min(17, x.bandwidth() / 2 - 1)]);
  const g = svg.selectAll('g').data(fam).join('g').attr('transform', (f, i) => `translate(0,${i * h})`).style('cursor', 'pointer').attr('role', 'button').attr('tabindex', 0).attr('aria-label', (f) => `Open ${f}`).on('click', (e, f) => toFamily(f)).on('keydown', (e, f) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toFamily(f); } });
  g.append('rect').attr('width', W).attr('height', h).style('fill', 'transparent'); g.append('line').attr('x2', W).attr('y1', h - .5).attr('y2', h - .5).style('stroke', 'var(--line)'); g.append('text').attr('class', 'v').attr('y', h / 2 + 5).style('fill', '#b7a2ff').text(String);
  const c = g.selectAll('.d').data((f) => r.filter((d) => d.family === f)).join('g').attr('transform', (d) => `translate(${x(d.week) + x.bandwidth() / 2},${h / 2})`);
  c.filter((d) => d.joined).append('circle').attr('r', Math.min(19, x.bandwidth() / 2)).style('fill', 'none').style('stroke', 'var(--vio)').style('stroke-width', 2); c.filter((d) => d.checkins).append('circle').attr('r', (d) => size(d.checkins)).style('fill', 'var(--gold)'); c.filter((d) => !d.checkins && !d.joined).append('circle').attr('r', 1.5).style('fill', 'var(--dim)');
  const n = Math.ceil(50 / x.step()); svg.selectAll('.t').data(wk.filter((w, i) => (wk.length - 1 - i) % n === 0)).join('text').attr('x', (w) => x(w) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', (w, i, a) => i === a.length - 1 && x.bandwidth() < 44 ? 'end' : 'middle').attr('dx', (w, i, a) => i === a.length - 1 && x.bandwidth() < 44 ? x.bandwidth() / 2 : 0).text(day);
  const t = tipper(el, W); c.append('circle').attr('r', 18).style('fill', 'transparent').on('pointerenter', (e, d) => t.show(`Week of ${day(d.week)}: ${count(d.checkins, 'check-in', 'check-ins')}${d.joined ? ', joined' : ''}`, x(d.week) + x.bandwidth() / 2, fam.indexOf(d.family) * h - 30)).on('pointerleave', t.hide); });

const GOOD = 2500;
board.draw('speed', (el) => { const r = ok('speed'); if (!r) return say(el, wait('speed')); const h = 40, H = r.length * h + 24, [svg, W] = frame(el, H, r.map((d) => `${d.device}: ${ms(d.lcp_ms)}`).join('. ')), x = d3.scaleLinear([0, Math.max(GOOD * 1.15, d3.max(r, (d) => +d.lcp_ms))], [64, W]);
  const g = svg.selectAll('g').data(r).join('g').attr('transform', (d, i) => `translate(0,${i * h})`); g.append('text').attr('y', 23).style('fill', 'var(--ink)').text((d) => d.device.split(',')[0]); g.append('rect').attr('x', 64).attr('y', 9).attr('width', x(GOOD) - 64).attr('height', 20).style('fill', 'var(--field)');
  g.append('rect').attr('x', 64).attr('y', 13).attr('height', 12).attr('width', (d) => x(d.lcp_ms) - 64).style('fill', (d) => d.lcp_ms > GOOD ? 'var(--bad)' : 'var(--vio)'); g.append('text').attr('class', 'v').attr('x', (d) => x(d.lcp_ms) + 8).attr('y', 24).text((d) => ms(d.lcp_ms));
  svg.append('line').attr('x1', x(GOOD)).attr('x2', x(GOOD)).attr('y1', 0).attr('y2', H - 20).style('stroke', 'var(--gold)').style('stroke-width', 2); svg.append('text').attr('x', x(GOOD)).attr('y', H - 4).attr('text-anchor', 'middle').text('2.5 s'); });

// Views, filters and links between them
const $$ = (s) => document.querySelectorAll(s);
const views = [...$$('.mb-view')].map((v) => v.id);
function open(id, still) {
  if (!views.includes(id)) return;
  $$('.mb-view').forEach((v) => { v.hidden = v.id !== id; });
  $$('.mb-nav [data-go]').forEach((b) => { if (b.dataset.go === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  // On a phone the tabs scroll sideways, so bring this one into view.
  $$('.mb-nav').forEach((n) => { const b = n.querySelector('[aria-current]'); n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; });
  board.all();
  if (still) return;
  history.replaceState(null, '', '#' + id);
  $$('.mb').forEach((m) => { if (m.getBoundingClientRect().top < 0) m.scrollIntoView(); });
}
function jump(s) { $$(s).forEach((e) => e.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto', block: 'start'})); }
function toFamily(f) { open('play'); board.setParams({family: f, range: 84, sport: '', type: '', on: ''}); }
$$('[data-go]').forEach((b) => b.addEventListener('click', () => open(b.dataset.go)));
$$('[data-range]').forEach((b) => b.addEventListener('click', () => board.setParams({range: Number(b.dataset.range), on: ''})));
$$('[data-param]').forEach((s) => s.addEventListener('change', () => board.setParams({[s.dataset.param]: s.value, ...(s.dataset.param === 'skill' ? {} : {on: ''})})));
$$('#clear').forEach((b) => b.addEventListener('click', () => board.setParams({range: 28, sport: '', type: '', family: '', skill: '', on: ''})));
$$('#clear-on').forEach((b) => b.addEventListener('click', () => board.setParams({on: ''})));
$$('[data-more]').forEach((b) => b.addEventListener('click', () => { full[b.dataset.more] = true; b.hidden = true; board.draw(b.dataset.more); }));
board.onData(() => {
  const p = board.params();
  $$('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.range) === (p.range || 28))));
  $$('select[data-param]').forEach((s) => { s.value = p[s.dataset.param] || ''; });
  $$('#clear').forEach((b) => { b.hidden = !(p.sport || p.type || p.family || p.skill || p.on); });
  $$('#clear-on').forEach((b) => { b.hidden = !p.on; });
  $$('[data-more]').forEach((b) => { const r = ok({goals: 'goal_results', log: 'log'}[b.dataset.more]); b.hidden = full[b.dataset.more] || !r || r.length <= 8; });
});
addEventListener('beforeprint', () => $$('.mb-view').forEach((v) => { v.hidden = false; }));
addEventListener('afterprint', () => $$('.mb-nav [aria-current]').forEach((b) => open(b.dataset.go, true)));

let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; board.all(); } });
addEventListener('hashchange', () => open(location.hash.slice(1), true));

// Who gets in
const at = (id) => document.getElementById(id);
function gate(which) {
  ['wait', 'form', 'no', 'fail'].forEach((k) => { at('gate-' + k).hidden = k !== which; });
  at('gate').hidden = !which; at('body').hidden = !!which;
}
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
async function enter() {
  gate('wait');
  const {data: {session}} = await sb.auth.getSession();
  if (!session) { gate('form'); return; }
  const t = performance.now(), {data, error} = await sb.rpc('admin_dashboard'), answer = performance.now() - t;
  if (error) { gate(error.code === '42501' ? 'no' : 'fail'); return; }
  gate(null);
  board.load({...data, speed: SPEED, answer});
  const start = location.hash.slice(1);
  open(views.includes(start) ? start : 'overview', true);
  listInvites();
  Social.start(sb, () => { ['so-views', 'm-social', 'o-views'].forEach((n) => board.draw(n)); Visits.draw(Social.range()); });
  Visits.start(sb);
  loadWords();
}
const tryEnter = () => enter().catch(() => gate('fail'));
at('gate-retry').addEventListener('click', tryEnter);
at('gate-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = at('gate-email'), pw = at('gate-pw'), go = e.target.querySelector('button'), say = (text, field) => { at('gate-error').textContent = text; if (field) field.focus(); };
  say('');
  if (!email.value.trim()) return say('Type your email.', email);
  if (!pw.value) return say('Type your password.', pw);
  go.disabled = true; go.textContent = 'Signing in';
  const {error} = await sb.auth.signInWithPassword({email: email.value.trim(), password: pw.value}).catch((error) => ({error}));
  go.disabled = false; go.textContent = 'Sign in';
  if (error) return say(/invalid/i.test(error.message) ? "That email and password don't match." : "Couldn't sign in. Check your connection and try again.", pw);
  pw.value = ''; tryEnter();
});
// Invites. A link holds an ordinary access code, made by admin-only functions in Supabase (supabase/admin-invites.sql).
const inviteUrl = (code) => 'https://myneball.com/?invite=' + code;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const length = (d) => d === 365 ? '1 year' : plural(d, 'day', 'days');
const button = (text, on, label) => { const b = make('button', 'mb-act', text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', () => on(b)); return b; };
function flash(b, text) { const was = b.dataset.was || b.textContent; b.dataset.was = was; b.textContent = text; at('inv-said').textContent = text; clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = was; }, 2000); }
async function shareInvite(v, b) {
  const text = `Try Myneball with your kid. This link gives you the full app free for ${length(v.days)}, no card needed.`;
  try { await navigator.share({text, url: inviteUrl(v.code)}); } catch (e) { if (e.name !== 'AbortError') copyInvite(v, b); }
}
async function copyInvite(v, b) { try { await navigator.clipboard.writeText(inviteUrl(v.code)); flash(b, 'Copied'); } catch (e) { flash(b, "Couldn't copy"); } }
async function stopInvite(v, b) {
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to stop'; setTimeout(() => { delete b.dataset.sure; if (!b.disabled) b.textContent = 'Stop'; }, 4000); return; }
  b.disabled = true;
  const {error} = await sb.rpc('admin_stop_invite', {p_code: v.code});
  if (error) { b.disabled = false; flash(b, "Didn't stop. Try again"); return; }
  at('inv-said').textContent = 'Link stopped'; listInvites();
}
async function listInvites(fresh) {
  const ul = at('inv-list'), {data, error} = await sb.rpc('admin_invites');
  if (error) { ul.replaceChildren(make('li', 'mb-sub', "Your links didn't load. Reload the page to try again.")); return; }
  at('inv-foot').hidden = !data.some((v) => v.state === 'open');
  if (!data.length) { ul.replaceChildren(make('li', 'mb-sub', 'None yet. The first one you make shows here.')); return; }
  ul.replaceChildren(...data.map((v) => {
    const li = make('li', v.state === 'open' ? '' : 'off'), about = make('div'), acts = make('div', 'acts'), name = v.note || v.code;
    about.append(make('b', '', name), make('p', '', `${v.families == null ? plural(v.used, 'family', 'families') + ' in, no limit' : `${v.used} of ${plural(v.families, 'family', 'families')} in`}. Free for ${length(v.days)}.${{full: ' All places taken.', stopped: ' Stopped.'}[v.state] || ''}`));
    if (v.state === 'open') {
      about.append(make('code', '', inviteUrl(v.code).replace('https://', '')));
      if (navigator.share) acts.append(button('Share', (b) => shareInvite(v, b), `Share the link for ${name}`));
      acts.append(button('Copy link', (b) => copyInvite(v, b), `Copy the link for ${name}`), button('Stop', (b) => stopInvite(v, b)));
    }
    li.append(about, acts); if (v.code === fresh) li.classList.add('new'); return li;
  }));
  if (fresh) ul.querySelector('.new .acts button').focus();
}
at('invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const go = e.target.querySelector('[type=submit]'), pick = (n) => Number(e.target.querySelector(`[name=${n}]:checked`).value);
  at('inv-error').textContent = ''; go.disabled = true; go.textContent = 'Making it';
  const {data, error} = await sb.rpc('admin_create_invite', {p_families: pick('inv-families'), p_days: pick('inv-days'), p_note: at('inv-note').value.trim() || null});
  go.disabled = false; go.textContent = 'Make the link';
  if (error) { at('inv-error').textContent = "The link wasn't made. Check your connection and try again."; return; }
  at('inv-note').value = ''; at('inv-said').textContent = 'Link made'; listInvites(data);
});
// Words. The files in /lang ship with the site. What is saved here goes to Supabase and wins over them, with no deploy
// (supabase/texts.sql). The English sentence is the name of each text, so it's what a change is saved under.
const W = {lang: 'pt', find: '', show: '', open: '', n: 30, files: null, saved: null};
const LANG = {pt: 'Portuguese', es: 'Spanish', en: 'English'};
const plain = (key) => key.replace(/\|\w+$/, ''), where = (key) => (key.match(/\|(\w+)$/) || [])[1];
const shipped = (key, lang = W.lang) => (W.files[lang] || {})[key] || plain(key);
const mine = (key, lang = W.lang) => (W.saved[lang] || {})[key];
const holes = (t) => [...new Set(t.match(/\{\w+\}/g) || [])], tags = (t) => t.match(/<\/?[a-z][^>]*>/gi) || [];
const loose = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function loadWords() {
  W.files = W.saved = null; at('w-list').replaceChildren(); at('w-count').textContent = 'Getting the texts.';
  try {
    const file = (l) => fetch(`/lang/${l}.json`, {cache: 'no-cache'}).then((r) => { if (!r.ok) throw Error(r.status); return r.json(); });
    const [pt, es, {data, error}] = await Promise.all([file('pt'), file('es'), sb.rpc('admin_texts')]);
    if (error) throw error;
    W.files = {pt, es}; W.saved = data; listWords();
  } catch (e) { at('w-count').replaceChildren("The texts didn't load. ", button('Try again', loadWords)); }
}
function listWords() {
  if (!W.saved) return;
  const q = loose(W.find.trim()), keys = [...new Set([...Object.keys(W.files.pt), ...Object.keys(W.files.es)])];
  const hits = keys.filter((k) => (W.show !== 'changed' || mine(k) != null) && (!q || loose(`${plain(k)}\n${shipped(k)}\n${mine(k) || ''}`).includes(q)));
  at('w-count').textContent = hits.length ? `${plural(hits.length, 'text', 'texts')}${q || W.show ? '' : `, ${keys.filter((k) => mine(k) != null).length} changed here`}`
    : W.show === 'changed' && !q ? `You haven't changed anything in ${LANG[W.lang]} yet.` : 'No text matches that.';
  at('w-list').replaceChildren(...hits.slice(0, W.n).map(wordRow));
  at('w-more').hidden = hits.length <= W.n;
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === W.lang)));
  const see = at('w-see'); see.href = '/?lang=' + W.lang; see.textContent = `Open the app in ${LANG[W.lang]}`;
}
function wordRow(key) {
  const li = make('li'), now = mine(key) ?? shipped(key);
  if (W.open === key) { li.append(wordForm(key, now)); return li; }
  const b = make('button', 'row'); b.type = 'button';
  if (W.lang !== 'en') b.append(make('span', 'en', plain(key)));
  b.append(make('span', 'now', now));
  if (where(key)) b.append(make('span', 'tag', `For ${where(key)}`));
  if (mine(key) != null) b.append(make('span', 'tag on', 'Changed here'));
  b.addEventListener('click', () => { W.open = key; listWords(); const t = at('w-text'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
  li.append(b); return li;
}
// What would break the text in the app, or nothing.
function wordProblem(key, text) {
  const need = holes(key), has = holes(text), gone = need.filter((h) => !has.includes(h)), odd = has.filter((h) => !need.includes(h));
  if (!text) return 'Write something, or go back to the original.';
  if (text.length > 1500) return 'Keep it under 1,500 letters.';
  if (gone.length) return `Keep ${gone.join(' and ')} in the text. The app swaps it for the real thing.`;
  if (odd.length) return `The app doesn't know ${odd.join(' or ')} here. Take it out.`;
  if (tags(key).join() !== tags(text).join()) return tags(key).length ? `Keep ${[...new Set(tags(key))].join(' ')} as in the English.` : 'Take out the < > tags.';
  return '';
}
function wordForm(key, now) {
  const f = make('form', 'mb-word'), t = make('textarea'), err = make('p', 'mb-err'), acts = make('div', 'acts'), go = make('button', 'mb-btn', 'Save');
  const label = make('label', '', W.lang === 'en' ? 'English' : `${LANG[W.lang]} for: ${plain(key)}`);
  t.id = label.htmlFor = 'w-text'; t.value = now; t.lang = W.lang; t.rows = Math.min(8, Math.ceil(now.length / 34) + 1);
  err.id = 'w-err'; err.setAttribute('role', 'alert'); t.setAttribute('aria-describedby', 'w-err'); go.type = 'submit';
  const close = () => { W.open = ''; listWords(); };
  const save = async (value, b, busy) => {
    const lang = W.lang, was = b.textContent; b.disabled = true; b.textContent = busy;
    const {error} = await sb.rpc('admin_save_text', {p_lang: lang, p_key: key, p_value: value});
    if (error) { b.disabled = false; b.textContent = was; err.textContent = "That didn't save. Check your connection and try again."; return; }
    if (value == null) delete W.saved[lang][key]; else (W.saved[lang] = W.saved[lang] || {})[key] = value;
    if (W.open === key) W.open = ''; listWords(); at('w-count').textContent = value == null ? 'Back to the original.' : 'Saved. It shows the next time someone opens the app.';
  };
  acts.append(go, button('Cancel', close));
  if (mine(key) != null) acts.append(button('Back to the original', (b) => save(null, b, 'Putting it back')));
  f.addEventListener('submit', (e) => {
    e.preventDefault(); const text = t.value.trim(), bad = wordProblem(key, text); err.textContent = bad;
    if (bad) { t.focus(); return; }
    if (text === (mine(key) ?? shipped(key))) { close(); return; }
    save(text === shipped(key) ? null : text, go, 'Saving');
  });
  t.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  f.append(label, t);
  if (mine(key) != null) f.append(make('p', 'mb-sub', `Original: ${shipped(key)}`));
  f.append(err, acts); return f;
}
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { W.lang = b.dataset.lang; W.open = ''; W.n = 30; listWords(); }));
at('w-find').addEventListener('input', (e) => { W.find = e.target.value; W.open = ''; W.n = 30; listWords(); });
at('w-show').addEventListener('change', (e) => { W.show = e.target.value; W.open = ''; W.n = 30; listWords(); });
at('w-more').addEventListener('click', () => { W.n += 60; listWords(); });
// Signing out in the app, in another tab, closes this page too.
sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT' && !at('body').hidden) location.reload(); });
tryEnter();
})();
