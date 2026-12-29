// Runs inside the app's own page, so STAGE, wearing, vbOf and WORDMARK below are the ones in index.html.
const Studio = (() => {
  const el = document.getElementById('studio'), clean = (s) => esc(s ?? '').replace(/\n/g, '<br>'), kinds = {};
  let post, tall, box, L, last = -1;
  const smooth3 = (u) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
  // Where things sit. Instagram and TikTok lay their own buttons over the top, right and bottom of a video.
  const PIC = {W: 1080, H: 1350, side: 72, top: 76, h: 146, p: 47, y0: 600, y1: 1260, wm: 520, link: 72, markb: 44, kidh: 740, kidb: -60, kidr: 40};
  const VID = {W: 1080, H: 1920, side: 84, top: 230, h: 148, p: 56, y0: 830, y1: 1500, wm: 560, link: 84, markb: 380, kidh: 800, kidb: 330, kidr: 110};
  const scene = (s) => {
    const sport = s.sport || post.sport || 'football', sc = STAGE.make(s.goal, sport);
    // The words drawn on a move are in English and belong to the app. A post says things in its own words.
    sc.T = []; sc.talk = null;
    return sc;
  };
  const wear = (s) => wearing({look: '2-2-0-1-1', num: 8, kit: '#6b3df0', ...post.player, ...s.player, sport: s.sport || post.sport || 'football'});
  // The move fills the band between y0 and y1, and the pitch and the wall run on to the edges.
  function shot(sc, t, full, s) {
    const y0 = s.y0 || box.y0, y1 = s.y1 || box.y1, [x0, y, w0] = sc.box(t, (y1 - y0) / box.W, full), w = w0 * 1.1, x = x0 - w0 * .05, k = w / box.W, f = STAGE.frame(sc, t, wear(s), {done: full ? 1 : 0});
    // 1.1 leaves air at the sides, so nobody's boot or ball is cut off.
    return {vb: [x, y + (y1 - y0) * (w0 / box.W) - y1 * k, w, box.H * k], a: f.a};
  }
  const pic = (s) => { const sc = scene(s), f = shot(sc, s.at ?? sc.key, true, s); return `<svg class="scene dia st" viewBox="${vbOf(f.vb)}" preserveAspectRatio="xMidYMid slice">${STAGE.join(f.a)}</svg>`; };
  const words = (s) => `<div class="t${s.n ? ' n' : ''}">${s.n ? `<span class="no">${s.n}</span>` : ''}<h2>${clean(s.h)}</h2>${s.p ? `<p>${clean(s.p)}</p>` : ''}</div>`;
  kinds.play = (s) => pic(s) + words(s);
  kinds.cover = (s) => pic(s) + words(s) + `<div class="mark">${WORDMARK()}</div>`;
  kinds.say = (s) => pic(s) + `<div class="t"><p class="was">${clean(s.was)}</p><div class="say" style="--tail:${s.tail || '64%'}">${clean(s.h)}</div></div>`;
  kinds.end = (s) => { const p = STAGE.portrait(wear(s)); return `<div class="end">${WORDMARK()}<div class="t"><h2>${clean(s.h)}</h2>${s.p ? `<p>${clean(s.p)}</p>` : ''}${s.link ? `<p class="link">${clean(s.link)}</p>` : ''}</div>${s.kid === false ? '' : `<svg class="kid" viewBox="${p.vb.join(' ')}">${p.art}</svg>`}</div>`; };
  function put(s) {
    el.innerHTML = kinds[s.kind || 'play'](s);
    // A long headline gets smaller, down to a size that still reads on a phone.
    const room = s.kind === 'end' ? box.H * (box === VID ? .56 : .55) : (s.y0 || box.y0) - 6, t = el.querySelector('.t');
    let h = s.size || box.h; el.style.setProperty('--h', h + 'px');
    while (h > 84 && t.getBoundingClientRect().bottom + (s.kind === 'say' ? 60 : 0) > room) { h -= 4; el.style.setProperty('--h', h + 'px'); }
    el.dataset.room = room + (s.kind === 'say' ? 0 : 1);
  }
  // Scenes of a video follow each other with a plain cut on the beat.
  const plan = () => { let at = 0; return post.video.scenes.map((s, i) => { const o = {s, i, at, end: at + s.dur}; at = o.end; return o; }); };
  const speed = (s) => s.speed || 1, wait = (s) => s.wait ?? .5;
  return {
    start(p) { post = p; tall = innerHeight > 1500; box = tall ? VID : PIC; for (const k of ['side', 'top', 'p', 'wm', 'link', 'markb', 'kidh', 'kidb', 'kidr']) el.style.setProperty('--' + k, box[k] + 'px'); },
    slide(n) { put(post.slides[n]); },
    length: () => post.video.scenes.reduce((n, s) => n + s.dur, 0),
    // When a foot, a hand or the ground meets the ball.
    hits: () => plan().flatMap(({s, at, end}) => s.kind === 'end' ? [] : scene(s).B.filter((b) => b.to).flatMap((b) => [b.t, b.t1]).map((t) => at + wait(s) + (t - (s.from || 0)) / speed(s)).filter((t) => t > at && t < end)),
    at(t) {
      const all = plan(), c = all.find((x) => t < x.end) || all[all.length - 1], u = t - c.at, s = c.s;
      if (last !== c.i) { put(s); last = c.i; }
      if (s.kind !== 'end') {
        const sc = scene(s), now = Math.max(0, Math.min(sc.dur, (s.from || 0) + Math.max(0, u - wait(s)) * speed(s))), f = shot(sc, now, false, s), svg = el.querySelector('svg.scene');
        svg.setAttribute('viewBox', vbOf(f.vb)); svg.innerHTML = STAGE.join(f.a);
      }
      // The first scene starts complete, because its first frame is what people see while scrolling.
      const k = c.i ? smooth3(u / .28) : 1, k2 = c.i ? smooth3((u - .12) / .3) : 1;
      el.querySelectorAll('.t h2,.t .no,.t .was').forEach((e) => { e.style.transform = `translateY(${(1 - k) * 46}px)`; e.style.opacity = k; });
      el.querySelectorAll('.t p:not(.was),.t .say').forEach((e) => { e.style.transform = `translateY(${(1 - k2) * 34}px)`; e.style.opacity = k2; });
      return {i: c.i, settled: u > .6};
    },
    // Words that run into the players or off the side are a mistake in the post, so the studio says so.
    check() {
      const bad = [], room = +el.dataset.room, right = innerWidth - box.side + 2;
      el.querySelectorAll('.t').forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom > room) bad.push(`words are ${Math.round(r.bottom - room)}px too tall`); });
      el.querySelectorAll('h2,p,.say').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > right) bad.push(`"${e.textContent.slice(0, 30)}" is too wide`); });
      if (/[\u2013\u2014]|\p{Extended_Pictographic}/u.test(el.textContent)) bad.push('has a dash or an emoji');
      return bad;
    },
  };
})();
