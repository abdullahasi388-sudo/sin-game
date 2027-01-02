'use strict';
/* ===== التخزين ===== */
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch (e) { return mem[k] ?? d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const USED = 'sinGameUsed_v3', GAMES = 'sinGameState_v3'; // USED سجل النسخة القديمة، ينضاف للحساب ولا ينمسح
let GAME = GAMES;
const NC = 8; // كل جولة 8 فئات و40 سؤال
const fat = n => n + (n > 10 ? ' فئة' : ' فئات');
const LEVELS = [100, 200, 300, 400, 500];
const GROUPS = [
  ['ألعاب سريعة', 'سموا خمسة|تحدي الحرف|الدخيل|منو أنا|منو الأكبر|كلمة وعكسها|فوازير|الكلمة الممنوعة|شنو المشترك|كم تتوقع|منو أول|رتبوهم|حروف مخربطة'],
  ['خريطة الحروف', 'حروف اللاعبين|حروف المسلسلات السورية|حروف المدن|حروف الدول|حروف إسلامية|حروف الممثلين|حروف الأندية|حروف الحيوانات|حروف الأكلات|حروف السيارات'],
  ['إسلاميات', 'الأنبياء والرسل|قصص القرآن|القرآن الكريم|السيرة النبوية|الصحابة|التاريخ الإسلامي|غزوات ومعارك|أركان وعبادات|علماء المسلمين|مساجد ومقدسات|نساء في الإسلام|أحاديث وأذكار|معاني كلمات القرآن|كمل الآية|بأي سورة'],
  ['كرة ورياضة', 'كرة القدم|كأس العالم|نجوم الكرة|دوريات وأندية|دوري أبطال أوروبا|مدربون|مسيرة لاعب|رقم اللاعب|اسم اللاعب|انتقالات اللاعبين|شعارات الأندية|من سجل الهدف|ريال مدريد|برشلونة|المصارعة|رياضات متنوعة'],
  ['خمن الصورة', 'من هو اللاعب|من عيونه|خمن الممثل الأجنبي|خمن الممثل التركي|خمن الممثل العربي|خمن الملعب|خمن المكان|خمن الفيلم|زووم'],
  ['جغرافيا وتاريخ', 'الجغرافيا والعواصم|الدول العربية|تاريخ العالم|معالم حول العالم|أعلام وعملات|بحار ومحيطات|سياحة وسفر|عالم الطيران|ما هي الدولة|ما هي المدينة|رؤساء الدول|الحرب العالمية|لغات ولهجات|مدن سورية|كلمات تركية|أعلام|خرائط|جوازات'],
  ['ثقافة وعلوم', 'العلوم والطبيعة|الفضاء والكواكب|عالم الحيوان|جسم الإنسان والطب|أدب ولغة عربية|تقنية واختراعات|رياضيات وذكاء|شعارات الشركات|معلومات عامة'],
  ['دراسة ومهن', 'طب الأسنان|مصطلحات الصيدلة|هندسة الحاسوب|التمريض'],
  ['ترفيه ومنوعات', 'منو قالها|شخصيات مشهورة|أفلام ومسلسلات|لهجة سورية|ممثلون سوريون|ممثلون أتراك|باب الحارة|رجال العز|ليالي الصالحية|الخوالي|زمن البرغوث|أهل الراية|ضيعة ضايعة|وادي الذئاب|بأي مسلسل|منو الممثل|أكلات سورية|الزير سالم|طقم فنان عربي|أنمي|ألعاب الفيديو|عالم السيارات|أكلات ومطبخ|ألغاز وأمثال'],
  ['ولا كلمة ورسم', 'ولا كلمة|ولا كلمة عامة|ولا كلمة أمثال|ولا كلمة كروية|رسم'],
  ['ألغاز وتركيز', 'بدون نقاط|كلمات معكوسة|لون الصورة|ركز شوي']
].map(([g, l]) => [g, l.split('|')]);

/* ===== الاتصال بالسيرفر =====
   الأسئلة والرصيد وسجل الي طلع كلها محفوظة بالحساب. السؤال ينحسب بالسيرفر قبل ما يظهر، فلا يرجع أبداً. */
let ME = null, INFO = { contact: '', packages: [] }, LOG = null, busy = false, note = '';
const API = '6'; // لازم يطابق API بملف server/core.mjs
class ApiError extends Error {}
async function api(path, body) {
  let r, d;
  try { r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); d = await r.json(); }
  catch (e) { throw Object.assign(new ApiError('ماكو اتصال بالنت. تأكدوا منه وجربوا مرة ثانية.'), { code: 'net' }); }
  // السيرفر صار أحدث من هذي الصفحة: تتحدث لحالها، والجولة محفوظة
  const v = r.headers.get('x-rb');
  if (v && v !== API && sessionStorage.getItem('rb') !== v) { sessionStorage.setItem('rb', v); location.reload(); return new Promise(() => {}); }
  if (!r.ok) throw Object.assign(new ApiError(d.error), { code: d.code });
  return d;
}
const catOf = c => ME.cats.find(x => x.cat === c);
const unused = c => { const x = catOf(c); return x ? x.n.reduce((a, b) => a + b, 0) - x.r : 0; }; // بدون المحجوز للجولات المحفوظة
const hash = k => { let a = 2166136261, b = 5381; for (const ch of k) { a = Math.imul(a ^ ch.codePointAt(0), 16777619); b = Math.imul(b, 33) + ch.codePointAt(0) | 0; } return ((a ^ b * 7) >>> 2).toString(36).padStart(6, '0'); };
const wa = t => `https://wa.me/${INFO.contact}?text=${encodeURIComponent(t)}`;
function out(e) { // الحساب انفتح بجهاز ثاني أو انقفل: اللعبة تبقى محفوظة وتكمل بعد الدخول
  hush(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); ME = null; note = e.message; render(true);
}
function fail(e) {
  if (!(e instanceof ApiError)) throw e;
  if (['login', 'kicked', 'closed'].includes(e.code)) return out(e);
  if (e.code === 'done') { ME.left = 0; S.open = null; S.phase = 'setup'; return render(true); }
  if (e.code === 'nogame') { S.open = null; S.phase = 'setup'; S.gid = null; render(true); }
  tell(e.message);
}
function tell(t) { const d = document.getElementById('tell'); document.getElementById('tellText').textContent = t; document.getElementById('tellOk').onclick = () => d.close(); if (!d.open) d.showModal(); }
async function enter(me) {
  ME = me; ME.swaps = me.game?.swaps || 0; note = ''; GAME = GAMES + ':' + me.user;
  // أول دخول على جهاز بيه اللعبة القديمة: سجلها ينضاف لهذا الحساب مرة وحدة
  const old = store.get(USED, []);
  if (old.length && !store.get('rasImported', false)) { try { ME = Object.assign(await api('import', { h: old.map(hash) }), { swaps: ME.swaps }); store.set('rasImported', true); } catch (e) { if (['login', 'kicked'].includes(e.code)) return out(e); } }
  load(); render(true);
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
const fresh = () => ({ phase: 'setup', count: 2, gid: null, names: ['الفريق الأول', 'الفريق الثاني', 'الفريق الثالث', 'الفريق الرابع'], cats: [], teams: [], turn: 0, done: {}, open: null });
let S = fresh();
// الجولة محفوظة بالحساب: إذا هذا الجهاز ما عنده آخر نسخة منها، تكمل من آخر سؤال انفتح
function load(local = true) {
  S = Object.assign(fresh(), local ? store.get(GAME, {}) : {});
  const g = ME.game, has = c => !!catOf(c);
  if (S.phase === 'log' || S.phase === 'rounds') S.phase = 'setup';
  S.cats = S.cats.filter(has).slice(0, NC);
  if (S.phase === 'ended' && !g?.paid) return;
  if (g && (g.paid || S.gid === g.id)) {
    if (S.gid === g.id && S.phase !== 'setup' && g.done.every(k => S.done[k])) return;
    S = Object.assign(fresh(), { names: S.names, phase: 'playing', gid: g.id, cats: g.cats, teams: g.teams, turn: g.turn, count: g.teams.length, done: Object.fromEntries(g.done.map(k => [k, true])) });
    if (g.last) S.open = newOpen(g.last.cat, g.last.level, g.cats.indexOf(g.last.cat) + '-' + g.last.level, g.last.x);
  } else if (S.phase !== 'setup') S = Object.assign(fresh(), { names: S.names });
}
const save = () => { if (ME) store.set(GAME, S); };
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nameOf = (t, i) => t.name.trim() || 'الفريق ' + (i + 1);

const ART = `<svg class="art" viewBox="0 0 560 300" role="img" aria-label="رأسان متقابلان وجهاً لوجه">
<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2fd0c9"/><stop offset="1" stop-color="#0f9492"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f0526a"/><stop offset="1" stop-color="#c02341"/></linearGradient></defs>
<g fill="#053a40" transform="translate(0 10)"><path transform="translate(274 36) scale(1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/><path transform="translate(286 36) scale(-1.18 1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/></g>
<path fill="url(#g1)" transform="translate(274 34) scale(1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/><path fill="url(#g2)" transform="translate(286 34) scale(-1.18 1.18)" d="M44 58C54 14 100-8 146 4C198 18 220 62 210 112C204 142 188 158 192 214H92C94 194 92 184 80 182C64 180 48 184 42 172C39 165 45 159 40 153C35 149 31 146 37 139C30 135 31 129 34 124C34 118 19 116 14 109C12 102 30 90 35 79C37 72 41 68 44 58Z"/>
<g fill="#fff" font-family="Lalezar,Tahoma" font-size="150" text-anchor="middle"><text x="426" y="178">؟</text><text x="134" y="178">!</text></g></svg>`;
const CO = 'برمجة وتطوير عبدالله العاصي <a href="tel:05362527205" dir="ltr">05362527205</a>';

/* ===== الشاشات ===== */
function loginView() {
  const p = INFO.packages.filter(x => x.price);
  return `<header class="hero"><div><h1>راس براس</h1><p>لعبة أسئلة عربية، فريق ضد فريق. 127 فئة وأكثر من 5000 سؤال.</p></div>${ART}</header>
<section class="setup"><div class="wrap in"><form id="login"><h2>تسجيل الدخول</h2>${note ? `<p class="note" role="alert">${esc(note)}</p>` : ''}
<label>اسم المستخدم<input id="user" name="user" autocomplete="username" autocapitalize="none" maxlength="30" required></label><label>كلمة السر<input id="pass" name="pass" type="password" autocomplete="current-password" autocapitalize="none" dir="ltr" maxlength="60" required></label><button type="button" id="eye">أظهر كلمة السر</button><button id="go" class="red">دخول</button><small>الحساب يشتغل على جهاز واحد. إذا دخلت من جهاز ثاني، يطلع من الأول.</small></form>
<div class="buy"><h2>ما عندك حساب؟</h2><p>راسلنا واختار باقتك، ونفتحلك حساب باسمك. كل جولة 8 فئات و40 سؤال.</p>${INFO.packages.length ? `<ul>${INFO.packages.map(x => `<li><b>${x.n}</b> ${jword(x.n)}${x.price ? `<span>${esc(x.price)}</span>` : ''}</li>`).join('')}</ul>` : ''}${INFO.contact ? `<a class="btn" target="_blank" rel="noopener" href="${wa('مرحبا، أريد حساب بلعبة راس براس')}">راسلنا واتساب</a>` : ''}</div></div><p class="co">${CO}</p></section>`;
}
const renewBox = () => `<div class="renew"><h2>خلصت جولات اشتراكك</h2><p>جدد الاشتراك وتجيك جولات بأسئلة جديدة ما طلعتلك قبل.</p><a class="btn" target="_blank" rel="noopener" href="${wa(`مرحبا، أريد أجدد اشتراكي بلعبة راس براس. اسم المستخدم: ${ME.user}`)}">جدد عن طريق واتساب</a></div>`;
const jword = n => n > 2 && n < 11 ? 'جولات' : 'جولة';
const rounds = n => n === 1 ? 'جولة وحدة' : n === 2 ? 'جولتين' : n + ' ' + jword(n);
// سجل الجولات: الي ما خلصت تنفتح من نفس المكان
const dateOf = t => new Date(t * 1000).toLocaleDateString('ar-IQ-u-nu-latn', { month: 'numeric', day: 'numeric', year: 'numeric' });
const roundRow = g => `<li><div><b>${g.teams.map(t => `${esc(t.name)} ${t.score}`).join('، ')}</b><small>${g.cats.join('، ')}</small><small>${dateOf(g.at)}، ${g.end ? 'خلصت' : `انفتح ${g.done} من 40 سؤال`}</small></div><p>${g.end ? '' : `<button class="red" id="g${g.id}" data-a="resume" data-v="${g.id}">كمّل الجولة</button>`}<button id="x${g.id}" data-a="drop" data-v="${g.id}">امسح</button></p></li>`;
const openRounds = () => ME.games.filter(g => !g.end).reverse();
function roundsView() {
  const o = openRounds(), e = ME.games.filter(g => g.end).reverse();
  return `<header class="top"><h1>سجل الجولات</h1><button id="back" data-a="back">رجوع</button></header><section class="log rounds"><h2>جولات ما خلصت</h2>${o.length ? `<ul>${o.map(roundRow).join('')}</ul>` : '<p>ماكو جولة مفتوحة.</p>'}<h2>جولات خلصت</h2>${e.length ? `<ul>${e.map(roundRow).join('')}</ul>` : '<p>بعد ما خلصت أي جولة.</p>'}</section><footer>${CO}</footer>`;
}
function setupView() {
  const ready = S.cats.length === NC;
  return `<header class="hero"><div><h1>راس براس</h1><p>أهلاً ${esc(ME.name)}. كل سؤال يطلع مرة وحدة وما يرجع.</p><div class="acc"><span><b>${ME.left}</b> ${jword(ME.left)} باقية من ${ME.quota}</span><button id="torounds" data-a="rounds">${openRounds().length ? `الجولات المحفوظة (${openRounds().length})` : 'سجل الجولات'}</button><button id="logout" data-a="logout">خروج</button></div></div>${ART}</header>
<section class="setup"><div class="wrap">${ME.left ? '' : renewBox()}<h2>الفرق</h2><div class="teams"><div class="seg" role="group" aria-label="عدد الفرق">${[2, 3, 4].map(n => `<button id="n${n}" data-a="count" data-v="${n}" aria-pressed="${S.count === n}">${n}</button>`).join('')}</div>
${S.names.slice(0, S.count).map((n, i) => `<label>اسم الفريق ${i + 1}<input id="name${i}" data-name="${i}" maxlength="24" value="${esc(n)}"></label>`).join('')}</div>
<div class="row"><h2>اختاروا ${fat(NC)}</h2><div><button id="rnd" data-a="random">اختيار عشوائي</button> <button id="clr" data-a="clear" ${S.cats.length ? '' : 'disabled'}>مسح</button></div></div>
${GROUPS.map(([g, rs]) => `<h3>${g}</h3><div class="cats">${rs.map(n => [ME.cats.find(c => c.cat === n), ME.cats.findIndex(c => c.cat === n)]).map(([c, i]) => {
    const on = S.cats.includes(c.cat), left = unused(c.cat);
    return `<button class="cat" id="c${i}" data-a="cat" data-v="${i}" aria-pressed="${on}" ${left < 5 || (ready && !on) ? 'disabled' : ''}>${c.cat}<small>${left < 5 ? 'خلصت أسئلتها' : 'باقي ' + left + ' سؤال'}</small></button>`;
  }).join('')}</div>`).join('')}
<div class="hist"><p class="left">طلعلك ${ME.seen} سؤال، وما راح يرجعون.</p><button id="tolog" data-a="log">الأسئلة الي طلعت</button></div><p class="co">${CO}</p></div></section>
<div class="go"><div><span>${S.cats.length} من ${fat(NC)}</span><button id="start" class="red" data-a="start" ${ready && ME.left ? '' : 'disabled'}>ابدأ الجولة</button></div></div>`;
}
// الأسئلة الي طلعت مع أجوبتها، مرتبة حسب الفئة
function logView() {
  const seen = LOG || [], by = new Map();
  for (const s of seen) by.set(s.cat, [...(by.get(s.cat) || []), s]);
  return `<header class="top"><h1>الأسئلة الي طلعت</h1><button id="back" data-a="back">رجوع</button></header>
<section class="log"><p>${seen.length ? `${seen.length} سؤال من ${fat(by.size)}. اضغطوا على الفئة حتى تشوفون أسئلتها وأجوبتها.` : 'بعد ما طلع أي سؤال بهذا الحساب.'}</p>
${[...by].map(([c, l]) => `<details><summary>${c}<small>${l.length} من 40</small></summary><ol>${l.map(({ level, ...x }) => `<li><b>${level}</b>${x.img || x.t === 'img' || x.t === 'zoom' ? `<img loading="lazy" src="${x.img || picSrc(x.src)}" alt="">` : ''}<span>${x.q}</span><strong>${x.a}</strong></li>`).join('')}</ol></details>`).join('')}</section><footer>${CO}</footer>`;
}
function boardView() {
  return `<header class="top"><h1>راس براس</h1><span class="rem">باقي ${rounds(ME.left)} بعد هاي</span><button id="quit" data-a="quit">حفظ وخروج</button></header>
<section class="score">${S.teams.map((t, i) => `<div class="team ${i === S.turn ? 'on' : ''}"><small>${i === S.turn ? 'الدور عليهم' : ''}</small><input id="t${i}" data-team="${i}" maxlength="24" aria-label="اسم الفريق ${i + 1}" value="${esc(t.name)}"><div><button id="m${i}" data-a="adj" data-v="${i},-100" aria-label="نقّص 100 من ${esc(nameOf(t, i))}">−</button><span class="big">${t.score}</span><button id="p${i}" data-a="adj" data-v="${i},100" aria-label="زوّد 100 إلى ${esc(nameOf(t, i))}">+</button></div></div>`).join('')}</section>
<section class="board" style="--n:${S.cats.length}">${S.cats.map((c, ci) => `<div class="col"><h2>${c}</h2>${LEVELS.map(l => { const k = ci + '-' + l, d = S.done[k]; return `<button class="cell" id="k${k}" data-a="open" data-v="${k}" ${d ? 'disabled' : ''} aria-label="${c} ${l} نقطة${d ? '، انتهى' : ''}">${d ? '' : l}</button>`; }).join('')}</div>`).join('')}</section><footer>${CO}</footer>`;
}
// التبديل مسموح فقط إذا بقي عدد كافٍ لبقية خانات الفئة
// تبديل السؤال: مرة وحدة لكل فريق بكل اللعبة
const canSwap = () => !S.teams[S.turn].life.swap && ME.swaps > 0 && unused(S.open.cat) > 0;
const picSrc = s => window.PICS?.[s] ? 'data:image/svg+xml,' + encodeURIComponent(PICS[s]).replace(/'/g, '%27') : s;
// صورة أو صوت أو تمثيل أو رسم، حسب نوع السؤال
function mediaView(o) {
  if (o.t === 'grid') return gridView(o);
  if (o.l && o.t !== 'taboo' && !o.show) return `<div class="tiles ${o.t}">${o.l.map(x => `<span>${x}</span>`).join('')}</div>`;
  if (o.img) return `<img class="eye" src="${o.img}" alt="صورة عين شخص مشهور">`;
  if (o.t === 'snd') return `<button id="play" class="play" data-a="play">${sound && !sound.paused ? 'وقّف الصوت' : 'اسمع الصوت'}</button>`;
  if (['act', 'draw', 'taboo'].includes(o.t)) {
    if (o.show) return o.t === 'draw' ? '<canvas id="pad" width="900" height="500" aria-label="لوحة الرسم"></canvas>' : '';
    return `<div class="secret"><button id="peek" data-a="peek" aria-pressed="${!!o.peek}">${o.peek ? 'أخفي الكلمة' : 'شوف الكلمة'}</button>${o.peek ? `<b>${o.a}</b>${o.l ? `<div class="ban"><small>ممنوع تقول:</small>${o.l.map(x => `<span>${x}</span>`).join('')}</div>` : ''}` : `<small>${{ draw: 'الرسّام', taboo: 'الي يوصف' }[o.t] || 'الممثل'} وحده يشوفها، والباقي يديرون وجههم</small>`}</div>${o.t === 'draw' ? '<canvas id="pad" width="900" height="500" aria-label="لوحة الرسم"></canvas><button id="wipe" data-a="wipe">امسح الرسم</button>' : ''}`;
  }
  if (o.src) return `<div class="pic ${o.t}${o.show ? ' clear' : ''}"><img src="${o.t === 'zoom' && o.show ? o.src.replace('.jpg', 'f.jpg') : picSrc(o.src)}" alt="صورة السؤال"></div>`;
  return '';
}
// شبكة الحروف: العمود 0 على اليمين. الاسم ينتعلم عليه من ينكشف الجواب أو من يسحبون عليه
const bar = (n, [r, c], [y, x], k) => `<line class="${k}" x1="${n - c - .5}" y1="${r + .5}" x2="${n - x - .499}" y2="${y + .5}"/>`;
// أول حرف يبين دايماً، ومع «ال» يبين الحرف الي بعدها هم. زر المساعدة يعلّم مكانه بالشبكة
const startOf = a => a.replace(/ /g, '').match(/^(ال)?./)[0];
function gridView(o) {
  const n = o.g.length, [r, c, a, b] = o.at, L = o.a.replace(/ /g, '').length - 1;
  return `<svg id="grid" class="grid${o.show ? ' done' : ''}${n > 9 ? ' big' : ''}" viewBox="0 0 ${n} ${n}" role="img" aria-label="شبكة حروف">${o.show ? bar(n, [r, c], [r + a * L, c + b * L], 'hit') : o.hint ? bar(n, [r, c], [r, c], 'hit') : ''}<g id="mark"></g>${o.g.map((s, r) => [...s].map((x, c) => `<text x="${n - c - .5}" y="${r + .5}">${x}</text>`).join('')).join('')}</svg>${o.show ? '' : '<small class="tip">اسحبوا على الاسم من أول حرف إلى آخر حرف</small>'}`;
}
function paintGrid() {
  const s = document.getElementById('grid'), o = S.open; if (!s || o.show) return;
  const n = o.g.length, m = document.getElementById('mark'), [r, c, a, b] = o.at, L = o.a.replace(/ /g, '').length - 1; let from = null, to = null;
  const at = e => { const q = s.getBoundingClientRect(), f = v => Math.max(0, Math.min(n - 1, Math.floor(v * n))); return [f((e.clientY - q.top) / q.height), f((q.right - e.clientX) / q.width)]; };
  // الخط يثبت على أقرب اتجاه من الثمانية، حتى ما يحتاج سحب دقيق
  const snapTo = ([y, x]) => { let d = y - from[0], e = x - from[1]; const l = Math.max(Math.abs(d), Math.abs(e)); if (Math.abs(d) * 2 < l) d = 0; if (Math.abs(e) * 2 < l) e = 0; let k = l; d = Math.sign(d); e = Math.sign(e); while (k && !(o.g[from[0] + d * k]?.[from[1] + e * k])) k--; return [from[0] + d * k, from[1] + e * k]; };
  const eq = (p, y, x) => p[0] === y && p[1] === x;
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); from = to = at(e); m.innerHTML = bar(n, from, to, 'try'); };
  s.onpointermove = e => { if (from) { to = snapTo(at(e)); m.innerHTML = bar(n, from, to, 'try'); } };
  s.onpointercancel = () => { from = null; m.innerHTML = ''; };
  s.onpointerup = () => {
    if (!from) return; const p = from; from = null; m.innerHTML = '';
    if ((eq(p, r, c) && eq(to, r + a * L, c + b * L)) || (eq(to, r, c) && eq(p, r + a * L, c + b * L))) { o.show = true; o.call = 0; beep(700, .5, 1400); render(); }
  };
}
function questionView() {
  const o = S.open, t = S.teams[S.turn], grid = o.t === 'grid', h = grid ? { label: 'يبدأ بـ', ch: startOf(o.a) } : firstLetter(o.t === 'five' ? o.options[0] : o.a, o.t === 'five' ? [] : o.options), life = (k, txt) => `<button id="L${k}" data-a="life" data-v="${k}" ${t.life[k] || o.show ? 'disabled' : ''}>${txt}</button>`;
  return `<section class="q"><header class="qh"><div><h2>${o.cat}، ${o.level} نقطة</h2><p>الدور على ${esc(nameOf(t, S.turn))}</p></div><button id="time" data-a="pause" aria-label="المؤقت، اضغط للإيقاف أو التشغيل"></button></header>
<div class="card">${mediaView(o)}${o.show ? `<p class="sm">${o.q}</p><p class="ans${o.a.length > 30 ? ' long' : ''}">${o.a}</p>${o.more ? `<p class="sm">${o.more}</p>` : ''}${o.alt?.length ? `<div class="alt"><b>تنقبل أيضاً</b><div>${o.alt.map(x => `<span>${x}</span>`).join('')}</div></div>` : ''}${o.credit ? `<p class="credit">${o.t === 'snd' ? 'الصوت' : 'الصورة'}: ${esc(o.credit)}${o.img ? '، مقصوصة من ويكيميديا كومنز' : ''}</p>` : ''}` : `<p class="txt">${o.q}</p>${o.t === 'five' && o.paused && o.time === 10 ? '<button id="go10" class="red" data-a="pause">ابدأ العشر ثواني</button>' : ''}${o.hint || grid ? `<div class="hint">${h.label}<b>${h.ch}</b></div>` : ''}${o.opts ? `<div class="opts">${o.opts.map(x => `<span>${x}</span>`).join('')}</div>` : ''}`}
${o.call > 0 && !o.show ? `<div class="call"><h2>اتصال بصديق</h2><span class="big" id="callT">${o.call}</span><button id="endcall" data-a="endcall">إنهاء المكالمة</button></div>` : ''}</div>
<div><div class="tools">${life('call', 'اتصال بصديق')}${life('opts', { five: 'مثالين', first: o.l?.length === 4 ? 'احذف اثنين' : 'احذف واحد' }[o.t] || 'خيارات')}${life('hint', grid ? 'مكان أول حرف' : 'أول حرف')}<button id="swap" data-a="swap" ${o.show || !canSwap() ? 'disabled' : ''}>بدّل السؤال</button><button id="show" data-a="show">${o.show ? 'رجوع للسؤال' : 'كشف الجواب'}</button></div>
<div class="who"><h3>منو جاوب صح؟</h3><div>${S.teams.map((x, i) => `<button id="w${i}" data-a="win" data-v="${i}" aria-pressed="${o.win === i}">${esc(nameOf(x, i))}</button>`).join('')}<button id="w-1" data-a="win" data-v="-1" aria-pressed="${o.win === -1}">محد جاوب</button><button id="next" class="red" data-a="next" ${o.win === null ? 'disabled' : ''}>التالي</button></div></div></div></section>`;
}
function endView() {
  const r = S.teams.map((t, i) => ({ n: nameOf(t, i), s: t.score })).sort((a, b) => b.s - a.s), top = r.filter(x => x.s === r[0].s);
  return `<section class="end"><p class="sm">${top.length > 1 ? 'تعادل بين' : 'الفريق الفائز'}</p><h1>${top.map(x => esc(x.n)).join(' و')}</h1><ol>${r.map(x => `<li class="${x.s === r[0].s ? 'win' : ''}"><span>${esc(x.n)}</span><span>${x.s} نقطة</span></li>`).join('')}</ol>${ME.left ? '<button id="again" class="red" data-a="again">جولة جديدة بأسئلة جديدة</button>' : renewBox() + '<button id="again" data-a="again">رجوع للبداية</button>'}</section><footer>${CO}</footer>`;
}
function render(top) {
  const f = document.activeElement?.id;
  app.innerHTML = !ME ? loginView() : S.phase === 'setup' ? setupView() : S.phase === 'log' ? logView() : S.phase === 'rounds' ? roundsView() : S.phase === 'ended' ? endView() : S.open ? questionView() : boardView();
  if (ME && S.open) { paintTime(); paintPad(); paintGrid(); }
  if (top) scrollTo(0, 0);
  if (f) document.getElementById(f)?.focus({ preventScroll: true });
  save();
}

