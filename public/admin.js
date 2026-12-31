'use strict';
const adm = document.getElementById('adm'), dlg = document.getElementById('dlg'), dform = document.getElementById('dform');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let D = null, find = '';
async function api(path, body) {
  let r, d;
  try { r = await fetch('/api/admin/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); d = await r.json(); }
  catch (e) { throw Error('ماكو اتصال بالنت.'); }
  if (!r.ok) throw Object.assign(Error(d.error), { code: d.code });
  return d;
}
const date = t => t ? new Date(t * 1000).toLocaleDateString('ar-IQ-u-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }) : 'بعد ما دخل';
// رقم محلي عراقي أو سوري أو تركي يتحول لرقم دولي حتى ينفتح واتساب
const intl = p => { let d = String(p).replace(/\D/g, ''); if (String(p).startsWith('+')) return d; if (d.startsWith('00')) return d.slice(2); if (/^07\d{9}$/.test(d)) return '964' + d.slice(1); if (/^05\d{9}$/.test(d)) return '90' + d.slice(1); if (/^09\d{8}$/.test(d)) return '963' + d.slice(1); return d.startsWith('0') ? '' : d; };
const waLink = (phone, t) => `https://wa.me/${intl(phone)}?text=${encodeURIComponent(t)}`;
// كلمة سر سهلة القراءة: بدون أحرف تتشابه
const newPass = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');

function login(msg = '') {
  D = null; adm.innerHTML = `<header class="top"><h1>إدارة راس براس</h1></header><section class="lg"><form id="lf"><label>كلمة سر الأدمن<input id="ap" type="password" autocomplete="current-password" autocapitalize="none" dir="ltr" required></label><button type="button" id="eye">أظهر كلمة السر</button><p class="err" role="alert">${esc(msg)}</p><button class="red">دخول</button></form></section>`;
  document.getElementById('lf').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('.red'); b.disabled = true; try { await api('login', { pass: document.getElementById('ap').value }); await load(); } catch (x) { login(x.message); } };
  document.getElementById('eye').onclick = e => { const i = document.getElementById('ap'), t = i.type === 'password'; i.type = t ? 'text' : 'password'; e.target.textContent = t ? 'أخفي كلمة السر' : 'أظهر كلمة السر'; i.focus(); };
  document.getElementById('ap').focus();
}
async function load() { try { D = await api('list'); draw(); } catch (e) { login(e.code === 'login' ? '' : e.message); } }
const jw = n => n > 2 && n < 11 ? 'جولات' : 'جولة';
const rounds = n => n === 1 ? 'جولة وحدة' : n === 2 ? 'جولتين' : n + ' ' + jw(n);
function rows() {
  const f = find.trim().toLowerCase(), l = D.users.filter(u => !f || [u.name, u.user, u.phone, u.note].some(x => String(x).toLowerCase().includes(f)));
  return l.length ? `<ul class="users">${l.map(u => `<li><div><h2>${esc(u.name)}</h2><p>اسم المستخدم: <bdi>${esc(u.user)}</bdi></p><p>الموبايل: <bdi dir="ltr">${esc(u.phone) || 'ما مكتوب'}</bdi></p>${u.note ? `<p>${esc(u.note)}</p>` : ''}</div>
<div><p class="st ${!u.open || !u.left ? 'off' : 'ok'}">${!u.open ? 'مقفول' : !u.left ? 'خلصت جولاته' : 'مفتوح'}</p><div class="meter"><i style="width:${u.quota ? u.left / u.quota * 100 : 0}%"></i></div><p>باقي ${rounds(u.left)} من ${u.quota}</p><p>${u.online ? 'مسجل على: ' + esc(u.device) : 'مو مسجل على أي جهاز'}، آخر استعمال: ${date(u.last)}</p>${u.out || u.low ? `<p class="st ${u.out ? 'off' : ''}">الفئات: ${[u.out ? u.out + ' خلصت' : '', u.low ? u.low + ' قربت تخلص' : ''].filter(Boolean).join('، ')}</p>` : ''}</div>
<div class="acts" data-id="${u.id}"><button class="red" data-d="renew">تجديد</button><button data-d="cats">فئاته</button><button data-d="edit">تعديل</button><button data-d="toggle">${u.open ? 'قفل' : 'فتح'}</button><button data-d="more">المزيد</button></div></li>`).join('')}</ul>` : `<p>${D.users.length ? 'ماكو عميل بهذا البحث.' : 'بعد ما عندك عملاء. اضغط «حساب جديد» وافتح أول حساب.'}</p>`;
}
function draw() {
  adm.innerHTML = `<header class="top"><h1>إدارة راس براس</h1><div><button data-d="cats">حالة الفئات</button><button data-d="settings">الأسعار والواتساب</button><button data-d="logout">خروج</button></div></header><section><div class="bar"><input id="find" type="search" placeholder="ابحث بالاسم أو الموبايل" aria-label="بحث" value="${esc(find)}"><button class="red" data-d="create">حساب جديد</button></div><p class="sum">${D.users.length} عميل، منهم ${D.users.filter(u => u.open && u.left).length} اشتراكهم شغال</p><div id="rows">${rows()}</div></section>`;
}
adm.addEventListener('input', e => { if (e.target.id === 'find') { find = e.target.value; document.getElementById('rows').innerHTML = rows(); } });

/* نافذة: عنوان وحقول وزر حفظ */
function open(title, body, okText, ok, red = true) {
  dform.innerHTML = `<h2>${title}</h2>${body}<p class="err" role="alert" id="derr"></p><div class="end2">${okText ? `<button id="dok" class="${red ? 'red' : ''}">${okText}</button>` : ''}<button type="button" id="dno">${okText ? 'إلغاء' : 'تمام'}</button></div>`;
  document.getElementById('dno').onclick = () => dlg.close();
  dform.onsubmit = async e => { e.preventDefault(); if (!okText) return dlg.close(); const b = document.getElementById('dok'); b.disabled = true; try { await ok(Object.fromEntries(new FormData(dform))); } catch (x) { if (x.code === 'login') { dlg.close(); return login('خلصت الجلسة، ادخل من جديد.'); } document.getElementById('derr').textContent = x.message; b.disabled = false; } };
  if (!dlg.open) dlg.showModal();
}
const put = u => { const i = D.users.findIndex(x => x.id === u.id); if (i < 0) D.users.unshift(u); else D.users[i] = u; draw(); };
const packs = () => `<div><label>عدد الجولات<input name="n" id="pn" inputmode="numeric" required value="${D.settings.packages[0]?.n || 10}"></label><div class="seg" style="margin-top:8px">${D.settings.packages.map(p => `<button type="button" data-n="${p.n}" data-p="${esc(p.price)}">${p.n}</button>`).join('')}</div></div><label>المبلغ الي دفعه (اختياري)<input name="price" id="pp" maxlength="30" value="${esc(D.settings.packages[0]?.price)}"></label>`;
dform.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { document.getElementById('pn').value = b.dataset.n; document.getElementById('pp').value = b.dataset.p; } if (e.target.id === 'gen') document.getElementById('dp').value = newPass(); });
const passField = (label, v, req) => `<div><label>${label}<input name="pass" id="dp" dir="ltr" autocomplete="off" maxlength="60" value="${v}" ${req ? 'required' : ''}></label><button type="button" id="gen" style="margin-top:8px">ولّد كلمة سر</button></div>`;
const card = (u, pass) => { const t = `أهلاً ${u.name}، هذا حسابك بلعبة راس براس:\n${location.origin}\nاسم المستخدم: ${u.user}\nكلمة السر: ${pass}\nعدد الجولات: ${u.left} (كل جولة 8 فئات و40 سؤال)\nالحساب يشتغل على جهاز واحد.`; open('الحساب جاهز', `<p>انسخ المعلومات هسه، لأن كلمة السر ما تنعرض مرة ثانية.</p><pre id="ct">${esc(t)}</pre><div class="end2"><button type="button" id="cp">نسخ</button><a class="btn" target="_blank" rel="noopener" href="${waLink(u.phone, t)}">إرسال واتساب</a></div>`, '', null); document.getElementById('cp').onclick = async e => { try { await navigator.clipboard.writeText(t); e.target.textContent = 'انتسخ'; } catch (x) { getSelection().selectAllChildren(document.getElementById('ct')); } }; };

