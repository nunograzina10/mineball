// Turns a post written as JSON into the files Instagram and TikTok take: pictures and carousels (1080x1350), Stories and
// videos (1080x1920) and a small GIF. The photographs come from social/shots, and the words go on top.
//
//   node social/studio/render.mjs social/examples/2026-12-29-derbi.json out/
//
// What a post can hold is in docs/SOCIAL_RADAR.md. Needs Playwright with Chromium, and ffmpeg for video.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {beat} from './sound.mjs';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire('/')('playwright'); }
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const [file, outArg = 'out'] = process.argv.slice(2);
if (!file) { console.error('Usage: render.mjs post.json [folder]'); process.exit(1); }
const post = JSON.parse(readFileSync(file, 'utf8')), out = resolve(outArg);
mkdirSync(out, {recursive: true});

const shots = join(root, 'social/shots'), logo = readFileSync(join(root, 'index.html'), 'utf8').match(/const WORDMARK=\(\)=>`(<svg[\s\S]*?<\/svg>)`/)[1];
const page$ = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600&family=Barlow:wght@400&display=block"><div id="studio"></div><script>const LOGO=${JSON.stringify(logo).replace(/</g, '\\u003c')}</script>`;
// A move is kept as a short film and taken apart into frames here.
const moves = mkdtempSync(join(tmpdir(), 'moves-'));
for (const m of new Set((post.video?.scenes || []).map((s) => s.move).filter(Boolean))) {
  mkdirSync(join(moves, m)); const [code] = await once(spawn('ffmpeg', ['-loglevel', 'error', '-i', join(shots, m + '.mp4'), '-vf', 'scale=1080:1920:flags=lanczos', '-q:v', '2', join(moves, m, '%04d.jpg')], {stdio: 'inherit'}), 'close');
  if (code) throw new Error('No move called ' + m);
}
const css = readFileSync(join(here, 'studio.css'), 'utf8'), draw = readFileSync(join(here, 'studio.js'), 'utf8');

const browser = await playwright.chromium.launch();
async function open(w, h) {
  const page = await browser.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
  page.on('pageerror', (e) => { console.error('Page error:', e.message); process.exitCode = 1; });
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.href === 'https://studio.local/') return r.fulfill({contentType: 'text/html', body: page$});
    const f = u.hostname === 'studio.local' && u.pathname.match(/^\/(shots|moves)\/([\w-]+(?:\/\d+)?\.jpg)$/), path = f && join(f[1] === 'shots' ? shots : moves, f[2]);
    if (path) { if (!existsSync(path)) { console.error('No photograph: ' + f[2]); process.exitCode = 1; return r.abort(); } return r.fulfill({path}); }
    return /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) ? r.continue() : r.abort();
  });
  await page.goto('https://studio.local/');
  await page.addStyleTag({content: css});
  await page.addScriptTag({content: draw});
  await page.evaluate((p) => Studio.start(p), post);
  const ok = await page.evaluate(async () => { await Promise.all(['600 40px "Barlow Condensed"', '400 40px Barlow'].map((f) => document.fonts.load(f))); return document.fonts.check('600 40px "Barlow Condensed"'); });
  if (!ok) throw new Error('Barlow did not load. Check the connection to Google Fonts.');
  return page;
}
const fits = async (page, what) => { const bad = await page.evaluate(() => Studio.check()); if (bad.length) { console.error(`${what}: ${bad.join('; ')}`); process.exitCode = 1; } };
const made = [];

for (const [kind, h] of [['slides', 1350], ['story', 1920]]) if (post[kind]) {
  const page = await open(1080, h);
  for (let i = 0; i < post[kind].length; i++) {
    await page.evaluate(([k, n]) => Studio.slide(k, n), [kind, i]);
    await fits(page, `${kind} ${i + 1}`);
    const path = join(out, `${post.name}-${kind === 'story' ? 'story-' : ''}${i + 1}.jpg`);
    await page.screenshot({path, type: 'jpeg', quality: 92});
    made.push(path);
  }
  await page.close();
}

if (post.video) {
  const page = await open(1080, 1920), fps = 30, total = await page.evaluate(() => Studio.length()), frames = Math.round(total * fps);
  const wav = join(out, post.name + '.wav'), mp4 = join(out, post.name + '.mp4');
  writeFileSync(wav, beat(total, await page.evaluate(() => Studio.cuts())));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-i', wav,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', 'scale=in_range=pc:out_range=tv', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4], {stdio: ['pipe', 'inherit', 'inherit']});
  const seen = new Set();
  for (let i = 0; i < frames; i++) {
    const scene = await page.evaluate((t) => Studio.at(t), i / fps);
    if (!seen.has(scene.i) && scene.settled) { seen.add(scene.i); await fits(page, `Scene ${scene.i + 1}`); }
    if (!ff.stdin.write(await page.screenshot({type: 'jpeg', quality: 95}))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code) throw new Error('ffmpeg stopped with ' + code);
  rmSync(wav);
  made.push(mp4);
  // The picture people see before they press play.
  await page.evaluate((t) => Studio.at(t), post.video.cover ?? 1.5);
  const cover = join(out, post.name + '-cover.jpg');
  await page.screenshot({path: cover, type: 'jpeg', quality: 90});
  made.push(cover);
  if (post.video.gif) {
    const gif = join(out, post.name + '.gif'), g = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=12,scale=405:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none', gif], {stdio: 'inherit'});
    await once(g, 'close'); made.push(gif);
  }
}
await browser.close();
rmSync(moves, {recursive: true});
console.log(made.join('\n'));
