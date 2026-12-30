'use strict';
/* ===== التخزين ===== */
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch (e) { return mem[k] ?? d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const USED = 'sinGameUsed_v3', GAME = 'sinGameState_v3';
const SIZES = [6, 8, 12, 16]; // عدد الفئات بكل لعبة، يختاره اللاعبون
const fat = n => n + (n > 10 ? ' فئة' : ' فئات');
const LEVELS = [100, 200, 300, 400, 500];
const TOTAL = DB.reduce((n, c) => n + LEVELS.reduce((m, l) => m + c.q[l].length, 0), 0);
const GROUPS = [
  ['إسلاميات', 'الأنبياء والرسل|قصص القرآن|القرآن الكريم|السيرة النبوية|الصحابة|التاريخ الإسلامي|غزوات ومعارك|أركان وعبادات|علماء المسلمين|مساجد ومقدسات|نساء في الإسلام|أحاديث وأذكار|معاني كلمات القرآن'],
  ['كرة ورياضة', 'كرة القدم|كأس العالم|نجوم الكرة|دوريات وأندية|دوري أبطال أوروبا|مدربون|مسيرة لاعب|رقم اللاعب|اسم اللاعب|من سجل الهدف|ريال مدريد|برشلونة|رياضات متنوعة'],
  ['خمن الصورة', 'من هو اللاعب|من عيونه|خمن الممثل الأجنبي|خمن الممثل التركي|خمن الممثل العربي|خمن الملعب|خمن المكان|خمن الفيلم|زووم'],
  ['جغرافيا وتاريخ', 'الجغرافيا والعواصم|الدول العربية|تاريخ العالم|معالم حول العالم|أعلام وعملات|بحار ومحيطات|سياحة وسفر|عالم الطيران|ما هي الدولة|ما هي المدينة|رؤساء الدول|الحرب العالمية|لغات ولهجات|أعلام|خرائط|جوازات'],
  ['ثقافة وعلوم', 'العلوم والطبيعة|الفضاء والكواكب|عالم الحيوان|جسم الإنسان والطب|أدب ولغة عربية|تقنية واختراعات|رياضيات وذكاء|معلومات عامة'],
  ['دراسة ومهن', 'طب الأسنان|مصطلحات الصيدلة|هندسة الحاسوب|التمريض'],
  ['ترفيه ومنوعات', 'شخصيات مشهورة|أفلام ومسلسلات|ممثلون سوريون|ممثلون أتراك|باب الحارة|الزير سالم|طقم فنان عربي|أنمي|ألعاب الفيديو|عالم السيارات|أكلات ومطبخ|ألغاز وأمثال'],
  ['ولا كلمة ورسم', 'ولا كلمة|ولا كلمة عامة|ولا كلمة أمثال|ولا كلمة كروية|رسم'],
  ['ألغاز وتركيز', 'بدون نقاط|كلمات معكوسة|لون الصورة|ركز شوي']
].map(([g, l]) => [g, l.split('|')]);

/* ===== نظام عدم التكرار =====
   السؤال يُسحب لحظة فتح الخانة ويُسجل مستخدماً قبل أن يظهر، فلا يرجع أبداً
   حتى لو أُعيد تحميل الصفحة. لا توجد إعادة تعبئة تلقائية. */
const used = () => new Set(store.get(USED, []));
// أسئلة الصور والأصوات والتمثيل نصها واحد، فمفتاحها الملف أو الكلمة. و was صياغة السؤال القديمة حتى ما يرجع بعد تعديل صياغته
const keyOf = x => x.k || x.img || x.q;
const isSeen = (u, x) => u.has(keyOf(x)) || (x.was && u.has(x.was));
const unused = (cat, level) => {
  const u = used(), c = DB.find(x => x.cat === cat);
  return (level ? [level] : LEVELS).flatMap(l => c.q[l]).filter(x => !isSeen(u, x));
};
function draw(cat, level) {
  // نفس المستوى أولاً، وإذا خلص فأقرب مستوى له من نفس الفئة
  const order = [...LEVELS].sort((a, b) => Math.abs(a - level) - Math.abs(b - level));
  for (const l of order) {
    const pool = unused(cat, l);
    if (pool.length) {
      const x = pool[Math.floor(Math.random() * pool.length)];
      store.set(USED, [...used(), keyOf(x)]);
      return x;
    }
  }
  return null;
}
/* ===== سجل الأسئلة ونقله بين الأجهزة =====
   كل سؤال له رمز من 6 أحرف. الكود ينضاف على سجل الجهاز الثاني وما يحذف منه شي. */
const ALL = DB.flatMap(c => LEVELS.flatMap(l => c.q[l].map(x => ({ x, cat: c.cat, level: l }))));
const hash = k => { let a = 2166136261, b = 5381; for (const ch of k) { a = Math.imul(a ^ ch.codePointAt(0), 16777619); b = Math.imul(b, 33) + ch.codePointAt(0) | 0; } return ((a ^ b * 7) >>> 2).toString(36).padStart(6, '0'); };
const makeCode = () => { const u = used(); return 'SJ1.' + ALL.filter(({ x }) => isSeen(u, x)).map(({ x }) => hash(keyOf(x))).join('') + '.'; };
function readCode(t) {
  const m = String(t).replace(/\s+/g, '').match(/SJ1\.((?:[0-9a-z]{6})*)\./); if (!m) return null;
  const h = new Set(m[1].match(/.{6}/g) || []), u = used(), add = ALL.filter(({ x }) => h.has(hash(keyOf(x))) && !u.has(keyOf(x))).map(({ x }) => keyOf(x));
  store.set(USED, [...u, ...add]); return add.length;
}
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ===== تلميح أول حرف: بدون «ال» التعريف ===== */
function firstLetter(ans, options = []) {
  // إذا أغلب الخيارات تبدأ بنفس الكلمة (عام الفيل، عام الحزن...) نتخطاها حتى يفيد التلميح
  const w = ans.split(' ')[0], rest = ans.slice(w.length + 1);
  if (rest.length > 2 && options.filter(x => x.split(' ')[0] === w).length >= 3) ans = rest;
  let s = ans.replace(/[\u064B-\u0652\u0670]/g, '').replace(/^(سورة|آية)\s+/, '').trim();
  s = s.replace(/^ال(?=.{2})/, '');
  if (/^\d/.test(s)) return { label: 'يبدأ بالرقم', ch: s[0] };
  return { label: 'أول حرف', ch: s[0] };
}

/* ===== الحالة ===== */
const fresh = () => ({ phase: 'setup', count: 2, nc: 8, names: ['الفريق الأول', 'الفريق الثاني', 'الفريق الثالث', 'الفريق الرابع'], cats: [], teams: [], turn: 0, done: {}, open: null });
let S = Object.assign(fresh(), store.get(GAME, {}));
if (S.phase === 'log') S.phase = 'setup';
// سؤال مفتوح انحذفت صورته أو صوته بتحديث جديد
if (S.open && (S.open.src || S.open.img) && !ALL.some(({ x }) => x.src === S.open.src && x.img === S.open.img)) S.open = null;
// لعبة محفوظة بيها فئة انحذفت أو تغير اسمها: نرتب الخانات من جديد
{
  const RENAMED = { 'كرتون وأنمي': 'أنمي', 'خمن الصورة': 'خمن الفيلم', 'ممثلون سوريون وأتراك': 'ممثلون سوريون' }, has = c => DB.some(d => d.cat === c);
  const old = S.cats.map(c => RENAMED[c] || c), idx = {}; let n = 0;
  old.forEach((c, i) => { if (has(c)) idx[i] = n++; });
  const move = k => { const [i, l] = k.split('-'); return i in idx ? idx[i] + '-' + l : null; };
  S.done = Object.fromEntries(Object.keys(S.done).map(move).filter(Boolean).map(k => [k, true]));
  if (S.open) { S.open.cat = RENAMED[S.open.cat] || S.open.cat; if (has(S.open.cat)) S.open.key = move(S.open.key); else S.open = null; }
  S.cats = old.filter(has);
  if (S.phase === 'playing' && !S.open && Object.keys(S.done).length >= S.cats.length * LEVELS.length) S.phase = 'ended';
}
const save = () => store.set(GAME, S);
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nameOf = (t, i) => t.name.trim() || 'الفريق ' + (i + 1);

const ART = `<svg class="art" viewBox="0 0 560 300" role="img" aria-label="رأسان متقابلان وجهاً لوجه">
<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2fd0c9"/><stop offset="1" stop-color="#0f9492"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f0526a"/><stop offset="1" stop-color="#c02341"/></linearGradient></defs>
<g fill="#053a40" transform="translate(0 10)"><path transform="translate(274 36) scale(1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/><path transform="translate(286 36) scale(-1.18 1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/></g>
<path fill="url(#g1)" transform="translate(274 34) scale(1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/><path fill="url(#g2)" transform="translate(286 34) scale(-1.18 1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/>
<g fill="#fff" font-family="Lalezar,Tahoma" font-size="150" text-anchor="middle"><text x="426" y="178">؟</text><text x="134" y="178">!</text></g></svg>`;
const CO = 'برمجة وتطوير عبدالله العاصي <a href="tel:05362526205" dir="ltr">05362526205</a>';

/* ===== الشاشات ===== */
function setupView() {
  const seen = used(), u = DB.reduce((n, c) => n + LEVELS.reduce((m, l) => m + c.q[l].filter(x => isSeen(seen, x)).length, 0), 0), ready = S.cats.length === S.nc, avail = DB.filter(c => unused(c.cat).length >= 5).length;
  return `<header class="hero"><div><h1>راس براس</h1><p>${DB.length} فئة و${TOTAL} سؤال. كل سؤال يطلع مرة وحدة وما يرجع.</p></div>${ART}</header>
<section class="setup"><div class="wrap"><h2>الفرق</h2><div class="teams"><div class="seg" role="group" aria-label="عدد الفرق">${[2, 3, 4].map(n => `<button id="n${n}" data-a="count" data-v="${n}" aria-pressed="${S.count === n}">${n}</button>`).join('')}</div>
${S.names.slice(0, S.count).map((n, i) => `<label>اسم الفريق ${i + 1}<input id="name${i}" data-name="${i}" maxlength="24" value="${esc(n)}"></label>`).join('')}</div>
<div class="row"><h2>اختاروا ${fat(S.nc)}</h2><div class="seg" role="group" aria-label="عدد الفئات">${SIZES.map(n => `<button id="z${n}" data-a="size" data-v="${n}" aria-pressed="${S.nc === n}" ${avail < n ? 'disabled' : ''}>${n}</button>`).join('')}</div><div><button id="rnd" data-a="random">اختيار عشوائي</button> <button id="clr" data-a="clear" ${S.cats.length ? '' : 'disabled'}>مسح</button></div></div>
${GROUPS.map(([g, rs]) => `<h3>${g}</h3><div class="cats">${rs.map(n => [DB.find(c => c.cat === n), DB.findIndex(c => c.cat === n)]).map(([c, i]) => {
    const on = S.cats.includes(c.cat), left = unused(c.cat).length;
    return `<button class="cat" id="c${i}" data-a="cat" data-v="${i}" aria-pressed="${on}" ${left < 5 || (ready && !on) ? 'disabled' : ''}>${c.cat}<small>${left < 5 ? 'خلصت أسئلتها' : 'باقي ' + left + ' سؤال'}</small></button>`;
  }).join('')}</div>`).join('')}
<div class="hist"><p class="left">انسحب ${u} سؤال من أصل ${TOTAL}، وما راح يرجعون.</p><button id="tolog" data-a="log">الأسئلة الي طلعت</button><button id="tomove" data-a="move">نقل السجل لجهاز ثاني</button></div><p class="co">${CO}</p></div></section>
<div class="go"><div><span>${S.cats.length} من ${fat(S.nc)}</span><button id="start" class="red" data-a="start" ${ready ? '' : 'disabled'}>ابدأ اللعبة</button></div></div>`;
}
// الأسئلة الي طلعت مع أجوبتها، مرتبة حسب الفئة
function logView() {
  const u = used(), seen = ALL.filter(({ x }) => isSeen(u, x)), by = new Map();
  for (const s of seen) by.set(s.cat, [...(by.get(s.cat) || []), s]);
  return `<header class="top"><h1>الأسئلة الي طلعت</h1><button id="back" data-a="back">رجوع</button></header>
<section class="log"><p>${seen.length ? `${seen.length} سؤال من ${fat(by.size)}. اضغطوا على الفئة حتى تشوفون أسئلتها وأجوبتها.` : 'بعد ما طلع أي سؤال على هذا الجهاز.'}</p>
${[...by].map(([c, l]) => `<details><summary>${c}<small>${l.length} من 40</small></summary><ol>${l.map(({ x, level }) => `<li><b>${level}</b>${x.img || x.t === 'img' || x.t === 'zoom' ? `<img loading="lazy" src="${x.img || picSrc(x.src)}" alt="">` : ''}<span>${x.q}</span><strong>${x.a}</strong></li>`).join('')}</ol></details>`).join('')}</section><footer>${CO}</footer>`;
}
function boardView() {
  return `<header class="top"><h1>راس براس</h1><button id="quit" data-a="quit">إنهاء اللعبة</button></header>
<section class="score">${S.teams.map((t, i) => `<div class="team ${i === S.turn ? 'on' : ''}"><small>${i === S.turn ? 'الدور عليهم' : ''}</small><input id="t${i}" data-team="${i}" maxlength="24" aria-label="اسم الفريق ${i + 1}" value="${esc(t.name)}"><div><button id="m${i}" data-a="adj" data-v="${i},-100" aria-label="نقّص 100 من ${esc(nameOf(t, i))}">−</button><span class="big">${t.score}</span><button id="p${i}" data-a="adj" data-v="${i},100" aria-label="زوّد 100 إلى ${esc(nameOf(t, i))}">+</button></div></div>`).join('')}</section>
<section class="board${S.cats.length > 8 ? ' two' : ''}" style="--n:${S.cats.length > 8 ? Math.ceil(S.cats.length / 2) : S.cats.length}">${S.cats.map((c, ci) => `<div class="col"><h2>${c}</h2>${LEVELS.map(l => { const k = ci + '-' + l, d = S.done[k]; return `<button class="cell" id="k${k}" data-a="open" data-v="${k}" ${d ? 'disabled' : ''} aria-label="${c} ${l} نقطة${d ? '، انتهى' : ''}">${d ? '' : l}</button>`; }).join('')}</div>`).join('')}</section><footer>${CO}</footer>`;
}
// التبديل مسموح فقط إذا بقي عدد كافٍ لبقية خانات الفئة
// تبديل السؤال: مرة وحدة لكل فريق بكل اللعبة
const canSwap = () => { if (S.teams[S.turn].life.swap) return false; const ci = S.cats.indexOf(S.open.cat); const need = LEVELS.filter(l => !S.done[ci + '-' + l]).length; return unused(S.open.cat).length > need; };
const picSrc = s => window.PICS?.[s] ? 'data:image/svg+xml,' + encodeURIComponent(PICS[s]).replace(/'/g, '%27') : s;
// صورة أو صوت أو تمثيل أو رسم، حسب نوع السؤال
function mediaView(o) {
  if (o.img) return `<img class="eye" src="${o.img}" alt="صورة عين شخص مشهور">`;
  if (o.t === 'snd') return `<button id="play" class="play" data-a="play">${sound && !sound.paused ? 'وقّف الصوت' : 'اسمع الصوت'}</button>`;
  if (o.t === 'act' || o.t === 'draw') {
    if (o.show) return o.t === 'draw' ? '<canvas id="pad" width="900" height="500" aria-label="لوحة الرسم"></canvas>' : '';
    return `<div class="secret"><button id="peek" data-a="peek" aria-pressed="${!!o.peek}">${o.peek ? 'أخفي الكلمة' : 'شوف الكلمة'}</button>${o.peek ? `<b>${o.a}</b>` : `<small>${o.t === 'draw' ? 'الرسّام' : 'الممثل'} وحده يشوفها، والباقي يديرون وجههم</small>`}</div>${o.t === 'draw' ? '<canvas id="pad" width="900" height="500" aria-label="لوحة الرسم"></canvas><button id="wipe" data-a="wipe">امسح الرسم</button>' : ''}`;
  }
  if (o.src) return `<div class="pic ${o.t}${o.show ? ' clear' : ''}"><img src="${o.t === 'zoom' && o.show ? o.src.replace('.jpg', 'f.jpg') : picSrc(o.src)}" alt="صورة السؤال"></div>`;
  return '';
}
function questionView() {
  const o = S.open, t = S.teams[S.turn], h = firstLetter(o.a, o.options), life = (k, txt) => `<button id="L${k}" data-a="life" data-v="${k}" ${t.life[k] || o.show ? 'disabled' : ''}>${txt}</button>`;
  return `<section class="q"><header class="qh"><div><h2>${o.cat}، ${o.level} نقطة</h2><p>الدور على ${esc(nameOf(t, S.turn))}</p></div><button id="time" data-a="pause" aria-label="المؤقت، اضغط للإيقاف أو التشغيل"></button></header>
<div class="card">${mediaView(o)}${o.show ? `<p class="sm">${o.q}</p><p class="ans">${o.a}</p>${o.alt?.length ? `<div class="alt"><b>تنقبل أيضاً</b><div>${o.alt.map(x => `<span>${x}</span>`).join('')}</div></div>` : ''}${o.credit ? `<p class="credit">${o.t === 'snd' ? 'الصوت' : 'الصورة'}: ${esc(o.credit)}${o.img ? '، مقصوصة من ويكيميديا كومنز' : ''}</p>` : ''}` : `<p class="txt">${o.q}</p>${o.hint ? `<div class="hint">${h.label}<b>${h.ch}</b></div>` : ''}${o.opts ? `<div class="opts">${o.opts.map(x => `<span>${x}</span>`).join('')}</div>` : ''}`}
${o.call > 0 && !o.show ? `<div class="call"><h2>اتصال بصديق</h2><span class="big" id="callT">${o.call}</span><button id="endcall" data-a="endcall">إنهاء المكالمة</button></div>` : ''}</div>
<div><div class="tools">${life('call', 'اتصال بصديق')}${life('opts', 'خيارات')}${life('hint', 'أول حرف')}<button id="swap" data-a="swap" ${o.show || !canSwap() ? 'disabled' : ''}>بدّل السؤال</button><button id="show" data-a="show">${o.show ? 'رجوع للسؤال' : 'كشف الجواب'}</button></div>
<div class="who"><h3>منو جاوب صح؟</h3><div>${S.teams.map((x, i) => `<button id="w${i}" data-a="win" data-v="${i}" aria-pressed="${o.win === i}">${esc(nameOf(x, i))}</button>`).join('')}<button id="w-1" data-a="win" data-v="-1" aria-pressed="${o.win === -1}">محد جاوب</button><button id="next" class="red" data-a="next" ${o.win === null ? 'disabled' : ''}>التالي</button></div></div></div></section>`;
}
function endView() {
  const r = S.teams.map((t, i) => ({ n: nameOf(t, i), s: t.score })).sort((a, b) => b.s - a.s), top = r.filter(x => x.s === r[0].s);
  return `<section class="end"><p class="sm">${top.length > 1 ? 'تعادل بين' : 'الفريق الفائز'}</p><h1>${top.map(x => esc(x.n)).join(' و')}</h1><ol>${r.map(x => `<li class="${x.s === r[0].s ? 'win' : ''}"><span>${esc(x.n)}</span><span>${x.s} نقطة</span></li>`).join('')}</ol><button id="again" class="red" data-a="again">جولة جديدة بأسئلة جديدة</button></section><footer>${CO}</footer>`;
}
function render(top) {
  const f = document.activeElement?.id;
  app.innerHTML = S.phase === 'setup' ? setupView() : S.phase === 'log' ? logView() : S.phase === 'ended' ? endView() : S.open ? questionView() : boardView();
  if (S.open) { paintTime(); paintPad(); }
  if (top) scrollTo(0, 0);
  if (f) document.getElementById(f)?.focus({ preventScroll: true });
  save();
}

/* ===== المؤقت والصوت ===== */
function paintTime() {
  const el = document.getElementById('time'), o = S.open;
  if (!el) return;
  el.textContent = o.paused ? 'Ⅱ' : o.time;
  el.style.setProperty('--p', o.time / 60 * 100 + '%');
  el.classList.toggle('end', o.time <= 10);
}
setInterval(() => {
  const o = S.open;
  if (!o || o.show || o.paused || document.querySelector('dialog[open]')) return;
  if (o.call > 0) {
    if (--o.call === 0) { beep(300, .5); render(); }
    else { document.getElementById('callT').textContent = o.call; save(); }
  } else if (o.time > 0) { o.time--; paintTime(); save(); if (o.time === 0) beep(200, .6); }
}, 1000);
let ctx;
function beep(f, d, to) {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime;
    o.connect(g); g.connect(ctx.destination); o.frequency.setValueAtTime(f, n);
    if (to) o.frequency.exponentialRampToValueAtTime(to, n + .12);
    g.gain.setValueAtTime(.3, n); g.gain.exponentialRampToValueAtTime(.01, n + d); o.start(n); o.stop(n + d);
  } catch (e) {}
}

let sound = null;
function hush() { if (sound) { sound.pause(); sound = null; } }
function play(src) {
  if (sound && !sound.paused) return hush();
  hush(); const s = sound = new Audio(src), done = () => { if (sound === s) { sound = null; const b = document.getElementById('play'); if (b) b.textContent = 'اسمع الصوت'; } };
  s.onended = done; s.onerror = done; s.play().catch(done);
}

/* ===== لوحة الرسم: الخطوط تبقى بالذاكرة لأن الشاشة تنرسم من جديد ===== */
let lines = [];
function paintPad() {
  const c = document.getElementById('pad'); if (!c) return;
  const g = c.getContext('2d'), at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  const line = l => { g.beginPath(); g.moveTo(...l[0]); l.forEach(p => g.lineTo(...p)); g.lineTo(l.at(-1)[0] + .1, l.at(-1)[1]); g.stroke(); };
  g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#123';
  g.clearRect(0, 0, c.width, c.height); lines.forEach(line);
  if (S.open.show) return;
  let cur = null;
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); cur = [at(e)]; lines.push(cur); line(cur); };
  c.onpointermove = e => { if (cur) { cur.push(at(e)); line(cur.slice(-2)); } };
  c.onpointerup = c.onpointercancel = () => { cur = null; };
}

