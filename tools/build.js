// يبني db.js من ملفات الأسئلة q1..q8.txt ويفحصها
// الصيغة: سؤال|جواب|خطأ|خطأ|خطأ|بديل،بديل،بديل  — وسطر # ينقل للمستوى التالي
// "=7" تولّد بدائل الرقم تلقائياً، و"y1945" بدائل السنة
const fs = require('fs'), path = require('path');
const norm = s => s.replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/[^\p{L}\p{N}+#]/gu, '');
const LV = [100, 200, 300, 400, 500];
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const U = ['صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const T = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const H = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];
const word = n => n < 20 ? U[n] : n < 100 ? (n % 10 ? U[n % 10] + ' و' : '') + T[n / 10 | 0] : n < 1000 ? H[n / 100 | 0] + (n % 100 ? ' و' + word(n % 100) : '') : null;
function alts(a, raw, bad) {
  raw = (raw || '').trim(); let l;
  if (/^=\d+$/.test(raw)) { const n = +raw.slice(1); l = [String(n), word(n), ar(n), 'العدد ' + n, 'رقم ' + n]; }
  else if (/^y\d+$/.test(raw)) { const y = raw.slice(1); l = [ar(y), 'سنة ' + y, 'عام ' + y, y]; }
  else l = raw.split(/[،]/).map(s => s.replace(/,/g, '').trim());
  if (/^ال\S+$/.test(a)) l.push(a.slice(2));
  const seen = new Set([norm(a)]), out = [];
  for (const x of l) { if (!x) continue; const k = norm(x) || x; const key = /[أإآةء]/.test(x) ? k : k; if (seen.has(key) || bad.has(key)) continue; seen.add(key); out.push(x); }
  return out.slice(0, 3);
}
// صياغة جديدة>>صياغة سابقة: حتى السؤال الي طلع قبل تعديل صياغته ما يرجع
const was = new Map(fs.readFileSync(path.join(__dirname, 'renamed.txt'), 'utf8').split('\n').filter(Boolean).map(l => l.split('>>')));
const eyes = JSON.parse(fs.readFileSync(path.join(__dirname, 'eyes.json'), 'utf8')); // رخصة كل صورة
const db = [], err = [], seen = new Map(); let c, li, n = 0;
for (let f = 1; f <= 8; f++) {
  const p = path.join(__dirname, `q${f}.txt`); if (!fs.existsSync(p)) continue;
  for (const r of fs.readFileSync(p, 'utf8').split('\n')) {
    if (!r.trim()) continue;
    if (r[0] === '@') { li = 0; c = { cat: r.slice(1).trim(), q: Object.fromEntries(LV.map(l => [l, []])) }; db.push(c); continue; }
    if (r.trim() === '#') { li++; continue; }
    const x = r.split('|').map(s => s.trim()), o = x.slice(1, 5);
    if (x.length !== 6 || new Set(o.map(norm)).size !== 4) { err.push('صيغة: ' + r); continue; }
    const al = alts(x[1], x[5], new Set(o.slice(1).map(norm)));
    if (al.length < 3) err.push('بدائل ناقصة: ' + r);
    if (/\.\.\. (من|ما|مم|كم|أي|في) .*؟/.test(x[0])) err.push('صياغة: ' + r);
    // سؤال صورة: عين:01|الجواب|...
    const id = (x[0].match(/^عين:(\d+)$/) || [])[1];
    if (id) {
      const img = `eyes/${id}.jpg`; if (!eyes[id] || !fs.existsSync(path.join(__dirname, '..', img))) err.push('صورة ناقصة: ' + r);
      c.q[LV[li]].push({ q: li < 3 ? 'لمن هاتان العينان؟' : 'لمن هذه العين؟', a: x[1], options: o, alt: al, img, credit: eyes[id]?.credit }); n++; continue;
    }
    const k = norm(x[0]); if (seen.has(k)) err.push('مكرر: ' + x[0]); seen.set(k, 1);
    if (norm(x[0]).includes(norm(x[1])) && x[1].length > 3) console.log('تلميح:', x[0], '=', x[1]);
    c.q[LV[li]].push({ q: x[0], a: x[1], options: o, alt: al, ...(was.has(x[0]) ? { was: was.get(x[0]) } : {}) }); n++;
  }
}
for (const c of db) for (const l of LV) if (c.q[l].length !== 8) err.push(`عدد: ${c.cat} ${l} = ${c.q[l].length}`);
// مقارنة مع كل الأسئلة القديمة (tools/old) حتى لا يرجع سؤال قديم
const W = q => new Set(q.replace(/[؟«»:]/g, '').split(' ').filter(w => w.length > 3).map(norm));
const old = fs.readdirSync(path.join(__dirname, 'old')).flatMap(f => fs.readFileSync(path.join(__dirname, 'old', f), 'utf8').split('\n')).filter(r => r.includes('|')).map(r => { const p = r.split('|'); return { q: p[0], a: norm(p[1]), w: W(p[0]) }; });
const all = db.flatMap(c => Object.values(c.q).flat().filter(x => !x.img).map(x => ({ q: x.q, a: norm(x.a), w: W(x.q) })));
const freq = {}; for (const x of [...old, ...all]) for (const w of x.w) freq[w] = (freq[w] || 0) + 1;
const oldK = new Set(old.map(o => norm(o.q)));
const same = (x, o) => { if (x.a !== o.a) return false; const k = [...x.w].filter(w => o.w.has(w)), m = Math.min(x.w.size, o.w.size); return k.some(w => freq[w] <= 30) && k.length / m >= .5; };
all.forEach((x, i) => {
  if (oldK.has(norm(x.q))) err.push('سؤال قديم: ' + x.q);
  for (const o of old) if (same(x, o)) console.log('يشبه قديم:', x.q, '<>', o.q, '=', x.a);
  for (let j = i + 1; j < all.length; j++) if (same(x, all[j])) console.log('يشبه جديد:', x.q, '<>', all[j].q, '=', x.a);
});
console.log(db.length, 'فئة،', n, 'سؤال');
if (err.length) { console.log(err.join('\n')); process.exit(1); }
if (db.length !== 45) { console.log('الفئات ناقصة، ما انكتب db.js'); process.exit(1); }
fs.writeFileSync(path.join(__dirname, '../db.js'), '// بنك أسئلة سين جيم — مولّد من tools/q*.txt\nwindow.DB = [\n' + db.map(c => ` { cat: ${JSON.stringify(c.cat)}, q: {\n` + LV.map(l => `  ${l}: [\n` + c.q[l].map(x => '   ' + JSON.stringify(x)).join(',\n') + '\n  ]').join(',\n') + '\n } }').join(',\n') + '\n];\n');
