// Lays the words of a post over its photographs. Runs in an empty page made by render.mjs, which sets LOGO.
const Studio = (() => {
  const el = document.getElementById('studio'), esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), clean = (s) => esc(s).replace(/\n/g, '<br>');
  let post, box, last = -1;
  // Where things sit. Photographs are 1080x1920 with the subject between 1000 and 1650, and a picture post shows them from 400
  // down. Instagram and TikTok lay their own buttons over the top, right and bottom of a video.
  const PIC = {side: 72, top: 78, h: 122, p: 45, room: 640, markb: 66, up: -470};
  const VID = {side: 84, top: 240, h: 150, p: 54, room: 960, markb: 400, up: 0};
  const words = (s) => `<div class="t${s.n ? ' n' : ''}">${s.was ? `<p class="was">${clean(s.was)}</p>` : ''}${s.n ? `<span class="no">${s.n}</span>` : ''}<h2>${clean(s.h)}</h2>${s.p ? `<p>${clean(s.p)}</p>` : ''}${s.link ? `<p class="link">${clean(s.link)}</p>` : ''}</div>`;
  const src = (s, i) => s.move ? `/moves/${s.move}/${String(i).padStart(4, '0')}.jpg` : `/shots/${s.shot}.jpg`;
  const frameOf = (s, u) => Math.max(1, Math.round(((s.from || 0) + u * (s.speed || 1)) * 60) + 1);
  const show = async (s, u) => { const i = el.querySelector('.photo'), a = src(s, frameOf(s, u)); if (i.getAttribute('src') !== a) { i.src = a; await i.decode(); } };
  async function put(s) {
    el.innerHTML = `<img class="photo" alt="">${words(s)}${s.mark ? `<div class="mark">${LOGO}</div>` : ''}`;
    el.querySelector('.photo').style.transform = `scale(${s.zoom || 1})`;
    // A long headline gets smaller, down to a size that still reads on a phone.
    const t = el.querySelector('.t'), room = s.room || box.room; let h = s.size || box.h; el.style.setProperty('--h', h + 'px');
    while (h > 88 && t.getBoundingClientRect().bottom > room) { h -= 4; el.style.setProperty('--h', h + 'px'); }
    el.dataset.room = room; await show(s, 0);
  }
  const plan = () => { let at = 0; return post.video.scenes.map((s, i) => { const o = {s, i, at, end: at + s.dur}; at = o.end; return o; }); };
  const ease = (u) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
  return {
    start(p) { post = p; box = innerHeight > 1500 ? VID : PIC; for (const k of ['side', 'top', 'p', 'markb', 'up']) el.style.setProperty('--' + k, box[k] + 'px'); },
    slide: (kind, n) => put(post[kind][n]),
    length: () => post.video.scenes.reduce((n, s) => n + s.dur, 0),
    cuts: () => plan().map((c) => c.at),
    async at(t) {
      const all = plan(), c = all.find((x) => t < x.end) || all[all.length - 1], u = t - c.at, s = c.s;
      if (last !== c.i) { await put(s); last = c.i; }
      await show(s, u);
      // The camera drifts in slowly. A move is already moving, so it stays where it is.
      if (!s.move) el.querySelector('.photo').style.transform = `scale(${(s.zoom || 1) * (1 + .055 * u / s.dur)})`;
      // The first scene starts complete, because its first frame is what people see while scrolling.
      el.querySelectorAll('.t>*').forEach((e, i) => { e.style.opacity = c.i ? ease((u - .08 - i * .16) / .35) : 1; });
      return {i: c.i, settled: u > .9};
    },
    // Words that run into the subject or off the side are a mistake in the post, so the studio says so.
    check() {
      const bad = [], room = +el.dataset.room, right = innerWidth - box.side + 2;
      el.querySelectorAll('.t').forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom > room + 1) bad.push(`words are ${Math.round(r.bottom - room)}px too tall`); });
      el.querySelectorAll('h2,p').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > right) bad.push(`"${e.textContent.slice(0, 30)}" is too wide`); });
      if (/[\u2013\u2014]|\p{Extended_Pictographic}/u.test(el.textContent)) bad.push('has a dash or an emoji');
      return bad;
    },
  };
})();