/* ===== الأوامر ===== */
function ask(text, yes) {
  const d = document.getElementById('ask');
  document.getElementById('askText').textContent = text;
  document.getElementById('askYes').onclick = () => { d.close(); yes(); };
  document.getElementById('askNo').onclick = () => d.close();
  d.showModal();
}
const newOpen = (cat, level, key, x) => (hush(), lines = [], { cat, level, key, q: x.q, a: x.a, options: x.options, alt: x.alt || [], img: x.img, k: x.k, t: x.t, src: x.src, peek: false, credit: x.credit, time: 60, show: false, win: null, opts: null, hint: false, call: 0, paused: false });
function moveDialog() {
  const d = document.getElementById('move'), out = document.getElementById('mvOut'), inp = document.getElementById('mvIn'), msg = document.getElementById('mvMsg');
  out.value = makeCode(); inp.value = ''; msg.textContent = '';
  document.getElementById('mvCopy').onclick = async () => { out.select(); try { await navigator.clipboard.writeText(out.value); } catch (e) { document.execCommand('copy'); } msg.textContent = 'انتسخ الكود. ارسلوه لنفسكم وافتحوا اللعبة بالجهاز الثاني.'; };
  document.getElementById('mvAdd').onclick = () => { const n = readCode(inp.value); msg.textContent = n === null ? 'الكود ناقص أو غلط. انسخوه كامل من أوله لآخره.' : n ? `انضاف ${n} سؤال للسجل، وما راح يطلعون هنا.` : 'كل أسئلة هذا الكود مسجلة هنا من قبل.'; if (n) { out.value = makeCode(); render(); } };
  document.getElementById('mvClose').onclick = () => d.close();
  d.showModal();
}
const A = {
  log() { S.phase = 'log'; return true; },
  back() { S.phase = 'setup'; return true; },
  move() { moveDialog(); },
  count(v) { S.count = +v; },
  size(v) { S.nc = +v; S.cats = S.cats.slice(0, S.nc); },
  cat(v) { const c = DB[v].cat; S.cats = S.cats.includes(c) ? S.cats.filter(x => x !== c) : S.cats.length < S.nc ? [...S.cats, c] : S.cats; },
  random() { S.cats = shuffle(DB.map(c => c.cat).filter(c => unused(c).length >= 5)).slice(0, S.nc); },
  clear() { S.cats = []; },
  start() {
    S.cats = S.cats.filter(c => unused(c).length >= 5);
    if (S.cats.length !== S.nc) return;
    S.teams = S.names.slice(0, S.count).map(name => ({ name, score: 0, life: {} }));
    S.turn = 0; S.done = {}; S.open = null; S.phase = 'playing'; return true;
  },
  quit() { ask('تنهون اللعبة وترجعون للبداية؟ النقاط راح تنمسح.', () => { hush(); S.phase = 'setup'; S.open = null; S.cats = []; render(true); }); },
  adj(v) { const [i, d] = v.split(',').map(Number); S.teams[i].score += d; },
  open(v) {
    const [ci, l] = v.split('-').map(Number), x = draw(S.cats[ci], l);
    S.done[v] = true;
    if (x) { S.open = newOpen(S.cats[ci], l, v, x); beep(600, .5, 1200); }
    return true;
  },
  swap() {
    if (!canSwap()) return;
    S.teams[S.turn].life.swap = true;
    const o = S.open, x = draw(o.cat, o.level);
    if (x) { S.open = newOpen(o.cat, o.level, o.key, x); beep(500, .4, 900); }
  },
  life(k) { const t = S.teams[S.turn], o = S.open; if (t.life[k]) return; t.life[k] = true; if (k === 'call') o.call = 30; if (k === 'hint') o.hint = true; if (k === 'opts') o.opts = shuffle(o.options); },
  play() { play(S.open.src); },
  peek() { S.open.peek = !S.open.peek; },
  wipe() { lines = []; },
  endcall() { S.open.call = 0; },
  pause() { S.open.paused = !S.open.paused; },
  show() { hush(); S.open.peek = false; S.open.show = !S.open.show; },
  win(v) { if (!S.open.show) hush(); S.open.win = +v; S.open.show = true; },
  next() {
    const o = S.open; if (o.win === null) return;
    if (o.win >= 0) S.teams[o.win].score += o.level;
    S.open = null; hush();
    if (Object.keys(S.done).length >= S.cats.length * LEVELS.length) { S.phase = 'ended'; beep(500, .8, 1400); }
    else S.turn = (S.turn + 1) % S.teams.length;
    return true;
  },
  again() { S.phase = 'setup'; S.cats = []; return true; }
};
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) render(A[b.dataset.a](b.dataset.v) === true);
});
app.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.name) S.names[d.name] = e.target.value;
  if (d.team) S.teams[d.team].name = e.target.value;
  save();
});
render();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && self === top) navigator.serviceWorker.register('sw.js').catch(() => {});

// للمطور فقط: تصفير سجل الأسئلة من الكونسول
window.resetUsedQuestions = () => { store.set(USED, []); render(); };