// ملف نصي مرتب حسب الفئة، ينفتح بأي جهاز
async function saveSeen(u) {
  const { list } = await api('seen', { id: u?.id }), by = new Map(); for (const x of list) by.set(x.cat, [...(by.get(x.cat) || []), x]);
  const t = `راس براس: الأسئلة الي طلعت ${u ? 'عند ' + u.name : 'عند كل العملاء'}\n${list.length} سؤال من ${D.total}، ${date(Date.now() / 1000)}\n` + [...by].map(([c, l]) => `\n===== ${c} (${l.length}) =====\n` + l.map(x => `${x.level} | ${x.q} | ${x.a}${x.file ? ' | ' + x.file : ''}`).join('\n') + '\n').join('');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })); a.download = `ras-bras-${u ? u.user : 'all'}-${new Date().toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// يقرأ الملف الي نزل من saveSeen بموقع ثاني، ويضيفه لسجل هذا العميل
async function loadSeen(u, file) {
  const list = []; let cat = '';
  for (const r of (await file.text()).replace(/^\ufeff/, '').split(/\r?\n/)) { const h = r.match(/^===== (.+) \(\d+\) =====$/); if (h) { cat = h[1]; continue; } const p = r.split(' | '); if (cat && /^\d+$/.test(p[0]) && p.length > 2) list.push([cat, p[1], p[2], p[3] || '']); }
  if (!list.length) throw Error('هذا مو ملف الأسئلة الي طلعت.');
  let added = 0, miss = 0, d; for (let i = 0; i < list.length; i += 400) { d = await api('addseen', { id: u.id, list: list.slice(i, i + 400) }); added += d.added; miss += d.miss; }
  put(d.u); return `انضاف ${added} سؤال من ${list.length}، وما راح يطلعون لهذا العميل.${miss ? ` و${miss} ما انعرفوا.` : ''}`;
}
const ACT = {
  async cats(u) {
    open(u ? `فئات ${esc(u.name)}` : 'حالة الفئات', '<p>لحظة...</p>', '', null);
    let d; try { d = await api('cats', { id: u?.id }); } catch (e) { dlg.close(); return e.code === 'login' ? login('خلصت الجلسة، ادخل من جديد.') : alert(e.message); }
    const st = c => c.left < 5 ? ['off', 'خلصت'] : c.left < 15 ? ['low', 'قربت تخلص'] : ['ok', ''], bad = d.cats.filter(c => c.left < 15).length;
    open(u ? `فئات ${esc(u.name)}` : 'حالة الفئات', `<p>${u ? 'الرقم هو الأسئلة الجديدة الباقية لهذا العميل بكل فئة. الجولة تاخذ 5 من كل فئة.' : d.users ? 'الرقم هو الباقي عند أكثر عميل مستهلك الفئة. باقي العملاء عندهم أكثر أو مثله.' : 'بعد ما عندك عملاء.'}</p><p class="st ${bad ? 'off' : 'ok'}">${bad ? `${bad} فئة تحتاج أسئلة جديدة` : 'كل الفئات بيها أسئلة كافية'}</p><button type="button" id="dl">نزّل ملف الأسئلة الي طلعت</button>${u ? '<label>انقل الي طلعله من موقع ثاني (ارفع الملف الي نزّلته من هناك)<input type="file" id="ul" accept=".txt"></label><p class="st ok" role="status" id="um"></p>' : ''}<ul class="cl">${[...d.cats].sort((a, b) => a.left - b.left).map(c => { const [k, t] = st(c); return `<li><span>${c.cat}${!u && c.who && c.left < c.total ? `<small>${esc(c.who)}${c.out ? `، خلصت عند ${c.out}` : ''}</small>` : ''}</span><span class="st ${k}">${t}</span><b>${c.left} من ${c.total}</b><div class="meter ${k}"><i style="width:${c.left / c.total * 100}%"></i></div></li>`; }).join('')}</ul>`, '', null);
    document.getElementById('dl').onclick = async e => { const b = e.target; b.disabled = true; try { await saveSeen(u); } catch (x) { document.getElementById('derr').textContent = x.message; } b.disabled = false; };
    if (u) document.getElementById('ul').onchange = async e => { const i = e.target, f = i.files[0]; if (!f) return; i.disabled = true; document.getElementById('derr').textContent = ''; try { document.getElementById('um').textContent = await loadSeen(u, f); } catch (x) { document.getElementById('derr').textContent = x.message; } i.disabled = false; i.value = ''; };
    dlg.scrollTop = 0;
  },
  create() { open('حساب جديد', `<label>اسم العميل<input name="name" maxlength="60" required></label><label>رقم الموبايل<input name="phone" dir="ltr" inputmode="tel" maxlength="24" required></label><label>اسم المستخدم (للدخول)<input name="user" autocapitalize="none" autocomplete="off" minlength="3" maxlength="30" required></label>${passField('كلمة السر', newPass(), true)}${packs()}<label>ملاحظة (اختياري)<textarea name="note" rows="2" maxlength="300"></textarea></label>`, 'افتح الحساب', async f => { const u = await api('create', f); put(u); card(u, f.pass); }); },
  renew(u) { open(`تجديد ${esc(u.name)}`, `<p>باقي له ${rounds(u.left)}. الجولات الجديدة تنضاف عليها، وأسئلتها كلها ما طلعتله قبل. إذا الحساب مقفول ينفتح.</p>${packs()}`, 'جدد الاشتراك', async f => { put(await api('renew', { id: u.id, ...f })); dlg.close(); }); },
  edit(u) { open('تعديل الحساب', `<p>اسم المستخدم: <b>${esc(u.user)}</b></p><label>اسم العميل<input name="name" maxlength="60" required value="${esc(u.name)}"></label><label>رقم الموبايل<input name="phone" dir="ltr" inputmode="tel" maxlength="24" value="${esc(u.phone)}"></label><label>ملاحظة<textarea name="note" rows="2" maxlength="300">${esc(u.note)}</textarea></label>${passField('كلمة سر جديدة (اتركها فارغة إذا ما تريد تغيرها)', '', false)}`, 'حفظ', async f => { const n = await api('update', { id: u.id, ...f }); put(n); f.pass ? card(n, f.pass) : dlg.close(); }); },
  toggle(u) { open(u.open ? `تقفل حساب ${esc(u.name)}؟` : `تفتح حساب ${esc(u.name)}؟`, `<p>${u.open ? 'يطلع من جهازه وما يكدر يدخل لحد ما تفتحه. جولاته الباقية تبقى محفوظة.' : `يكدر يدخل ويكمل. باقي له ${rounds(u.left)}.`}</p>`, u.open ? 'قفل الحساب' : 'فتح الحساب', async () => { put(await api('update', { id: u.id, open: !u.open })); dlg.close(); }); },
  more(u) {
    open(esc(u.name), `<p>انفتح الحساب: ${date(u.created)}. طلعله ${u.seen} سؤال من ${D.total}.</p><div><b>الاشتراكات</b>${u.pays.map(p => `<p>${date(p.at)}: ${p.q ? p.q + ' سؤال' : rounds(p.n)}${p.price ? '، ' + esc(p.price) : ''}</p>`).join('')}</div><div class="end2"><button type="button" id="mk" ${u.online ? '' : 'disabled'}>طلّعه من جهازه</button><button type="button" id="mc" ${u.left ? '' : 'disabled'}>امسح جولاته الباقية</button><button type="button" id="mr">احذف الحساب</button></div>`, '', null);
    document.getElementById('mk').onclick = () => open(`تطلّع ${esc(u.name)} من جهازه؟`, '<p>يكدر يدخل مرة ثانية باسمه وكلمة السر.</p>', 'طلّعه', async () => { put(await api('kick', { id: u.id })); dlg.close(); });
    document.getElementById('mc').onclick = () => open('تمسح جولاته الباقية؟', `<p>باقي عند ${esc(u.name)} ${rounds(u.left)}، وتصير صفر، وجولاته المحفوظة الي ما خلصت تنمسح. بعدها تكدر تجددله بأسئلة مختلفة عن الي طلعتله.</p>`, 'امسح الباقي', async () => { put(await api('clear', { id: u.id })); dlg.close(); });
    document.getElementById('mr').onclick = () => open(`تحذف حساب ${esc(u.name)}؟`, '<p>تنحذف معلوماته واشتراكاته وسجل أسئلته، وما ترجع. إذا تريد توقفه بس، استعمل «قفل».</p>', 'احذف نهائياً', async () => { await api('remove', { id: u.id }); D.users = D.users.filter(x => x.id !== u.id); draw(); dlg.close(); });
  },
  settings() { const p = [...D.settings.packages, ...Array(Math.max(0, 4 - D.settings.packages.length)).fill({ n: '', price: '' })]; open('الأسعار والواتساب', `<p>هذي تطلع للناس بصفحة الدخول. السعر الفارغ ما يطلع، وعدد الجولات الفارغ ينحذف سطره.</p>${p.map((x, i) => `<div class="two2"><label>عدد الجولات<input name="n${i}" inputmode="numeric" value="${x.n}"></label><label>السعر<input name="p${i}" maxlength="30" value="${esc(x.price)}"></label></div>`).join('')}<label>رقم الواتساب مع رمز الدولة<input name="contact" dir="ltr" inputmode="tel" required value="${esc(D.settings.contact)}"></label>`, 'حفظ', async f => { D.settings = await api('settings', { contact: f.contact, packages: p.map((_, i) => ({ n: f['n' + i], price: f['p' + i] })).filter(x => x.n.trim()) }); draw(); dlg.close(); }); },
  async logout() { try { await api('logout', {}); } catch (e) {} login(); }
};
adm.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const id = b.closest('[data-id]')?.dataset.id; ACT[b.dataset.d](id && D.users.find(u => u.id === id)); });
load();
