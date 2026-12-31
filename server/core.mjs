// كل منطق الحسابات والأسئلة. الأسئلة ما تطلع من هنا إلا وحدة وحدة، لحساب مفتوح وعنده رصيد.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { promisify } from 'node:util';
import DB from './db.mjs';

const scrypt = promisify(scryptCb);
const LEVELS = [100, 200, 300, 400, 500];
const DAY = 86400;
const API = '4'; // زيده من تتغير الطلبات بين الصفحة والسيرفر، فالصفحات القديمة المفتوحة تتحدث لحالها
const NC = 8, CELLS = NC * LEVELS.length; // الجولة: 8 فئات، و40 سؤال
const SETTINGS = { v: 2, contact: '905362527205', packages: [{ n: 10, price: '' }, { n: 15, price: '' }, { n: 20, price: '' }] };

/* ===== رموز الأسئلة ===== */
const hash6 = k => { let a = 2166136261, b = 5381; for (const ch of k) { a = Math.imul(a ^ ch.codePointAt(0), 16777619); b = Math.imul(b, 33) + ch.codePointAt(0) | 0; } return ((a ^ b * 7) >>> 2).toString(36).padStart(6, '0'); };
const BANK = new Map(DB.map(c => [c.cat, Object.fromEntries(LEVELS.map(l => [l, c.q[l].map(x => ({ x, h: hash6(x.k || x.img || x.q), was: x.was ? hash6(x.was) : null }))]))]));
const LIST = [...BANK].flatMap(([cat, q]) => LEVELS.flatMap(level => q[level].map(e => ({ ...e, cat, level }))));
const BY = new Map(LIST.map(e => [e.h, e])), WAS = new Map(LIST.filter(e => e.was).map(e => [e.was, e.h]));
const AT = new Map(); for (const e of LIST) { const k = [e.cat, e.x.a, e.x.img || e.x.src || ''].join('|'); AT.set(k, [...(AT.get(k) || []), e]); }
const seenSet = u => new Set(u.seen.match(/.{6}/g) || []);
const strip = ({ was, ...x }) => x;

