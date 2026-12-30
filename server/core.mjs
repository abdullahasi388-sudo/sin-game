// كل منطق الحسابات والأسئلة. الأسئلة ما تطلع من هنا إلا وحدة وحدة، لحساب مفتوح وعنده رصيد.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { promisify } from 'node:util';
import DB from './db.mjs';

const scrypt = promisify(scryptCb);
const LEVELS = [100, 200, 300, 400, 500];
const DAY = 86400;
const SETTINGS = { contact: '905362526205', packages: [{ n: 40, price: '' }, { n: 80, price: '' }, { n: 120, price: '' }] };

/* ===== رموز الأسئلة ===== */
const hash6 = k => { let a = 2166136261, b = 5381; for (const ch of k) { a = Math.imul(a ^ ch.codePointAt(0), 16777619); b = Math.imul(b, 33) + ch.codePointAt(0) | 0; } return ((a ^ b * 7) >>> 2).toString(36).padStart(6, '0'); };
const BANK = new Map(DB.map(c => [c.cat, Object.fromEntries(LEVELS.map(l => [l, c.q[l].map(x => ({ x, h: hash6(x.k || x.img || x.q), was: x.was ? hash6(x.was) : null }))]))]));
const LIST = [...BANK].flatMap(([cat, q]) => LEVELS.flatMap(level => q[level].map(e => ({ ...e, cat, level }))));
const BY = new Map(LIST.map(e => [e.h, e])), WAS = new Map(LIST.filter(e => e.was).map(e => [e.was, e.h]));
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
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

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
  const u = await store.get('u/' + id, { type: 'json' });
  check(u, token);
  return { id, token, u };
}
function check(u, token) {
  if (!u) throw new Fail(401, 'login', 'سجّل دخولك أول.');
  if (!u.sess || u.sess !== sha(token)) throw new Fail(401, 'kicked', u.sess ? 'انفتح حسابك من جهاز ثاني، فطلع من هذا الجهاز.' : 'سجّل دخولك من جديد.');
}
const mustOpen = u => { if (!u.open) throw new Fail(403, 'closed', 'اشتراكك مقفول. راسلنا حتى نفتحه.'); };
const left = u => Math.max(0, u.quota - u.used);
function me(u) {
  const s = seenSet(u);
  return { name: u.name, user: u.user, open: u.open, quota: u.quota, left: left(u), seen: s.size, total: LIST.length, swaps: u.game?.swaps || 0, cats: [...BANK].map(([cat, q]) => ({ cat, n: LEVELS.map(l => q[l].filter(e => !s.has(e.h)).length) })) };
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
    const u = await store.get('u/' + id, { type: 'json' });
    const h = await hashPass(body.pass || '', u?.salt || 'x');
    if (!u || !same(h, u.hash)) { await Promise.all(bad.map(f => f())); throw miss; }
    mustOpen(u);
    // جهاز واحد: كل دخول جديد يلغي الجهاز القديم
    const token = randomBytes(32).toString('base64url');
    const v = await edit(store, 'u/' + id, v => { if (v.hash !== u.hash) throw miss; mustOpen(v); v.sess = sha(token); v.last = now(); v.ip = ip; v.device = device(req); });
    return [me(v), { 'set-cookie': cookie(req, 'rb', id + '.' + token, 180 * DAY) }];
  },
  async logout({ store, req }) {
    try { const s = await session(store, req); await edit(store, 'u/' + s.id, v => { check(v, s.token); v.sess = null; }); } catch (e) { if (!(e instanceof Fail)) throw e; }
    return [{ ok: true }, { 'set-cookie': cookie(req, 'rb', '', 0) }];
  },
  async me({ store, req }) { return me((await session(store, req)).u); },
  async ping({ store, req }) { const { u } = await session(store, req); mustOpen(u); return { left: left(u), quota: u.quota }; },
  async start({ store, req, body }) {
    const s = await session(store, req), teams = int(body.teams, 2, 4, 'عدد الفرق');
    return me(await edit(store, 'u/' + s.id, v => { check(v, s.token); mustOpen(v); if (!left(v)) throw new Fail(402, 'done', 'خلصت أسئلة اشتراكك.'); v.game = { swaps: teams }; }));
  },
  async draw({ store, req, body }) {
    const s = await session(store, req), cat = String(body.cat), level = +body.level, rid = String(body.rid || '');
    if (!BANK.has(cat) || !LEVELS.includes(level) || !/^[\w-]{8,40}$/.test(rid)) throw new Fail(400, 'bad', 'طلب غلط.');
    let e;
    const v = await edit(store, 'u/' + s.id, v => {
      check(v, s.token); mustOpen(v);
      // إعادة نفس الطلب بعد انقطاع النت ترجّع نفس السؤال وما تنقص الرصيد مرتين
      if (v.lastDraw?.rid === rid && BY.has(v.lastDraw.h)) { e = BY.get(v.lastDraw.h); return false; }
      if (body.swap) { if (!v.lastDraw || !(v.game?.swaps > 0)) throw new Fail(409, 'swap', 'خلصت مرات التبديل بهذي اللعبة.'); v.game.swaps--; }
      else { if (!left(v)) throw new Fail(402, 'done', 'خلصت أسئلة اشتراكك.'); v.used++; }
      e = pick(v, cat, level); v.seen += e.h; v.lastDraw = { rid, h: e.h }; v.last = now();
    });
    return { x: strip(e.x), left: left(v), n: me(v).cats.find(c => c.cat === cat).n };
  },
  async log({ store, req }) { const { u } = await session(store, req), s = seenSet(u); return LIST.filter(e => s.has(e.h)).map(e => ({ cat: e.cat, level: e.level, q: e.x.q, a: e.x.a, img: e.x.img, src: e.x.src, t: e.x.t })); },
  // سجل النسخة القديمة من اللعبة ينضاف للحساب مرة وحدة، حتى ما يرجع سؤال طلع قبل
  async import({ store, req, body }) {
    const s = await session(store, req), h = (Array.isArray(body.h) ? body.h : []).slice(0, 9000).map(x => WAS.get(x) || x).filter(x => BY.has(x));
    return me(await edit(store, 'u/' + s.id, v => { check(v, s.token); const o = seenSet(v), add = [...new Set(h)].filter(x => !o.has(x)); if (!add.length) return false; v.seen += add.join(''); }));
  }
};
const device = req => { const a = req.headers.get('user-agent') || ''; return (/iPhone|iPad/.test(a) ? 'آيفون أو آيباد' : /Android/.test(a) ? 'أندرويد' : /Windows/.test(a) ? 'كمبيوتر ويندوز' : /Mac OS/.test(a) ? 'ماك' : 'جهاز آخر'); };

