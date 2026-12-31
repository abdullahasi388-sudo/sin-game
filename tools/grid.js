// يولّد شبكة حروف بيها اسم واحد مخفي. نفس الاسم يعطي نفس الشبكة بكل بناء.
// كل ما زادت النقاط: الشبكة أكبر، والاتجاهات أصعب، والحروف المحيطة تشبه حروف الجواب
const flat = s => s.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ /g, '');
const DIR = { h: [0, 1], v: [1, 0], d: [1, 1], e: [1, -1], H: [0, -1], V: [-1, 0], D: [-1, -1], E: [-1, 1] }; // العمود 0 على اليمين
const ALL = Object.values(DIR);
const LEVEL = { 100: [7, 'hv', .1], 200: [8, 'hvd', .2], 300: [9, 'vdeE', .3], 400: [10, 'deHVE', .4], 500: [12, 'deHVDE', .5] };
const ABC = 'ابتجحخدرزسشصضطعغفقكلمنهويةاليمنرو';
const RUDE = ['كس', 'زب', 'طيز', 'نيك', 'قحب', 'عرص', 'خرا', 'زنا', 'لوط', 'شرموط', 'منيوك', 'كلب', 'حمار', 'كفر', 'الله']; // ما تطلع بالصدفة
function rng(s) { let v = 2166136261; for (const ch of s) v = Math.imul(v ^ ch.codePointAt(0), 16777619); return n => { v = v + 0x6D2B79F5 | 0; let t = Math.imul(v ^ v >>> 15, 1 | v); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; }; }
function find(g, w) { // كل مكان تنقري بيه الكلمة، بكل الاتجاهات
  const N = g.length, out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] === w[0]) for (const [a, b] of ALL) {
    let i = 1; while (i < w.length && g[r + a * i]?.[c + b * i] === w[i]) i++;
    if (i === w.length) out.push([...w].map((_, i) => [r + a * i, c + b * i]));
  }
  return out;
}
module.exports = function grid(cat, a, level, others) {
  const w = [...a.replace(/ /g, '')], f = [...flat(a)], [N, dirs, near] = LEVEL[level];
  if (w.length > N) throw Error('أطول من الشبكة: ' + a);
  if (f.join('') === [...f].reverse().join('')) throw Error('تنقري من الجهتين: ' + a);
  const rnd = rng(cat + a), [dr, dc] = DIR[dirs[rnd(dirs.length)]], L = w.length - 1;
  const start = d => d > 0 ? rnd(N - L) : d < 0 ? L + rnd(N - L) : rnd(N), r0 = start(dr), c0 = start(dc);
  const g = Array.from({ length: N }, () => Array(N)), mine = new Set(), pool = [...ABC], own = w.filter(x => x !== 'ء' && x !== 'ئ');
  w.forEach((x, i) => { g[r0 + dr * i][c0 + dc * i] = x; mine.add((r0 + dr * i) * N + c0 + dc * i); });
  const letter = () => rnd(100) < near * 100 ? own[rnd(own.length)] : pool[rnd(pool.length)];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) g[r][c] ??= letter();
  const words = [...new Set([...others, ...RUDE].map(flat))].filter(x => x !== f.join('')).map(x => [...x]);
  for (let t = 0; t < 3000; t++) {
    const n = g.map(r => r.map(flat)), bad = [...find(n, f).slice(0), ...words.flatMap(x => find(n, x))].filter(p => p.some(([r, c]) => !mine.has(r * N + c)));
    if (!bad.length) return { g: g.map(r => r.join('')), at: [r0, c0, dr, dc] };
    for (const p of bad) { const free = p.filter(([r, c]) => !mine.has(r * N + c)), [r, c] = free[rnd(free.length)]; g[r][c] = letter(); }
  }
  throw Error('ما ضبطت الشبكة: ' + a);
};
module.exports.find = find; module.exports.flat = flat;
