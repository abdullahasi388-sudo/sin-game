import assert from 'node:assert/strict';
import { handle } from '../server/core.mjs';
import { memStore } from './dev.mjs';
const store = memStore(), PW = 'admin-test-123'; let ip = '1.1.1.1', pw = PW;
const agent = () => { let ck = ''; return async (p, body, h = {}) => { const r = await handle(new Request('https://x.test/api/' + p, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json', origin: 'https://x.test' } : {}), cookie: ck, ...h }, body: body && JSON.stringify(body) }), { store, ip, adminPassword: pw }); const c = r.headers.get('set-cookie'); if (c) { assert.match(c, /HttpOnly; SameSite=Strict.*Secure/); ck = c.split(';')[0]; } return { s: r.status, ...(d => Array.isArray(d) ? { list: d } : d)(await r.json()) }; }; };
let n = 0; const rid = () => 'req-' + String(++n).padStart(8, '0'), ok = m => console.log('✓', m);
const a = agent(), x = agent(), y = agent();
for (const p of ['admin/list', 'me', 'log', 'ping']) assert.equal((await x(p)).s, 401);
for (const p of ['admin/create', 'admin/update', 'admin/remove', 'draw', 'start', 'admin/settings']) assert.equal((await x(p, {})).s, 401, p);
assert.equal((await x('admin/constructor', {})).s, 401); assert.equal((await x('toString', {})).s, 404);
assert.equal((await a('admin/login', { pass: 'no' })).s, 401); assert.equal((await a('admin/login', { pass: PW })).s, 200);
assert.equal((await a('admin/create', {}, { origin: 'https://evil.test' })).s, 403); ok('ماكو دخول بدون كلمة سر');
const u = await a('admin/create', { user: 'أحمد', name: 'أحمد علي', phone: '٠٧٧٠١٢٣٤٥٦٧', pass: '١٢٣٤٥٦', n: 40, price: '5' });
assert.equal(u.s, 200); assert.equal(u.phone, '07701234567'); assert.ok(!('hash' in u) && !('salt' in u) && !('sess' in u));
assert.equal((await a('admin/create', { user: 'احمد', name: 'x', phone: '1', pass: '123456', n: 40 })).s, 409);
assert.equal((await a('admin/create', { user: 'zz9', name: 'x', phone: '1', pass: '123', n: 40 })).s, 400); ok('فتح حساب، والاسم ما يتكرر');
assert.equal((await x('login', { user: 'أحمد', pass: 'xxxxxx' })).s, 401);
let m = await x('login', { user: ' احمد ', pass: '123456' }); assert.equal(m.left, 40); assert.equal(m.cats.length, 84);
const cats = m.cats.map(c => c.cat), seen = new Set(), key = e => e.k || e.img || e.q;
assert.equal((await x('draw', { cat: cats[0], level: 100, rid: rid(), swap: true })).s, 409);
await x('start', { teams: 2 }); const r1 = rid(), d1 = await x('draw', { cat: cats[0], level: 100, rid: r1 }), d2 = await x('draw', { cat: cats[0], level: 100, rid: r1 });
assert.deepEqual(d1.x, d2.x); assert.equal(d2.left, 39); seen.add(key(d1.x)); ok('إعادة الطلب ما تنقص الرصيد مرتين');
for (let i = 0; i < 2; i++) { const d = await x('draw', { cat: cats[0], level: 100, rid: rid(), swap: true }); assert.equal(d.left, 39); assert.ok(!seen.has(key(d.x))); seen.add(key(d.x)); }
assert.equal((await x('draw', { cat: cats[0], level: 100, rid: rid(), swap: true })).s, 409); ok('التبديل محدود وما ينقص الرصيد');
m = await y('login', { user: 'أحمد', pass: '123456' }); assert.equal(m.left, 39);
const k = await x('draw', { cat: cats[1], level: 100, rid: rid() }); assert.equal(k.s, 401); assert.equal(k.code, 'kicked'); assert.equal((await x('ping')).code, 'kicked'); ok('الجهاز الثاني يطلّع الأول');
// 60 طلب سوة على 39 سؤال باقي
const all = []; for (let i = 0; i < 12; i++) all.push(...await Promise.all(Array.from({ length: 5 }, (_, j) => y('draw', { cat: cats[(i * 5 + j) % 84], level: 300, rid: rid() }))));
const good = all.filter(d => d.s === 200); assert.equal(good.length, 39); assert.ok(all.filter(d => d.s !== 200).every(d => d.code === 'done'));
for (const d of good) { assert.ok(!seen.has(key(d.x))); seen.add(key(d.x)); } assert.equal((await y('me')).left, 0); assert.equal((await y('start', { teams: 2 })).code, 'done'); ok('بعد 40 سؤال يوكف، حتى مع طلبات سوة');
let v = await a('admin/renew', { id: u.id, n: 80 }); assert.equal(v.left, 80); await y('start', { teams: 2 });
for (let i = 0; i < 80; i++) { const d = await y('draw', { cat: cats[i % 84], level: 100 * (i % 5 + 1), rid: rid() }); assert.equal(d.s, 200); assert.ok(!seen.has(key(d.x)), 'تكرار'); seen.add(key(d.x)); }
assert.equal((await y('log')).list.length, seen.size); ok('التجديد يعطي 80 سؤال كلها جديدة');
v = await a('admin/renew', { id: u.id, n: 40 }); v = await a('admin/clear', { id: u.id }); assert.equal(v.left, 0); v = await a('admin/renew', { id: u.id, n: 40 });
await a('admin/update', { id: u.id, open: false }); assert.equal((await y('me')).s, 401); assert.equal((await y('login', { user: 'أحمد', pass: '123456' })).code, 'closed');
await a('admin/update', { id: u.id, open: true, pass: 'newpass1' }); assert.equal((await y('login', { user: 'أحمد', pass: '123456' })).s, 401); assert.equal((await y('login', { user: 'أحمد', pass: 'newpass1' })).left, 40);
await a('admin/kick', { id: u.id }); assert.equal((await y('me')).s, 401); ok('مسح وقفل وفتح وتغيير كلمة السر وإخراج');
// حساب ياخذ كل الأسئلة
const w = await a('admin/create', { user: 'full', name: 'f', phone: '1', pass: '123456', n: 3360 }); assert.equal((await a('admin/renew', { id: w.id, n: 1 })).s, 400);
const z = agent(); await z('login', { user: 'full', pass: '123456' }); const s2 = new Set(); for (const c of cats) for (let i = 0; i < 40; i++) { const d = await z('draw', { cat: c, level: 500, rid: rid() }); assert.equal(d.s, 200); s2.add(key(d.x)); } assert.equal(s2.size, 3360); ok('3360 سؤال بدون ولا تكرار');
ip = '9.9.9.9'; const g = agent(); let c; for (let i = 0; i < 13; i++) c = await g('login', { user: 'أحمد', pass: 'bad' + i }); assert.equal(c.s, 429);
for (let i = 0; i < 7; i++) c = await g('admin/login', { pass: 'bad' + i }); assert.equal(c.s, 429); ok('تخمين كلمات السر ينوكف');
await a('admin/remove', { id: u.id }); assert.equal((await a('admin/list')).users.length, 1); pw = 'other-password'; assert.equal((await a('admin/list')).s, 401); pw = ''; assert.equal((await a('admin/list')).s, 503); ok('الحذف وتغيير كلمة سر الأدمن');
