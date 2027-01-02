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
const u = await a('admin/create', { user: 'أحمد', name: 'أحمد علي', phone: '٠٧٧٠١٢٣٤٥٦٧', pass: '١٢٣٤٥٦', n: 2, price: '5' });
assert.equal(u.s, 200); assert.equal(u.phone, '07701234567'); assert.ok(!('hash' in u) && !('salt' in u) && !('sess' in u));
assert.equal((await a('admin/create', { user: 'احمد', name: 'x', phone: '1', pass: '123456', n: 10 })).s, 409);
assert.equal((await a('admin/create', { user: 'zz9', name: 'x', phone: '1', pass: '123', n: 10 })).s, 400); ok('فتح حساب، والاسم ما يتكرر');
assert.equal((await x('login', { user: 'أحمد', pass: 'xxxxxx' })).s, 401);
let m = await x('login', { user: ' احمد ', pass: '123456' }); assert.equal(m.left, 2); assert.equal(m.cats.length, 122); assert.equal(m.game, null);
const cats = m.cats.map(c => c.cat), C8 = cats.slice(0, 8), names = ['أ', 'ب'], seen = new Set(), key = e => e.k || e.img || e.q, LV = [100, 200, 300, 400, 500];
const add = d => { assert.equal(d.s, 200, JSON.stringify(d)); assert.ok(!seen.has(key(d.x)), 'تكرار'); seen.add(key(d.x)); return d; };
assert.equal((await x('draw', { cat: cats[0], level: 100, rid: rid() })).code, 'nogame');
assert.equal((await x('start', { cats: cats.slice(0, 7), names })).s, 400); assert.equal((await x('start', { cats: [...cats.slice(0, 7), cats[0]], names })).s, 400); assert.equal((await x('start', { cats: cats.slice(0, 12), names })).s, 400);
let g1 = (await x('start', { cats: C8, names })).game.id; assert.equal((await x('me')).left, 2); g1 = (await x('start', { cats: C8, names })).game.id; ok('الجولة 8 فئات بالضبط، وما تنحسب قبل أول سؤال');
const r1 = rid(), D = { cat: cats[0], level: 100, gid: g1, turn: 0, teams: [{ name: 'أ', score: 0, life: {} }, { name: 'ب', score: 0, life: {} }] };
const d1 = await x('draw', { ...D, rid: r1 }), d2 = await x('draw', { ...D, rid: r1 }); assert.deepEqual(d1.x, d2.x); assert.equal(d2.left, 1); add(d1); ok('إعادة الطلب ما تحسب مرتين');
assert.equal((await x('draw', { ...D, rid: rid() })).code, 'cell'); assert.equal((await x('draw', { ...D, cat: cats[20], rid: rid() })).s, 400); assert.equal((await x('draw', { ...D, gid: 'old', level: 200, rid: rid() })).code, 'nogame');
for (let i = 0; i < 2; i++) assert.equal(add(await x('draw', { ...D, rid: rid(), swap: true })).left, 1);
assert.equal((await x('draw', { ...D, rid: rid(), swap: true })).code, 'swap'); ok('كل خانة مرة وحدة، والتبديل محدود');
add(await x('draw', { ...D, level: 200, rid: rid(), turn: 1, teams: [{ name: 'النسور', score: 100, life: { hint: true } }, { name: '<b>', score: 'x' }] }));
m = await y('login', { user: 'أحمد', pass: '123456' }); assert.equal(m.left, 1); assert.equal(m.game.id, g1); assert.deepEqual(m.game.done, ['0-100', '0-200']); assert.equal(m.game.teams[0].score, 100); assert.equal(m.game.teams[1].score, 0); assert.equal(m.game.last.level, 200); assert.equal(m.game.turn, 1);
const k = await x('draw', { ...D, level: 300, rid: rid() }); assert.equal(k.code, 'kicked'); assert.equal((await x('ping')).code, 'kicked'); ok('الجهاز الثاني يطلّع الأول ويكمل نفس الجولة');
const all = []; for (const c of C8) all.push(...await Promise.all([...LV, 500].map(level => y('draw', { ...D, cat: c, level, rid: rid() }))));
const good = all.filter(d => d.s === 200); assert.equal(good.length, 38); good.forEach(add); assert.ok(all.filter(d => d.s !== 200).every(d => d.code === 'cell')); assert.equal((await y('me')).left, 1);
const T2 = [{ name: 'أ', score: 700, life: {} }, { name: 'ب', score: 300, life: {} }];
assert.equal((await y('save', { gid: 'zz', n: 40, teams: T2 })).game.id, g1); assert.equal((await y('save', { gid: g1, n: 12, teams: T2 })).games[0].end, false);
m = await y('save', { gid: g1, n: 40, teams: T2 }); assert.equal(m.game, null); assert.equal(m.games[0].end, true); assert.equal(m.games[0].teams[0].score, 700); assert.equal((await y('resume', { gid: g1 })).code, 'nogame'); ok('الجولة 40 سؤال، وطلبات سوة تنحسب مرة وحدة، والنتيجة بالسجل');
const play = async (ag, cs) => { const g = (await ag('start', { cats: cs, names })).game.id; for (const c of cs) for (const level of LV) add(await ag('draw', { cat: c, level, gid: g, rid: rid() })); return ag('save', { gid: g, n: 40, teams: T2 }); };
assert.equal((await play(y, C8)).left, 0); assert.equal((await y('start', { cats: C8, names })).code, 'done'); ok('من تخلص الجولات يوكف');
// جولتين محفوظات بنفس الفئات: كل وحدة ترجع من مكانها وتكتمل
let v = await a('admin/renew', { id: u.id, n: 2 }); const C9 = cats.slice(30, 38), G = [];
for (let i = 0; i < 2; i++) { const g = (await y('start', { cats: C9, names })).game.id; G.push(g); add(await y('draw', { cat: C9[0], level: 100, gid: g, rid: rid() })); m = await y('save', { gid: g, n: 1, turn: 1, teams: [{ name: 'أ', score: 100 * (i + 1) }, { name: 'ب', score: 0 }], exit: true }); assert.equal(m.game, null); }
assert.equal(m.left, 0); assert.equal(m.games.filter(g => !g.end).length, 2); assert.equal(m.cats.find(c => c.cat === C9[0]).r, 8);
for (const [i, g] of G.entries()) { m = await y('resume', { gid: g }); assert.equal(m.game.teams[0].score, 100 * (i + 1)); assert.equal(m.game.turn, 1); assert.equal(m.game.last, null); assert.equal(m.left, 0); for (const c of C9) for (const level of LV) if (c !== C9[0] || level !== 100) add(await y('draw', { cat: c, level, gid: g, rid: rid() })); m = await y('save', { gid: g, n: 40, teams: T2 }); assert.equal(m.game, null); }
ok('حفظ وخروج، والرجوع للجولة من السجل بدون ما تنحسب مرة ثانية');
v = await a('admin/renew', { id: u.id, n: 10 }); assert.equal(v.left, 10); assert.equal((await play(y, C8)).left, 9); assert.equal((await y('log')).list.length, seen.size); ok('التجديد كله أسئلة جديدة');
{ const b = await y('me'), g = b.games.at(-1), r = await y('drop', { gid: g.id }), r2 = await y('drop', { gid: g.id }); assert.equal(r.games.length, b.games.length - 1); assert.ok(!r.games.some(x => x.id === g.id)); assert.equal(r.left, b.left); assert.equal(r.seen, b.seen); assert.equal(r2.games.length, r.games.length); assert.equal((await agent()('drop', { gid: g.id })).s, 401); ok('مسح جولة من السجل'); }
v = await a('admin/clear', { id: u.id }); assert.equal(v.left, 0); v = await a('admin/renew', { id: u.id, n: 15 });
await a('admin/update', { id: u.id, open: false }); assert.equal((await y('me')).s, 401); assert.equal((await y('login', { user: 'أحمد', pass: '123456' })).code, 'closed');
await a('admin/update', { id: u.id, open: true, pass: 'newpass1' }); assert.equal((await y('login', { user: 'أحمد', pass: '123456' })).s, 401); assert.equal((await y('login', { user: 'أحمد', pass: 'newpass1' })).left, 15);
await a('admin/kick', { id: u.id }); assert.equal((await y('me')).s, 401); ok('مسح وقفل وفتح وتغيير كلمة السر وإخراج');
// أقصى رصيد: كل الجولات تكتمل بدون تكرار حتى مع كل التبديلات
const w = await a('admin/create', { user: 'full', name: 'f', phone: '1', pass: '123456', n: 60 }); assert.equal((await a('admin/renew', { id: w.id, n: 34 })).s, 400); assert.equal((await a('admin/renew', { id: w.id, n: 33 })).left, 93);
const z = agent(); await z('login', { user: 'full', pass: '123456' }); seen.clear(); let last;
for (let i = 0; i < 93; i++) { const f = (await z('me')).cats.filter(c => c.n.reduce((p, q) => p + q) >= 5).sort(() => Math.random() - .5).slice(0, 8).map(c => c.cat); assert.equal(f.length, 8); const g = (await z('start', { cats: f, names: ['1', '2', '3', '4'] })).game.id; for (const c of f) for (const level of LV) { add(await z('draw', { cat: c, level, gid: g, rid: rid() })); const q = await z('draw', { cat: c, level, gid: g, rid: rid(), swap: true }); if (q.s === 200) add(q); } last = await z('save', { gid: g, n: 40, teams: [] }); }
assert.equal(last.left, 0); ok('93 جولة: ' + seen.size + ' سؤال بدون ولا تكرار');
// حساب ورصيد من النظام القديم (بالأسئلة)
const v2 = await store.get('u/' + u.id), gg = { id: 'old1', cats: C8, done: ['0-100'], paid: true, swaps: 2, turn: 1, teams: T2 }; delete v2.games; delete v2.cur; await store.setJSON('u/' + u.id, { ...v2, v: 2, game: gg, lastDraw: { rid: 'x', h: v2.seen.slice(0, 6), gid: 'old1', cat: C8[0], level: 100 } });
await y('login', { user: 'أحمد', pass: 'newpass1' }); m = await y('me'); assert.equal(m.game.id, 'old1'); assert.equal(m.game.last.level, 100); assert.equal(m.games.length, 1); ok('الجولة المفتوحة قبل التحديث تبقى');
const old = await store.get('u/' + u.id); delete old.v; delete old.games; Object.assign(old, { quota: 80, used: 0, seen: '', game: { swaps: 2 }, pays: [{ at: 1, n: 80, price: '' }] }); await store.setJSON('u/' + u.id, old); await store.setJSON('settings', { contact: '123456789', packages: [{ n: 40, price: '' }] });
const L = await a('admin/list'), o = L.users.find(q => q.id === u.id); assert.equal(o.left, 2); assert.equal(o.pays[0].q, 80); assert.deepEqual(L.settings.packages.map(q => q.n), [10, 15, 20]); assert.equal(L.settings.contact, '123456789');
await y('login', { user: 'أحمد', pass: 'newpass1' }); seen.clear(); assert.equal((await play(y, C8)).left, 1); ok('الحساب القديم 80 سؤال صار جولتين');
ip = '9.9.9.9'; const g = agent(); let c; for (let i = 0; i < 13; i++) c = await g('login', { user: 'أحمد', pass: 'bad' + i }); assert.equal(c.s, 429);
for (let i = 0; i < 7; i++) c = await g('admin/login', { pass: 'bad' + i }); assert.equal(c.s, 429); ok('تخمين كلمات السر ينوكف');
let q = await a('admin/cats', { id: w.id }); assert.equal(q.cats.length, 122); const wv = (await a('admin/list')).users.find(e => e.id === w.id); assert.equal(wv.out, q.cats.filter(c => c.left < 5).length); assert.ok(wv.out > 0);
q = await a('admin/cats', {}); assert.equal(q.users, 2); assert.ok(q.cats.some(c => c.who === 'f' && c.out === 1)); const own = (await a('admin/seen', { id: u.id })).list, every = (await a('admin/seen', {})).list; assert.equal(own.length, 40); assert.ok(own.every(e => e.q && e.a)); assert.equal((await agent()('admin/seen', {})).s, 401);
await a('admin/remove', { id: u.id }); assert.equal((await a('admin/seen', {})).list.length, every.length); ok('حالة الفئات، وملف الي طلع يبقى حتى بعد حذف الحساب'); assert.equal((await a('admin/list')).users.length, 1); pw = 'other-password'; assert.equal((await a('admin/list')).s, 401); pw = ''; assert.equal((await a('admin/list')).s, 503); ok('الحذف وتغيير كلمة سر الأدمن');