/* ===== المؤقت والصوت ===== */
function paintTime() {
  const el = document.getElementById('time'), o = S.open;
  if (!el) return;
  el.textContent = o.paused ? 'Ⅱ' : o.time;
  el.style.setProperty('--p', o.time / (o.t === 'five' ? 10 : 60) * 100 + '%');
  el.classList.toggle('end', o.time <= (o.t === 'five' ? 3 : 10));
}
setInterval(() => {
  const o = ME && S.open;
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
const newOpen = (cat, level, key, x) => (hush(), lines = [], { cat, level, key, q: x.q, a: x.a, options: x.options, alt: x.alt || [], img: x.img, k: x.k, t: x.t, src: x.src, g: x.g, at: x.at, l: x.l, more: x.more, peek: false, credit: x.credit, time: x.t === 'five' ? 10 : 60, show: false, win: null, opts: null, hint: false, call: 0, paused: x.t === 'five' });
// رقم الطلب ينحفظ لحد ما يوصل الجواب: إذا انقطع النت وأعدتوا، يجي نفس السؤال وما ينقص الرصيد مرتين
let pending = null;
async function draw(cat, level, swap = false) {
  const key = `${cat}|${level}|${swap}`;
  if (pending?.key !== key) pending = { key, rid: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('') };
  try {
    const d = await api('draw', { cat, level, swap, rid: pending.rid, gid: S.gid, turn: S.turn, teams: S.teams });
    pending = null; ME.left = d.left; ME.swaps = d.swaps; Object.assign(catOf(cat), { n: d.n, r: d.r }); ME.seen++; return d.x;
  } catch (e) { if (e.code !== 'net' && e.code !== 'server' && e.code !== 'busy') pending = null; if (e.code === 'empty') { catOf(cat).n = [0, 0, 0, 0, 0]; return null; } throw e; }
}
const snap = () => ({ gid: S.gid, n: Object.keys(S.done).length, turn: S.turn, teams: S.teams });
const leave = () => { hush(); S = Object.assign(fresh(), { names: S.names, count: S.count }); };
const A = {
  async log() { LOG = await api('log'); S.phase = 'log'; return true; },
  logout() { ask('تطلعون من الحساب على هذا الجهاز؟ اللعبة المفتوحة تبقى محفوظة.', async () => { try { await api('logout', {}); } catch (e) { return tell(e.message); } hush(); ME = null; note = ''; render(true); }); },
  back() { S.phase = 'setup'; return true; },
  count(v) { S.count = +v; },
  cat(v) { const c = ME.cats[v].cat; S.cats = S.cats.includes(c) ? S.cats.filter(x => x !== c) : S.cats.length < NC ? [...S.cats, c] : S.cats; },
  random() { S.cats = shuffle(ME.cats.map(c => c.cat).filter(c => unused(c) >= 5)).slice(0, NC); },
  clear() { S.cats = []; },
  async start() {
    S.cats = S.cats.filter(c => unused(c) >= 5);
    if (S.cats.length !== NC) return;
    ME = await api('start', { cats: S.cats, names: S.names.slice(0, S.count).map((n, i) => n.trim() || 'الفريق ' + (i + 1)) });
    S.gid = ME.game.id; ME.swaps = ME.game.swaps;
    S.teams = S.names.slice(0, S.count).map(name => ({ name, score: 0, life: {} }));
    S.turn = 0; S.done = {}; S.open = null; S.phase = 'playing'; return true;
  },
  async quit() { ME = await api('save', { ...snap(), exit: true }); leave(); return true; },
  rounds() { S.phase = 'rounds'; return true; },
  async resume(id) { ME = await api('resume', { gid: id }); ME.swaps = ME.game.swaps; load(false); return true; },
  drop(id) {
    const g = ME.games.find(g => g.id === id); if (!g) return;
    ask(g.end ? 'تمسحون هذي الجولة من السجل؟' : 'تمسحون هذي الجولة؟ ما تكدرون تكملونها بعد، ورصيدها ما يرجع.', async () => { if (busy) return; busy = true; try { ME = await api('drop', { gid: id }); render(); } catch (e) { fail(e); } finally { busy = false; } });
  },
  adj(v) { const [i, d] = v.split(',').map(Number); S.teams[i].score += d; },
  async open(v) {
    const [ci, l] = v.split('-').map(Number), x = await draw(S.cats[ci], l);
    S.done[v] = true;
    if (x) { S.open = newOpen(S.cats[ci], l, v, x); beep(600, .5, 1200); }
    return true;
  },
  async swap() {
    if (!canSwap()) return;
    const o = S.open, x = await draw(o.cat, o.level, true);
    S.teams[S.turn].life.swap = true;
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
    const over = Object.keys(S.done).length >= S.cats.length * LEVELS.length;
    if (over) { S.phase = 'ended'; beep(500, .8, 1400); } else S.turn = (S.turn + 1) % S.teams.length;
    // النقاط تنحفظ بالحساب بعد كل سؤال، بدون ما تنتظر الشاشة
    api('save', { ...snap(), over }).then(d => { if (ME && over) ME = d; }).catch(() => {});
    return true;
  },
  async again() { ME = await api('save', { ...snap(), over: true, exit: true }); leave(); return true; }
};
app.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled || busy) return;
  busy = true; const w = setTimeout(() => document.body.classList.add('wait'), 250);
  try { const top = await A[b.dataset.a](b.dataset.v) === true; if (ME) render(top); }
  catch (x) { fail(x); }
  finally { busy = false; clearTimeout(w); document.body.classList.remove('wait'); }
});
app.addEventListener('click', e => { if (e.target.id !== 'eye') return; const i = document.getElementById('pass'), t = i.type === 'password'; i.type = t ? 'text' : 'password'; e.target.textContent = t ? 'أخفي كلمة السر' : 'أظهر كلمة السر'; });
app.addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; busy = true;
  const u = document.getElementById('user'), p = document.getElementById('pass'), g = document.getElementById('go'), user = u.value; g.disabled = true; g.textContent = 'لحظة...';
  try { await enter(await api('login', { user, pass: p.value })); }
  catch (x) { note = x.message; render(); document.getElementById('user').value = user; document.getElementById('pass').focus(); }
  finally { busy = false; }
});
app.addEventListener('input', e => {
  if (!ME) return;
  const d = e.target.dataset;
  if (d.name) S.names[d.name] = e.target.value;
  if (d.team) S.teams[d.team].name = e.target.value;
  save();
});
// إذا الحساب انفتح من جهاز ثاني، هذا الجهاز يطلع خلال دقيقة
async function ping() { if (!ME || busy || document.hidden) return; try { const d = await api('ping'); if (ME && !busy && d.quota !== ME.quota) { ME.quota = d.quota; ME.left = d.left; if (S.phase !== 'playing') render(); } } catch (e) { if (['login', 'kicked', 'closed'].includes(e.code)) out(e); } }
setInterval(ping, 60000); document.addEventListener('visibilitychange', ping);
(async () => {
  const info = api('info').then(d => { INFO = d; }).catch(() => {});
  try { const me = await api('me'); await info; if (!me.open) throw Object.assign(new ApiError('اشتراكك مقفول. راسلنا حتى نفتحه.'), { code: 'closed' }); await enter(me); }
  catch (e) { await info; note = e.code === 'login' ? '' : e.message; render(); }
})();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && self === top) navigator.serviceWorker.register('sw.js').catch(() => {});
