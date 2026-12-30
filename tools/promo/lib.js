// أدوات مشتركة لكل الفيديوهات. كل فيديو يعرّف DUR و CUES و MUSIC و frame(t)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a)); // تقدم من 0 إلى 1 بين زمنين
const out = x => 1 - (1 - x) ** 3, inn = x => x ** 3, io = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
const back = x => x <= 0 ? 0 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; // يكبر زيادة شوية ويرجع
const mix = (a, b, x) => a + (b - a) * x;
const $ = id => document.getElementById(id);
const css = (el, o) => { el = typeof el === 'string' ? $(el) : el; for (const k in o) k.startsWith('--') ? el.style.setProperty(k, o[k]) : el.style[k] = o[k]; };
const PHONE = '+90 536 252 62 05';