/* ===== أدوات ===== */
class Fail extends Error { constructor(status, code, msg) { super(msg); this.status = status; this.code = code; } }
const sha = s => createHash('sha256').update(s).digest('hex');
const same = (a, b) => { const x = Buffer.from(sha(a)), y = Buffer.from(sha(b)); return timingSafeEqual(x, y); };
const digits = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
const clean = (s, n) => digits(s).normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const userId = s => Buffer.from(clean(s, 30).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')).toString('hex');
const passOf = s => digits(s).normalize('NFKC').trim();
const hashPass = async (pass, salt) => (await scrypt(passOf(pass), salt, 32)).toString('hex');
const setPass = async (u, pass) => {
  if (passOf(pass).length < 6 || passOf(pass).length > 60) throw new Fail(400, 'bad', 'كلمة السر لازم تكون 6 أحرف أو أرقام على الأقل.');
  u.salt = randomBytes(16).toString('hex'); u.hash = await hashPass(pass, u.salt); u.sess = null;
};
const int = (v, min, max, name) => { const n = Number(digits(v)); if (!Number.isInteger(n) || n < min || n > max) throw new Fail(400, 'bad', `${name}: اكتب رقم بين ${min} و${max}.`); return n; };
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';').map(c => c.trim().split('=')).filter(c => c.length === 2));
const cookie = (req, name, val, age) => `${name}=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-rb': API, ...headers } });

/* ===== التخزين: كل تعديل مشروط بأن الملف ما تغير من قرأناه، فما يضيع رصيد ولا يتكرر سؤال ===== */
async function edit(store, key, fn, missing) {
  for (let i = 0; i < 12; i++) {
    const cur = await store.getWithMetadata(key, { type: 'json' });
    if (!cur && missing === undefined) throw new Fail(404, 'missing', 'هذا الحساب مو موجود.');
    const val = cur ? cur.data : structuredClone(missing), out = await fn(val);
    if (out === false) return val;
    const r = await store.setJSON(key, val, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (r.modified) return val;
    await new Promise(r => setTimeout(r, 15 + randomInt(60)));
  }
  throw new Fail(503, 'busy', 'السيرفر مشغول، جرب مرة ثانية.');
}

// تحويل الحسابات القديمة. النسخة 1 رصيدها بالأسئلة: كل 40 سؤال باقي يصير جولة. النسخة 2 بيها جولة وحدة مفتوحة بدون سجل
function norm(u) {
  if (!u || u.v === 3) return u;
  if (u.v !== 2) {
    u.quota = Math.ceil(Math.max(0, u.quota - u.used) / CELLS); u.used = 0; u.game = null; u.lastDraw = null;
    u.pays = u.pays.map(({ n, ...p }) => ({ ...p, q: n }));
  }
  const g = u.game, l = u.lastDraw;
  u.games = g ? [{ ...g, at: u.last, end: false, last: l?.gid === g.id ? { h: l.h, cat: l.cat, level: l.level } : null }] : [];
  u.cur = g ? g.id : null; delete u.game; u.v = 3; return u;
}
const getUser = async (store, id) => norm(await store.get('u/' + id, { type: 'json' }));
const editUser = (store, id, fn) => edit(store, 'u/' + id, u => fn(norm(u)));

/* ===== حماية من تخمين كلمات السر ===== */
const now = () => Math.floor(Date.now() / 1000);
async function guard(store, key, max, window) {
  const f = await store.get('f/' + key, { type: 'json' });
  if (f && f.until > now() && f.n >= max) throw new Fail(429, 'wait', `محاولات غلط هواي. انتظر ${Math.ceil((f.until - now()) / 60)} دقيقة وجرب.`);
  return () => edit(store, 'f/' + key, v => { if (v.until <= now()) { v.n = 0; v.until = now() + window; } v.n++; }, { n: 0, until: 0 });
}

/* ===== العميل ===== */
async function session(store, req) {
  const [id, token] = (cookies(req).rb || '').split('.');
  if (!/^[0-9a-f]{2,240}$/.test(id || '') || !token) throw new Fail(401, 'login', 'سجّل دخولك أول.');
  const u = await getUser(store, id);
  check(u, token);
  return { id, token, u };
}
function check(u, token) {
  if (!u) throw new Fail(401, 'login', 'سجّل دخولك أول.');
  if (!u.sess || u.sess !== sha(token)) throw new Fail(401, 'kicked', u.sess ? 'انفتح حسابك من جهاز ثاني، فطلع من هذا الجهاز.' : 'سجّل دخولك من جديد.');
}
const freeOf = c => c.n.reduce((a, b) => a + b, 0) - c.r;
const mustOpen = u => { if (!u.open) throw new Fail(403, 'closed', 'اشتراكك مقفول. راسلنا حتى نفتحه.'); };
const left = u => Math.max(0, u.quota - u.used);
const byId = (u, id) => u.games.find(g => g.id === id && !g.end);
// الجولة المفتوحة مع آخر سؤال إذا بعده ما انحسم، حتى تكمل من نفس المكان على أي جهاز
function gameOf(u) {
  const g = byId(u, u.cur); if (!g) return null;
  const e = g.last && BY.get(g.last.h);
  return { ...g, last: e ? { cat: g.last.cat, level: g.last.level, x: strip(e.x) } : null };
}
// أسئلة محجوزة للجولات الي ما خلصت: كم خانة باقية بكل فئة
function reserved(u) {
  const m = new Map();
  for (const g of u.games) if (g.paid && !g.end) g.cats.forEach((c, i) => m.set(c, (m.get(c) || 0) + LEVELS.length - g.done.filter(k => k.startsWith(i + '-')).length));
  return m;
}
const turnOf = (b, g) => Math.max(0, Math.min(g.teams.length - 1, Math.trunc(+b.turn) || 0));
function teamsOf(b, old) {
  const t = Array.isArray(b.teams) ? b.teams.slice(0, 4) : []; if (t.length !== old.length) return old;
  return t.map(x => ({ name: clean(x?.name, 24), score: Math.max(-99999, Math.min(99999, Math.trunc(+x?.score) || 0)), life: Object.fromEntries(['call', 'opts', 'hint', 'swap'].filter(k => x?.life?.[k] === true).map(k => [k, true])) }));
}
function me(u) {
  const s = seenSet(u), r = reserved(u);
  return {
    name: u.name, user: u.user, open: u.open, quota: u.quota, left: left(u), seen: s.size, total: LIST.length, game: gameOf(u),
    games: u.games.filter(g => g.paid).map(g => ({ id: g.id, at: g.at, end: g.end, cats: g.cats, done: g.done.length, teams: g.teams.map(t => ({ name: t.name, score: t.score })) })),
    cats: [...BANK].map(([cat, q]) => ({ cat, r: r.get(cat) || 0, n: LEVELS.map(l => q[l].filter(e => !s.has(e.h)).length) }))
  };
}
function pick(u, cat, level) {
  const q = BANK.get(cat), s = seenSet(u);
  // نفس المستوى أولاً، وإذا خلص فأقرب مستوى له من نفس الفئة
  for (const l of [...LEVELS].sort((a, b) => Math.abs(a - level) - Math.abs(b - level))) { const p = q[l].filter(e => !s.has(e.h)); if (p.length) return p[randomInt(p.length)]; }
  throw new Fail(410, 'empty', 'خلصت أسئلة هذي الفئة.');
}

const client = {
  async info({ store }) { const s = await settings(store); return { contact: s.contact, packages: s.packages }; },
  async login({ store, body, req, ip }) {
    const id = userId(body.user || ''), miss = new Fail(401, 'wrong', 'اسم المستخدم أو كلمة السر غلط.');
    if (!id) throw miss;
    const bad = [await guard(store, 'ip-' + sha(ip).slice(0, 24), 12, 900), await guard(store, 'u-' + sha(id).slice(0, 24), 40, 3600)];
    const u = await getUser(store, id);
    const h = await hashPass(body.pass || '', u?.salt || 'x');
    if (!u || !same(h, u.hash)) { await Promise.all(bad.map(f => f())); throw miss; }
    mustOpen(u);
    // جهاز واحد: كل دخول جديد يلغي الجهاز القديم
    const token = randomBytes(32).toString('base64url');
    const v = await editUser(store, id, v => { if (v.hash !== u.hash) throw miss; mustOpen(v); v.sess = sha(token); v.last = now(); v.ip = ip; v.device = device(req); });
    return [me(v), { 'set-cookie': cookie(req, 'rb', id + '.' + token, 180 * DAY) }];
  },
  async logout({ store, req }) {
    try { const s = await session(store, req); await editUser(store, s.id, v => { check(v, s.token); v.sess = null; }); } catch (e) { if (!(e instanceof Fail)) throw e; }
    return [{ ok: true }, { 'set-cookie': cookie(req, 'rb', '', 0) }];
  },
  async me({ store, req }) { return me((await session(store, req)).u); },
  async ping({ store, req }) { const { u } = await session(store, req); mustOpen(u); return { left: left(u), quota: u.quota }; },
  async start({ store, req, body }) {
    const s = await session(store, req), cats = [...new Set(Array.isArray(body.cats) ? body.cats.map(String) : [])];
    const names = Array.isArray(body.names) ? body.names.slice(0, 4).map(n => clean(n, 24)) : [];
    if (!body.cats) throw new Fail(409, 'old', 'الصفحة المفتوحة نسخة قديمة. حدّثوها (Ctrl + F5 على الكمبيوتر) وجربوا.');
    if (cats.length !== NC || !cats.every(c => BANK.has(c)) || names.length < 2) throw new Fail(400, 'bad', 'اختاروا 8 فئات.');
    return me(await editUser(store, s.id, v => {
      check(v, s.token); mustOpen(v); if (!left(v)) throw new Fail(402, 'done', 'خلصت جولات اشتراكك.');
      const n = me(v).cats; if (cats.some(c => freeOf(n.find(x => x.cat === c)) < LEVELS.length)) throw new Fail(409, 'empty', 'وحدة من الفئات خلصت أسئلتها، اختاروا غيرها.');
      // الجولة تنحسب من الرصيد عند فتح أول سؤال، مو عند الضغط على البداية
      v.games = [...v.games.filter(g => g.paid), { id: randomBytes(6).toString('hex'), at: now(), end: false, last: null, cats, done: [], paid: false, swaps: names.length, turn: 0, teams: names.map(name => ({ name, score: 0, life: {} })) }];
      v.cur = v.games.at(-1).id;
    }));
  },
  // حفظ النقاط بعد كل سؤال، وعند الخروج. الجولة تبقى بالسجل وتنفتح مرة ثانية من resume
  async save({ store, req, body }) {
    const s = await session(store, req);
    return me(await editUser(store, s.id, v => {
      check(v, s.token); const g = byId(v, body.gid); if (!g) return false;
      // حفظ متأخر وصل بعد فتح سؤال جديد ما يغير شي
      if (body.n === g.done.length) { g.teams = teamsOf(body, g.teams); g.turn = turnOf(body, g); g.last = null; if (g.done.length >= CELLS || body.over) { g.end = true; g.last = null; } }
      if (g.end || body.exit) { if (v.cur === g.id) v.cur = null; }
      if (!g.paid && body.exit) v.games = v.games.filter(x => x !== g);
      const old = v.games.filter(x => x.end).slice(0, -30); v.games = v.games.filter(x => !old.includes(x));
    }));
  },
  async end({ body, ...c }) { return client.save({ ...c, body: { gid: body.gid, exit: true } }); }, // للصفحات القديمة
  async resume({ store, req, body }) { const s = await session(store, req); return me(await editUser(store, s.id, v => { check(v, s.token); mustOpen(v); if (!byId(v, body.gid)) throw new Fail(409, 'nogame', 'هذي الجولة خلصت.'); v.cur = body.gid; })); },
  // مسح جولة من السجل: أسئلتها تبقى محسوبة طالعة، ورصيدها ما يرجع
  async drop({ store, req, body }) { const s = await session(store, req); return me(await editUser(store, s.id, v => { check(v, s.token); const n = v.games.length; v.games = v.games.filter(g => g.id !== body.gid); if (v.cur === body.gid) v.cur = null; if (v.games.length === n) return false; })); },
  async draw({ store, req, body }) {
    const s = await session(store, req), cat = String(body.cat), level = +body.level, rid = String(body.rid || '');
    if (!BANK.has(cat) || !LEVELS.includes(level) || !/^[\w-]{8,40}$/.test(rid)) throw new Fail(400, 'bad', 'طلب غلط.');
    let e;
    const v = await editUser(store, s.id, v => {
      check(v, s.token); mustOpen(v);
      // إعادة نفس الطلب بعد انقطاع النت ترجّع نفس السؤال وما تنحسب مرتين
      if (v.lastDraw?.rid === rid && BY.has(v.lastDraw.h)) { e = BY.get(v.lastDraw.h); return false; }
      const g = byId(v, body.gid), key = g && g.cats.indexOf(cat) + '-' + level;
      if (!g) throw new Fail(409, 'nogame', 'هذي الجولة انتهت. ابدأ جولة جديدة.');
      if (!g.cats.includes(cat)) throw new Fail(400, 'bad', 'هذي الفئة مو بالجولة.');
      g.teams = teamsOf(body, g.teams); g.turn = turnOf(body, g);
      if (body.swap) {
        const c = me(v).cats.find(c => c.cat === cat);
        if (!g.swaps || g.last?.cat !== cat || g.last.level !== level || freeOf(c) < 1) throw new Fail(409, 'swap', 'التبديل ما متوفر هسه.');
        g.swaps--; g.teams[g.turn].life.swap = true;
      } else {
        if (g.done.includes(key)) throw new Fail(409, 'cell', 'هذا السؤال انفتح من قبل.');
        if (!g.paid) { if (!left(v)) throw new Fail(402, 'done', 'خلصت جولات اشتراكك.'); v.used++; g.paid = true; g.at = now(); }
        g.done.push(key);
      }
      e = pick(v, cat, level); v.seen += e.h; v.lastDraw = { rid, h: e.h }; g.last = { h: e.h, cat, level }; v.cur = g.id; v.last = now();
    });
    return { x: strip(e.x), left: left(v), swaps: byId(v, body.gid)?.swaps || 0, ...(({ n, r }) => ({ n, r }))(me(v).cats.find(c => c.cat === cat)) };
  },
  async log({ store, req }) { const { u } = await session(store, req), s = seenSet(u); return LIST.filter(e => s.has(e.h)).map(e => ({ cat: e.cat, level: e.level, q: e.x.q, a: e.x.a, img: e.x.img, src: e.x.src, t: e.x.t })); },
  // سجل النسخة القديمة من اللعبة ينضاف للحساب مرة وحدة، حتى ما يرجع سؤال طلع قبل
  async import({ store, req, body }) {
    const s = await session(store, req), h = (Array.isArray(body.h) ? body.h : []).slice(0, 9000).map(x => WAS.get(x) || x).filter(x => BY.has(x));
    return me(await editUser(store, s.id, v => { check(v, s.token); const o = seenSet(v), add = [...new Set(h)].filter(x => !o.has(x)); if (!add.length) return false; v.seen += add.join(''); }));
  }
};
const device = req => { const a = req.headers.get('user-agent') || ''; return (/iPhone|iPad/.test(a) ? 'آيفون أو آيباد' : /Android/.test(a) ? 'أندرويد' : /Windows/.test(a) ? 'كمبيوتر ويندوز' : /Mac OS/.test(a) ? 'ماك' : 'جهاز آخر'); };

/* ===== الأدمن ===== */
const OLD_CONTACT = '905362526205'; // الرقم القديم المحفوظ بالإعدادات يتبدل بالجديد لحاله
const settings = async store => { const s = await store.get('settings', { type: 'json' }) || {}; if (s.contact === OLD_CONTACT) s.contact = SETTINGS.contact; return s.v === 2 ? { ...SETTINGS, ...s } : { ...SETTINGS, contact: s.contact || SETTINGS.contact }; };
// كم سؤال جديد باقي بكل فئة. خلصت: ما تكفي جولة (أقل من 5). قربت: أقل من 15، يعني جولتين أو أقل
const OUT = 5, LOW = 15;
const catsLeft = u => { const s = seenSet(u), r = reserved(u); return [...BANK].map(([cat, q]) => ({ cat, total: LEVELS.reduce((n, l) => n + q[l].length, 0), left: LEVELS.reduce((n, l) => n + q[l].filter(e => !s.has(e.h)).length, 0) - (r.get(cat) || 0) })); };
const view = (id, u) => { const c = catsLeft(u); return { ...base(id, u), out: c.filter(x => x.left < OUT).length, low: c.filter(x => x.left >= OUT && x.left < LOW).length }; };
const base = (id, u) => ({ id, user: u.user, name: u.name, phone: u.phone, note: u.note, open: u.open, quota: u.quota, used: u.used, left: left(u), seen: u.seen.length / 6, online: !!u.sess, device: u.sess ? u.device : '', last: u.last, created: u.created, pays: u.pays });
const idOf = b => { if (!/^[0-9a-f]{2,240}$/.test(b.id || '')) throw new Fail(400, 'bad', 'طلب غلط.'); return b.id; };
const fields = (u, b) => { if ('name' in b) { u.name = clean(b.name, 60); if (!u.name) throw new Fail(400, 'bad', 'اكتب اسم العميل.'); } if ('phone' in b) u.phone = clean(b.phone, 24).replace(/[^\d+]/g, ''); if ('note' in b) u.note = clean(b.note, 300); };
// أقصى جولات جديدة ممكنة بدون تكرار: الجولة 40 سؤال وفوقها 4 تبديلات، ويبقى احتياط حتى دائماً تتوفر 8 فئات
const roomOf = u => Math.max(0, Math.floor((LIST.length - [...seenSet(u)].filter(h => BY.has(h)).length - [...reserved(u).values()].reduce((a, b) => a + b, 0) - 4 * u.games.filter(g => !g.end).length - 4 * BANK.size - 7 * 40) / (CELLS + 4)) - left(u));
const pay = (u, b) => { const n = int(b.n, 1, 60, 'عدد الجولات'), room = roomOf(u); if (n > room) throw new Fail(400, 'bad', `الأسئلة الجديدة الباقية لهذا العميل تكفي ${room} جولة بس.`); u.quota += n; u.pays = [{ at: now(), n, price: clean(b.price, 30) }, ...u.pays].slice(0, 60); };
const must = async (store, id) => { const u = await getUser(store, id); if (!u) throw new Fail(404, 'missing', 'هذا الحساب مو موجود.'); return u; };
async function everyone(store) {
  const { blobs } = await store.list({ prefix: 'u/' }), out = [];
  for (let i = 0; i < blobs.length; i += 25) out.push(...await Promise.all(blobs.slice(i, i + 25).map(async b => [b.key.slice(2), await getUser(store, b.key.slice(2))])));
  return out.filter(x => x[1]);
}
const admin = {
  async list({ store }) { return { users: (await everyone(store)).map(([id, u]) => view(id, u)).sort((a, b) => b.created - a.created), settings: await settings(store), total: LIST.length }; },
  // حالة الفئات: لعميل واحد، أو لكل العملاء سوة
  async cats({ store, body }) {
    if (body.id) return { cats: catsLeft(await must(store, idOf(body))) };
    const all = (await everyone(store)).map(([, u]) => [u.name, new Map(catsLeft(u).map(c => [c.cat, c.left]))]);
    return { users: all.length, cats: catsLeft({ seen: '', games: [] }).map(({ cat, total }) => { const l = all.map(([name, m]) => ({ name, left: m.get(cat) })).sort((a, b) => a.left - b.left); return { cat, total, left: l[0]?.left ?? total, who: l[0]?.name || '', out: l.filter(x => x.left < OUT).length, low: l.filter(x => x.left >= OUT && x.left < LOW).length }; }) };
  },
  // الأسئلة الي طلعت مع أجوبتها، لعميل واحد أو لكل العملاء (ومنهم المحذوفين)
  async seen({ store, body }) {
    const n = new Map(), add = h => n.set(h, (n.get(h) || 0) + 1);
    if (body.id) seenSet(await must(store, idOf(body))).forEach(add);
    else { for (const [, u] of await everyone(store)) seenSet(u).forEach(add); const a = await store.get('archive', { type: 'json' }); if (a) seenSet(a).forEach(h => n.has(h) || n.set(h, 0)); }
    return { list: LIST.filter(e => n.has(e.h)).map(e => ({ cat: e.cat, level: e.level, q: e.x.q, a: e.x.a, file: e.x.img || e.x.src || '', n: n.get(e.h) })) };
  },
  // نقل الي طلع من موقع ثاني: أسطر ملف «الأسئلة الي طلعت» [الفئة، السؤال، الجواب، الملف]، والي طلع هنا يبقى
  async addseen({ store, body }) {
    const id = idOf(body), found = new Set(); let miss = 0;
    for (const x of (Array.isArray(body.list) ? body.list : []).slice(0, 1000)) { const [cat, q, a, f] = (Array.isArray(x) ? x : []).map(String), l = AT.get([cat, a, f || ''].join('|')) || [], e = l.find(e => e.x.q === q) || (f || l.length === 1 ? l[0] : null); e ? found.add(e.h) : miss++; }
    let added = 0; const u = await editUser(store, id, u => { const s = seenSet(u), n = [...found].filter(h => !s.has(h)); added = n.length; if (!added) return false; u.seen += n.join(''); });
    return { u: view(id, u), found: found.size, added, miss };
  },
  async create({ store, body }) {
    const user = clean(body.user, 30), id = userId(user);
    if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(user)) throw new Fail(400, 'bad', 'اسم المستخدم من 3 إلى 30، حروف وأرقام بس.');
    const u = { v: 3, games: [], cur: null, lastDraw: null, user, name: '', phone: '', note: '', open: true, quota: 0, used: 0, seen: '', sess: null, last: 0, created: now(), pays: [] };
    fields(u, { name: body.name, phone: body.phone, note: body.note }); pay(u, body); await setPass(u, body.pass || '');
    if (!(await store.setJSON('u/' + id, u, { onlyIfNew: true })).modified) throw new Fail(409, 'exists', 'اسم المستخدم هذا مأخوذ، اختار غيره.');
    return view(id, u);
  },
  async update({ store, body }) { const id = idOf(body); return view(id, await editUser(store, id, async u => { fields(u, body); if (body.pass) await setPass(u, body.pass); if (typeof body.open === 'boolean') { u.open = body.open; if (!u.open) u.sess = null; } })); },
  async renew({ store, body }) { const id = idOf(body); return view(id, await editUser(store, id, u => { pay(u, body); u.open = true; })); },
  async clear({ store, body }) { const id = idOf(body); return view(id, await editUser(store, id, u => { u.quota = u.used; u.games = u.games.filter(g => g.end); u.cur = null; u.lastDraw = null; })); },
  async kick({ store, body }) { const id = idOf(body); return view(id, await editUser(store, id, u => { u.sess = null; })); },
  async remove({ store, body }) {
    const u = await must(store, idOf(body));
    if (u.seen) await edit(store, 'archive', a => { a.seen = [...new Set([...seenSet(a), ...seenSet(u)])].join(''); }, { seen: '' }); // الي طلع يبقى محفوظ حتى بعد حذف الحساب
    await store.delete('u/' + idOf(body)); return { ok: true }; },
  async settings({ store, body }) {
    const contact = clean(body.contact, 24).replace(/\D/g, ''), packages = (Array.isArray(body.packages) ? body.packages : []).slice(0, 8).map(p => ({ n: int(p.n, 1, 60, 'عدد الجولات'), price: clean(p.price, 30) }));
    if (contact.length < 8) throw new Fail(400, 'bad', 'رقم الواتساب ناقص.');
    await store.setJSON('settings', { v: 2, contact, packages }); return { contact, packages };
  }
};
async function adminLogin({ store, body, req, ip, adminPassword }) {
  const bad = [await guard(store, 'a-' + sha(ip).slice(0, 24), 6, 900), await guard(store, 'admin', 60, 3600)];
  if (!same(passOf(body.pass || ''), passOf(adminPassword))) { await Promise.all(bad.map(f => f())); throw new Fail(401, 'wrong', 'كلمة السر غلط.'); }
  const token = randomBytes(32).toString('base64url');
  await store.setJSON('admin', { sess: sha(token), exp: now() + 14 * DAY, pw: sha(adminPassword) });
  return [{ ok: true }, { 'set-cookie': cookie(req, 'rba', token, 14 * DAY) }];
}
async function mustAdmin({ store, req, adminPassword }) {
  const t = cookies(req).rba, a = t && await store.get('admin', { type: 'json' });
  if (!a || a.exp < now() || a.pw !== sha(adminPassword) || !same(sha(t), a.sess)) throw new Fail(401, 'login', 'سجّل دخولك أول.');
}

/* ===== التوجيه ===== */
const GETS = new Set(['info', 'me', 'ping', 'log', 'admin/list']);
export async function handle(req, env) {
  try {
    const url = new URL(req.url), path = url.pathname.replace(/^\/api\//, ''), get = GETS.has(path);
    if (req.method !== (get ? 'GET' : 'POST')) throw new Fail(405, 'bad', 'طلب غلط.');
    let body = {};
    if (!get) {
      const o = req.headers.get('origin');
      if ((o && !(URL.canParse(o) && new URL(o).host === url.host)) || !/^application\/json/.test(req.headers.get('content-type') || '')) throw new Fail(403, 'bad', 'طلب غلط.');
      const t = await req.text(); if (t.length > 120000) throw new Fail(413, 'bad', 'طلب كبير.');
      try { body = JSON.parse(t || '{}') || {}; } catch (e) { throw new Fail(400, 'bad', 'طلب غلط.'); }
    }
    const c = { ...env, req, body }; let out;
    if (path.startsWith('admin/')) {
      if (passOf(env.adminPassword).length < 10) throw new Fail(503, 'setup', 'كلمة سر الأدمن مو محطوطة بعد. ضيف ADMIN_PASSWORD بإعدادات نتلفي (10 أحرف على الأقل)، وبعدها انشر الموقع من جديد.');
      const a = path.slice(6);
      if (a === 'login') out = await adminLogin(c);
      else { await mustAdmin(c); if (a === 'logout') { await env.store.delete('admin'); out = [{ ok: true }, { 'set-cookie': cookie(req, 'rba', '', 0) }]; } else if (Object.hasOwn(admin, a)) out = await admin[a](c); }
    } else if (Object.hasOwn(client, path)) out = await client[path](c);
    if (out === undefined) throw new Fail(404, 'bad', 'مو موجود.');
    return Array.isArray(out) && out.length === 2 && out[1]?.['set-cookie'] ? json(out[0], 200, out[1]) : json(out);
  } catch (e) {
    if (e instanceof Fail) return json({ code: e.code, error: e.message }, e.status);
    console.error(e); return json({ code: 'server', error: 'صار خطأ بالسيرفر، جرب مرة ثانية.' }, 500);
  }
}
