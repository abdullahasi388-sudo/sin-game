// يبني db.mjs من ملفات الأسئلة q1..q20.txt ويفحصها
// الصيغة: سؤال|جواب|خطأ|خطأ|خطأ|بديل،بديل،بديل  — وسطر # ينقل للمستوى التالي
// سطر قصير «سؤال|جواب|بدائل»: الخيارات الغلط تنسحب من أجوبة نفس الفئة
// وبعد اسم الفئة ممكن سطر «!نوع مجلد نص السؤال»، والأسطر تبدي بـ | وملفاتها مرقمة بالتسلسل
// و{pic:مجلد} قبل السؤال تربطه بصورة، و{n:41} تحدد رقم ملف الصورة
// "=7" تولّد بدائل الرقم تلقائياً، و"y1945" بدائل السنة
// q15.txt خريطة الحروف: «!grid الوصف»، وكل سطر مستوى بيه 8 أسماء، و«اسم:وصف» يغير الوصف، وسطر ~ أسماء ممنوع تطلع بالصدفة
// q17.txt: «!taboo» كلمة|ممنوعات، «!guess» سؤال|رقم|وحدة، «!first» حدث=سنة (الأقدم أول)، «!aya» بداية الآية|تكملتها|السورة
// q19.txt: «!odd» الدخيل|الثلاثة|السبب، «!letter» الحرف|المطلوب|أمثلة
// q20.txt: «!big» السؤال|الجواب=قيمته|الثاني=قيمته|الثالث=قيمته
// q16.txt: «!five» سموا خمسة (أمثلة)، «!order» ترتيب (مكتوب بالترتيب الصحيح)، «!mix» حروف مخربطة
const fs = require('fs'), path = require('path'), grid = require('./grid.js');
const norm = s => s.replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/[^\p{L}\p{N}+#]/gu, '');
const COUNT = 127; // عدد الفئات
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
const db = [], err = [], seen = new Map(); let c, li, n = 0, dir, num;
const media = JSON.parse(fs.readFileSync(path.join(__dirname, 'media.json'), 'utf8')); // مصدر ورخصة كل صورة وصوت
const two = n => String(n).padStart(2, '0');
// اختيار ثابت للخيارات الغلط، حتى ما تتغير بكل بناء
function wrong(x, lv, c) {
  const bad = new Set([x.a, ...x.alt].map(norm)), out = [], h = s => { let v = 7; for (const ch of s) v = (v * 31 + ch.codePointAt(0)) >>> 0; return v; };
  const all = LV.flatMap(l => c.q[l].map(y => ({ a: y.a, d: x.t === 'grid' ? Math.abs(y.a.replace(/ /g, '').length - x.a.replace(/ /g, '').length) : Math.abs(l - lv), h: h(x.k + y.a) }))).sort((p, q) => p.d - q.d || p.h - q.h);
  for (const y of all) if (out.length < 3 && !bad.has(norm(y.a))) { out.push(y.a); bad.add(norm(y.a)); }
  return out;
}
for (let f = 1; f <= 20; f++) {
  const p = path.join(__dirname, `q${f}.txt`); if (!fs.existsSync(p)) continue;
  for (const r of fs.readFileSync(p, 'utf8').split('\n')) {
    if (!r.trim()) continue;
    if (r[0] === '@') { li = 0; num = 0; dir = null; c = { cat: r.slice(1).trim(), q: Object.fromEntries(LV.map(l => [l, []])) }; db.push(c); continue; }
    if (r.trim() === '#') { li++; continue; }
    if (/^!(five|order|mix|taboo|guess|first|aya|odd|letter|big)$/.test(r.trim())) { dir = { t: r.trim().slice(1) }; continue; }
    if (r[0] === '!') { const m = r.match(/^!(\S+) (.*)$/), md = /^[a-z]/.test(m[2]); dir = { t: m[1], d: md ? m[2].split(' ')[0] : '', q: md ? m[2].replace(/^\S+ /, '') : m[2] }; continue; }
    if (dir?.t === 'grid') {
      if (r[0] === '~') { c.near = r.slice(1).split('،'); continue; }
      for (const y of r.split('،')) {
        const [a, d] = y.split(':').map(s => s.trim()), len = a.replace(/ /g, '').length, w = a.split(' ').length, k = c.cat + ':' + a;
        if (seen.has(norm(k))) err.push('مكرر: ' + k); seen.set(norm(k), 1);
        c.q[LV[li]].push({ q: `جدوا ${d || dir.q}: ${w > 1 ? (w === 2 ? 'كلمتان' : w + ' كلمات') + ' متلاصقة، ' : ''}${len} ${len > 10 ? 'حرف' : 'حروف'}`, a, alt: [], k, t: 'grid' }); n++;
      }
      li++; continue;
    }
    if (['taboo', 'guess', 'first', 'aya', 'odd', 'letter', 'big'].includes(dir?.t)) {
      const p = r.split('|').map(s => s.trim()), t = dir.t, k = c.cat + ':' + p[0] + (['letter', 'big'].includes(dir.t) ? ':' + p[1] : ''); let x;
      if (seen.has(norm(k))) err.push('مكرر: ' + k); seen.set(norm(k), 1);
      if (t === 'taboo') x = { q: 'وصفوا الكلمة لفريقكم بدون ما تقولون الكلمات الممنوعة', a: p[0], l: p[1].split('،') };
      if (t === 'aya') x = { q: `أكملوا الآية: ﴿${p[0]} ...﴾`, a: p[1], more: 'سورة ' + p[2] };
      if (t === 'guess') {
        // الخيارات الغلط بنفس دقة الجواب، ومكانه بينهن يتغير، حتى ما ينكشف من شكله
        const v = +p[1], year = p[2] === 'ميلادي', say = n => `${n} ${p[2]}`, z = 10 ** p[1].match(/0*$/)[0].length, h = [...p[0]].reduce((v, ch) => (v * 31 + ch.codePointAt(0)) >>> 0, 7) % 4;
        const d = (year ? (v > 1990 ? [[-9, 6, 15], [-12, 8, 17], [-27, -11, 14], [-33, -19, -8]] : [[9, 21, 34], [-12, 8, 23], [-27, -11, 14], [-33, -19, -8]]) : [[1.27, 1.58, 2.13], [.63, 1.36, 1.87], [.47, .76, 1.43], [.36, .57, .79]])[h];
        x = { q: p[0], a: say(v), more: 'الأقرب لهذا الرقم يفوز', options: [v, ...d.map(k => year ? v + k : Math.round(v * k / z) * z)].map(say) }; if (new Set(x.options).size !== 4) err.push('خيارات: ' + r);
      }
      if (t === 'first') {
        const e = r.split('،').map(s => s.split('=').map(s => s.trim())); if (e.length !== 3 || !(+e[0][1] < Math.min(+e[1][1], +e[2][1]))) err.push('ترتيب: ' + r);
        const h = [...r].reduce((v, ch) => (v * 31 + ch.codePointAt(0)) >>> 0, 7) % 3, n = e.map(x => x[0]);
        x = { q: 'أيهم صار أول؟', a: n[0], l: [...n.slice(h), ...n.slice(0, h)], options: [n[0], n[1 + h % 2]], more: [...e].sort((a, b) => a[1] - b[1]).map(x => x.join(': ')).join('، ') };
      }
      // الدخيل: الدخيل|الثلاثة الباقين|السبب، ومكانه بينهم يتغير
      if (t === 'odd') {
        const o = p[1].split('،'), h = [...r].reduce((v, ch) => (v * 31 + ch.codePointAt(0)) >>> 0, 7), l = [...o]; l.splice(h % 4, 0, p[0]); if (new Set(l).size !== 4) err.push('خيارات: ' + r);
        x = { q: 'منو الدخيل بينهم؟', a: p[0], l, options: [p[0], o[h % 3]], more: p[2] };
      }
      // منو الأكبر: السؤال|الجواب=قيمته|الثاني=قيمته|الثالث=قيمته
      if (t === 'big') {
        const e = p.slice(1).map(s => s.split('=')), n = e.map(x => x[0]), h = [...r].reduce((v, ch) => (v * 31 + ch.codePointAt(0)) >>> 0, 7); if (e.length !== 3 || e.some(x => x.length !== 2)) err.push('صيغة: ' + r);
        x = { q: p[0], a: n[0], l: [...n.slice(h % 3), ...n.slice(0, h % 3)], options: [n[0], n[1 + h % 2]], more: e.map(x => x.join(': ')).join('، ') };
      }
      // تحدي الحرف: الحرف|الأشياء المطلوبة|مثال لكل وحدة
      if (t === 'letter') { const e = p[2].split('،'); if (e.length !== 4) err.push('عدد: ' + r); x = { q: `بحرف ${p[0]}: ${p[1]}`, a: 'مثلاً: ' + e.join('، '), options: e.slice(0, 2) }; }
      c.q[LV[li]].push({ ...x, alt: [], k, t: { odd: 'first', big: 'first', letter: 'five' }[t] || t }); n++; continue;
    }
    if (['five', 'order', 'mix'].includes(dir?.t)) {
      const [d, a] = r.split('|').map(s => s.trim()), t = dir.t, l = t === 'mix' ? [...a] : a.split('،'), k = c.cat + ':' + (t === 'mix' ? a : d);
      if (l.length !== { five: 5, order: 4 }[t] && t !== 'mix') err.push('عدد: ' + r);
      if (seen.has(norm(k))) err.push('مكرر: ' + k); seen.set(norm(k), 1);
      const x = { q: { five: 'اذكروا ', order: 'رتبوا ', mix: 'رتبوا الحروف: ' }[t] + d, a: t === 'five' ? 'مثلاً: ' + l.join('، ') : t === 'order' ? l.join(' ثم ') : a, alt: [], k, t };
      if (t === 'five') x.options = l.slice(0, 2);
      else {
        // خلط ثابت، وما يطلع مثل الأصل ولا مقلوبه
        let v = 7; for (const ch of k) v = (v * 31 + ch.codePointAt(0)) >>> 0; const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { v = (v * 1103515245 + 12345) >>> 0; const j = (v >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        const ban = new Set([l.join(), [...l].reverse().join()]), next = () => { let m; do m = mix(l); while (ban.has(m.join())); ban.add(m.join()); return m; };
        x.l = next(); if (t === 'order') x.options = [x.a, next(), next(), next()].map(m => Array.isArray(m) ? m.join(' ثم ') : m);
      }
      c.q[LV[li]].push(x); n++; continue;
    }
    let pre = r.match(/^\{(\w+):([^}]*)\}/); const no = pre && pre[1] === 'n' ? +pre[2] : 0; if (no) pre = null; // {n:41} يحدد رقم الملف
    if (dir || pre || r.split('|').length === 3) {
      const x = r.replace(/^\{[^}]*\}/, '').split('|').map(s => s.trim()); num++;
      if (x.length !== 3 && x.length !== 6) { err.push('صيغة: ' + r); continue; }
      const o = x.length === 6 ? x.slice(1, 5) : null, a = x[1], q = x[0] || dir.q;
      if (c.cat === 'مسيرة لاعب') x[0] = q;
      const T = { pic: ['img', 'pics/' + (dir ? dir.d : pre && pre[2]), 'svg'], zoom: ['zoom', 'pics/zoom', 'jpg'], photo: ['img', 'pics/' + (dir ? dir.d : ''), 'jpg'], undot: ['img', 'pics/undot2', 'png'], rev: ['snd', 'snd/rev', 'mp3'], act: ['act'], draw: ['draw'] }[pre ? pre[1] : dir ? dir.t : 'txt'];
      const src = T && T[1] ? `${T[1]}/${two(no || num)}.${T[2]}` : undefined, k = src || (T ? c.cat + ':' + a : q);
      if (src && !fs.existsSync(path.join(__dirname, '../public', src))) err.push('ملف ناقص: ' + src);
      if (new Set(o || [1, 2, 3, 4]).size !== 4) err.push('خيارات: ' + r);
      const al = alts(a, x[x.length - 1], new Set((o || []).slice(1).map(norm)));
      if (al.length < 3) err.push('بدائل ناقصة: ' + r);
      if (seen.has(norm(k))) err.push('مكرر: ' + k); seen.set(norm(k), 1);
      const m = media[src];
      if (/^pics\/.*jpg$/.test(src) && !m) err.push('بلا مصدر: ' + src);
      c.q[LV[li]].push({ q: c.cat === 'مسيرة لاعب' ? 'من لعب لهذه الأندية بالترتيب؟ ' + q : q, a, options: o, alt: al, ...(T ? { k, t: T[0], src } : {}), ...(m ? { credit: `${m.by || 'بلا اسم'}، ${m.lic}، من ${m.src}` } : {}) }); n++; continue;
    }
    const x = r.split('|').map(s => s.trim()), o = x.slice(1, 5);
    if (x.length !== 6 || new Set(o.map(norm)).size !== 4) { err.push('صيغة: ' + r); continue; }
    const al = alts(x[1], x[5], new Set(o.slice(1).map(norm)));
    if (al.length < 3) err.push('بدائل ناقصة: ' + r);
    if (/\.\.\. (من|ما|مم|كم|أي|في) .*؟/.test(x[0])) err.push('صياغة: ' + r);
    // سؤال صورة: عين:01|الجواب|...
    const id = (x[0].match(/^عين:(\d+)$/) || [])[1];
    if (id) {
      const img = `eyes/${id}.jpg`; if (!eyes[id] || !fs.existsSync(path.join(__dirname, '../public', img))) err.push('صورة ناقصة: ' + r);
      c.q[LV[li]].push({ q: 'لمن هاتان العينان؟', a: x[1], options: o, alt: al, img, credit: eyes[id]?.credit }); n++; continue;
    }
    const k = norm(x[0]); if (seen.has(k)) err.push('مكرر: ' + x[0]); seen.set(k, 1);
    if (norm(x[0]).includes(norm(x[1])) && x[1].length > 3) console.log('تلميح:', x[0], '=', x[1]);
    c.q[LV[li]].push({ q: x[0], a: x[1], options: o, alt: al, ...(was.has(x[0]) ? { was: was.get(x[0]) } : {}) }); n++;
  }
}
// ترتيب الصعوبة من levels.txt
let cur, slot;
const place = () => { if (cur) LV.forEach((l, i) => cur.q[l] = slot.slice(i * 8, i * 8 + 8)); };
for (const r of fs.readFileSync(path.join(__dirname, 'levels.txt'), 'utf8').split('\n')) {
  if (!r.trim() || r.startsWith('//')) continue;
  if (r[0] === '@') { place(); cur = db.find(x => x.cat === r.slice(1).trim()); if (!cur) throw Error('فئة ' + r); cur.src = slot = LV.flatMap(l => cur.q[l]); slot = [...slot]; continue; }
  if (r[0] === '!') { for (const n of r.match(/\d+/g)) cur.src[n - 1].k += '#2'; continue; }
  const m = r.match(/^(\d00)=(.*)$/);
  if (m) m[2].split(',').forEach((n, i) => slot[LV.indexOf(+m[1]) * 8 + i] = cur.src[n - 1]);
  else for (const p of r.trim().split(/\s+/)) { const [a, b] = p.split('-').map(n => n - 1); if (a >> 3 === b >> 3) err.push('نفس المستوى: ' + cur.cat + ' ' + p); [slot[a], slot[b]] = [slot[b], slot[a]]; }
}
place();
for (const c of db) if (new Set(LV.flatMap(l => c.q[l])).size !== 40) err.push('ترتيب ناقص: ' + c.cat);
for (const c of db) for (const l of LV) for (const x of c.q[l]) if (!x.options) { x.options = [x.a, ...wrong({ ...x, k: x.k || x.q }, l, c)]; if (x.options.length !== 4) err.push('خيارات ناقصة: ' + x.a); }
for (const c of db) for (const l of LV) for (const x of c.q[l]) if (x.t === 'grid') { try { Object.assign(x, grid(c.cat, x.a, l, [...LV.flatMap(l => c.q[l].map(y => y.a)), ...(c.near || [])])); } catch (e) { err.push(e.message); } }
for (const c of db) for (const l of LV) if (c.q[l].length !== 8) err.push(`عدد: ${c.cat} ${l} = ${c.q[l].length}`);
// مقارنة مع كل الأسئلة القديمة (tools/old) حتى لا يرجع سؤال قديم
const W = q => new Set(q.replace(/[؟«»:]/g, '').split(' ').filter(w => w.length > 3).map(norm));
const old = fs.readdirSync(path.join(__dirname, 'old')).flatMap(f => fs.readFileSync(path.join(__dirname, 'old', f), 'utf8').split('\n')).filter(r => r.includes('|')).map(r => { const p = r.split('|'); return { q: p[0], a: norm(p[1]), w: W(p[0]) }; });
const all = db.flatMap(c => Object.values(c.q).flat().filter(x => !x.img && !x.k).map(x => ({ q: x.q, a: norm(x.a), w: W(x.q) })));
const freq = {}; for (const x of [...old, ...all]) for (const w of x.w) freq[w] = (freq[w] || 0) + 1;
const oldK = new Set(old.map(o => norm(o.q)));
const same = (x, o) => { if (x.a !== o.a) return false; const k = [...x.w].filter(w => o.w.has(w)), m = Math.min(x.w.size, o.w.size); return k.some(w => freq[w] <= 30) && k.length / m >= .5; };
all.forEach((x, i) => {
  if (oldK.has(norm(x.q))) err.push('سؤال قديم: ' + x.q);
  for (const o of old) if (same(x, o)) console.log('يشبه قديم:', x.q, '<>', o.q, '=', x.a);
  for (let j = i + 1; j < all.length; j++) if (same(x, all[j])) console.log('يشبه جديد:', x.q, '<>', all[j].q, '=', x.a);
});
// كود نقل السجل بين الأجهزة يعتمد على رمز قصير لكل سؤال، فلازم ما يتكرر
const hs = new Map(); for (const c of db) for (const l of LV) for (const x of c.q[l]) { const k = x.k || x.img || x.q; let a = 2166136261, b = 5381; for (const ch of k) { a = Math.imul(a ^ ch.codePointAt(0), 16777619); b = Math.imul(b, 33) + ch.codePointAt(0) | 0; } const h = ((a ^ b * 7) >>> 2).toString(36).padStart(6, '0'); if (hs.has(h)) err.push('رمز مكرر: ' + k + ' / ' + hs.get(h)); hs.set(h, k); }
console.log(db.length, 'فئة،', n, 'سؤال');
if (err.length) { console.log(err.join('\n')); process.exit(1); }
if (db.length !== COUNT) { console.log('الفئات ناقصة، ما انكتب بنك الأسئلة'); process.exit(1); }
// الأسئلة تبقى بالسيرفر فقط، وما تنحط أبداً بمجلد public
fs.writeFileSync(path.join(__dirname, '../server/db.mjs'), '// بنك الأسئلة، مولّد من tools/q*.txt\nexport default ' + JSON.stringify(db.map(c => ({ cat: c.cat, q: c.q }))) + ';\n');
// الرسومات الصغيرة بملف واحد حتى تنفتح أسرع (الخرائط تبقى ملفات منفصلة لأنها أكبر)
const pics = {};
for (const d of ['flags', 'focus2', 'gray', 'pass', 'films']) for (const f of fs.readdirSync(path.join(__dirname, '../public/pics', d)).sort()) pics[`pics/${d}/${f}`] = fs.readFileSync(path.join(__dirname, '../public/pics', d, f), 'utf8');
fs.writeFileSync(path.join(__dirname, '../public/pics.js'), '// رسومات الأعلام والجوازات والألغاز — مولّدة من مجلد pics\nwindow.PICS = {\n' + Object.entries(pics).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n};\n');