/* ===== الأدمن ===== */
const settings = async store => ({ ...SETTINGS, ...(await store.get('settings', { type: 'json' }) || {}) });
const view = (id, u) => ({ id, user: u.user, name: u.name, phone: u.phone, note: u.note, open: u.open, quota: u.quota, used: u.used, left: left(u), seen: u.seen.length / 6, online: !!u.sess, device: u.sess ? u.device : '', last: u.last, created: u.created, pays: u.pays });
const idOf = b => { if (!/^[0-9a-f]{2,240}$/.test(b.id || '')) throw new Fail(400, 'bad', 'طلب غلط.'); return b.id; };
const fields = (u, b) => { if ('name' in b) { u.name = clean(b.name, 60); if (!u.name) throw new Fail(400, 'bad', 'اكتب اسم العميل.'); } if ('phone' in b) u.phone = clean(b.phone, 24).replace(/[^\d+]/g, ''); if ('note' in b) u.note = clean(b.note, 300); };
const pay = (u, b) => { const n = int(b.n, 1, 3360, 'عدد الأسئلة'), room = LIST.length - Math.max(u.seen.length / 6, 0) - left(u); if (n > room) throw new Fail(400, 'bad', `باقي لهذا العميل ${Math.max(0, room)} سؤال جديد بس ما طلعله.`); u.quota += n; u.pays = [{ at: now(), n, price: clean(b.price, 30) }, ...u.pays].slice(0, 60); };
const admin = {
  async list({ store }) {
    const { blobs } = await store.list({ prefix: 'u/' }), out = [];
    for (let i = 0; i < blobs.length; i += 25) out.push(...await Promise.all(blobs.slice(i, i + 25).map(async b => { const u = await store.get(b.key, { type: 'json' }); return u && view(b.key.slice(2), u); })));
    return { users: out.filter(Boolean).sort((a, b) => b.created - a.created), settings: await settings(store), total: LIST.length };
  },
  async create({ store, body }) {
    const user = clean(body.user, 30), id = userId(user);
    if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(user)) throw new Fail(400, 'bad', 'اسم المستخدم من 3 إلى 30، حروف وأرقام بس.');
    const u = { user, name: '', phone: '', note: '', open: true, quota: 0, used: 0, seen: '', sess: null, last: 0, created: now(), pays: [] };
    fields(u, { name: body.name, phone: body.phone, note: body.note }); pay(u, body); await setPass(u, body.pass || '');
    if (!(await store.setJSON('u/' + id, u, { onlyIfNew: true })).modified) throw new Fail(409, 'exists', 'اسم المستخدم هذا مأخوذ، اختار غيره.');
    return view(id, u);
  },
  async update({ store, body }) { const id = idOf(body); return view(id, await edit(store, 'u/' + id, async u => { fields(u, body); if (body.pass) await setPass(u, body.pass); if (typeof body.open === 'boolean') { u.open = body.open; if (!u.open) u.sess = null; } })); },
  async renew({ store, body }) { const id = idOf(body); return view(id, await edit(store, 'u/' + id, u => { pay(u, body); u.open = true; })); },
  async clear({ store, body }) { const id = idOf(body); return view(id, await edit(store, 'u/' + id, u => { u.quota = u.used; })); },
  async kick({ store, body }) { const id = idOf(body); return view(id, await edit(store, 'u/' + id, u => { u.sess = null; })); },
  async remove({ store, body }) { await store.delete('u/' + idOf(body)); return { ok: true }; },
  async settings({ store, body }) {
    const contact = clean(body.contact, 24).replace(/\D/g, ''), packages = (Array.isArray(body.packages) ? body.packages : []).slice(0, 8).map(p => ({ n: int(p.n, 1, 3360, 'عدد الأسئلة'), price: clean(p.price, 30) }));
    if (contact.length < 8) throw new Fail(400, 'bad', 'رقم الواتساب ناقص.');
    await store.setJSON('settings', { contact, packages }); return { contact, packages };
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
