// node tools/promo/render.mjs اسم_الفيديو [--sheet]   (--sheet: صورة وحدة بيها لقطات للمراجعة السريعة، بدون فيديو)
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = path.dirname(fileURLToPath(import.meta.url)), name = process.argv[2], sheet = process.argv.includes('--sheet'), FPS = 30;
const outDir = process.env.OUT || path.join(os.tmpdir(), 'promo-out'); fs.mkdirSync(outDir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-')), art = fs.readFileSync(path.join(dir, '../../public/app.js'), 'utf8').match(/const ART = `([\s\S]*?)`;/)[1];
const b = await chromium.launch(), errs = [];
const page = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(a => { window.ART = a; }, art); await p.goto(pathToFileURL(path.join(dir, 'videos', name + '.html')).href); await p.evaluate(() => { document.fonts.forEach(f => f.load()); return document.fonts.ready; }); return p; };
const p0 = await page(), { DUR, CUES, MUSIC } = await p0.evaluate(() => ({ DUR, CUES, MUSIC }));
const N = Math.round(DUR * FPS), times = sheet ? Array.from({ length: 24 }, (_, i) => DUR * (i + .5) / 24) : Array.from({ length: N }, (_, i) => i / FPS);
let next = 0; const work = async p => { while (next < times.length) { const i = next++; await p.evaluate(t => frame(t), times[i]); await p.screenshot({ path: `${tmp}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: sheet ? 80 : 93 }); } };
await Promise.all([p0, ...await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) - 1 }, page))].map(work)); await b.close();
if (errs.length) { console.error([...new Set(errs)]); process.exit(1); }
const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
if (sheet) { ff(['-i', `${tmp}/%05d.jpg`, '-vf', 'scale=240:-1,tile=8x3:padding=6', '-frames:v', '1', `${outDir}/${name}-sheet.jpg`]); console.log(`${outDir}/${name}-sheet.jpg`); }
else {
  fs.writeFileSync(`${tmp}/a.json`, JSON.stringify({ dur: DUR, cues: CUES, music: process.env.WITH_MUSIC ? MUSIC : null })); execFileSync('python3', [path.join(dir, 'music.py'), `${tmp}/a.json`, `${tmp}/a.wav`], { stdio: 'inherit' });
  ff(['-framerate', String(FPS), '-i', `${tmp}/%05d.jpg`, '-i', `${tmp}/a.wav`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-af', 'loudnorm=I=-15:TP=-1.5', '-ar', '48000', '-shortest', '-movflags', '+faststart', `${outDir}/${name}.mp4`]);
  console.log(`${outDir}/${name}.mp4`, DUR + 's');
}
fs.rmSync(tmp, { recursive: true });
