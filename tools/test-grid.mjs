// يفحص كل شبكات خريطة الحروف: الاسم بمكانه، ومرة وحدة بس، وماكو اسم ثاني من نفس الفئة
import DB from '../server/db.mjs';
import assert from 'node:assert/strict';
const flat = s => s.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ /g, '');
const count = (g, w) => { let n = 0; for (let r = 0; r < g.length; r++) for (let c = 0; c < g.length; c++) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if ((a || b) && [...w].every((x, i) => g[r + a * i]?.[c + b * i] === x)) n++; return n; };
let n = 0;
for (const c of DB) { const all = Object.values(c.q).flat(), names = all.map(x => flat(x.a)); for (const x of all) if (x.t === 'grid') {
  n++; const [r, k, a, b] = x.at, w = x.a.replace(/ /g, ''), g = x.g.map(flat), f = flat(x.a);
  assert.equal([...w].map((_, i) => x.g[r + a * i][k + b * i]).join(''), w); assert.equal(count(g, f), 1, x.a); assert.ok(x.g.every(s => [...s].length === x.g.length));
  for (const o of names) if (o !== f && !f.includes(o) && !f.includes([...o].reverse().join(''))) assert.equal(count(g, o), 0, x.a + ' / ' + o);
  assert.equal(new Set(x.options).size, 4); assert.ok(x.options.includes(x.a));
} }
assert.equal(n, 400); console.log('✓', n, 'شبكة سليمة');
