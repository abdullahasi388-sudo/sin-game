// يولد صور SVG للأعلام والخرائط والجوازات والألغاز الصورية، ويكتب q13.txt
// يحتاج الحزم: @twemoji/svg world-atlas topojson-client d3-geo   (NODE_PATH)
const fs = require('fs'), path = require('path'), out = p => path.join(__dirname, '../public', p);
const tw = path.dirname(require.resolve('@twemoji/svg/package.json'));
const topo = require('topojson-client'), g = require('d3-geo'), W = require('world-atlas/countries-50m.json');
const C = {}, N = {}; for (const l of fs.readFileSync(__dirname + '/countries.txt', 'utf8').trim().split('\n')) { const [c, n, a, al] = l.split('|'); C[c] = { n, a, al }; N[n] = a; }
let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const code = e => { let c = [...e].map(x => x.codePointAt(0).toString(16)); if (!c.includes('200d')) c = c.filter(x => x !== 'fe0f'); return c.join('-'); };
let uid = 0;
const emo = e => { const f = `${tw}/${code(e)}.svg`; if (!fs.existsSync(f)) throw Error('إيموجي ' + e + ' ' + code(e)); const k = 'z' + uid++; return fs.readFileSync(f, 'utf8').replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/id="([^"]+)"/g, `id="${k}$1"`).replace(/url\(#/g, `url(#${k}`).replace(/href="#/g, `href="#${k}`); };
const at = (e, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s / 36})">${emo(e)}</g>`;
const svg = (w, h, b, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}${b}</svg>`;
const list0 = s => s.trim().split(/\s+/);
const T = []; let dir, k;
const cat = (n, d, head) => { T.push('@' + n, ...(head ? [head] : [])); dir = d; k = 0; if (d) fs.mkdirSync(out('pics/' + d), { recursive: true }); };
// رقم الملف ثابت لكل دولة لأنه مفتاح السؤال. الدول الجديدة تنضاف بآخر السطر حتى ما تتغير أرقام القديمة
const NO = { flags: list0(`iq sa tr us jp br ca gb fr de it es ps eg kr cn ki sc ma mz bt md gr ch se no pt ar in au mx za jo kw hr is np lk al kg ge et ee kh vu nr gy am`), maps: list0(`it eg sa us au br in iq tr fr es ca cn ru jp ir dz ly gb de ar mx se gr ye om sd pk ma ua za pl mg mz kz co et mm uz py bf cf gy la tj lv mw sk`), pass: list0(`eg sa us gb fr tr jp de it es br cn ru ca in jo kr gr ch pt nl se ar ma th pl fi ir ua dk hr vn hu is ge am et kh al lk ee lv lt si`) };
const put = (s, line, id) => { if (k && k % 8 === 0) T.push('#'); k++; const no = typeof id === 'number' ? id : id ? NO[dir].indexOf(id) + 1 : k; if (id) { if (!no) throw Error('رقم ' + id); line = `{n:${no}}` + line; } if (s) fs.writeFileSync(out(`pics/${dir}/${String(no).padStart(2, '0')}.svg`), s); T.push(line); };
const list = s => s.trim().split(/\s+/);

/* أعلام */
cat('أعلام', 'flags', '!pic flags علم أي دولة هذا؟');
for (const c of list(`iq sa tr us jp br ca gb  fr de it es ps eg kr cn  se no pt hr is ar au za  al lk np ge et ee kh bt  ki sc mz kg vu nr gy am`)) {
  const e = String.fromCodePoint(...[...c].map(x => 0x1F1E6 + x.charCodeAt(0) - 97));
  put(svg(720, 520, at(e, 0, -100, 720)), `|${C[c].a}|${C[c].al}`, c);
}
/* خرائط */
const F = topo.feature(W, W.objects.countries).features;
cat('خرائط', 'maps', '!pic maps ما الدولة الملوّنة بالأحمر؟');
for (const c of list(`it eg sa us au br in iq  tr fr es ca cn ru jp ir  dz ly om pk ma ua za mg  pl kz co et mz mm uz py  bf cf gy la tj lv mw sk`)) {
  const f = F.find(x => x.id === C[c].n); if (!f) throw Error('خريطة ' + c);
  let main = f; if (f.geometry.type === 'MultiPolygon') { const ps = f.geometry.coordinates.map(p => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: p } })); main = ps.sort((a, b) => g.geoArea(b) - g.geoArea(a))[0]; if (['jp', 'gb', 'gr'].includes(c)) main = f; }
  const ce = g.geoCentroid(main), wide = ['ru', 'ca', 'us', 'cn'].includes(c) ? 60 : 150;
  const pr = g.geoAzimuthalEqualArea().rotate([-ce[0], -ce[1]]).fitExtent([[wide * 1.35, wide], [720 - wide * 1.35, 520 - wide]], main).clipExtent([[-5, -5], [725, 525]]).precision(.5), P = g.geoPath(pr).digits(0);
  const near = F.map(x => { const d = P(x); return d ? `<path d="${d}" fill="${x === f ? '#d42b48' : '#f4ead2'}"/>` : ''; }).join('');
  put(svg(720, 520, `<g stroke="#8a7f68" stroke-width="1.2" stroke-linejoin="round">${near}</g>`, '#a9dbe3'), `|${C[c].a}|${C[c].al}`, c);
}
/* جوازات: غلاف مرسوم بلون الجواز وكتابته */
cat('جوازات', 'pass', '!pic pass جواز سفر أي دولة هذا؟');
const PS = `eg|#17402a|جمهورية ... العربية;جواز سفر
sa|#0f5132|المملكة العربية ...;جواز سفر
us|#1b2a4e|PASSPORT;United States of ...
gb|#14213d|United Kingdom of ...;PASSPORT
fr|#6b1a2a|UNION EUROPÉENNE;RÉPUBLIQUE ...;PASSEPORT
tr|#7b1f2b|... CUMHURİYETİ;PASAPORT
jp|#8b1c2c|日本国;旅券
de|#6b1a2a|EUROPÄISCHE UNION;BUNDESREPUBLIK ...;REISEPASS
it|#6b1a2a|UNIONE EUROPEA;REPUBBLICA ...;PASSAPORTO
es|#6b1a2a|UNIÓN EUROPEA;REINO DE ...;PASAPORTE
br|#1c2f5e|REPÚBLICA FEDERATIVA;DO ...;PASSAPORTE
cn|#7a1722|中华人民共和国;护照
ru|#7a1f2a|РОССИЙСКАЯ ФЕДЕРАЦИЯ;ПАСПОРТ
ca|#16243f|PASSPORT;PASSEPORT
in|#16243f|भारत गणराज्य;पासपोर्ट;REPUBLIC OF ...
jo|#13294b|المملكة ... الهاشمية;جواز سفر
kr|#1c2f4e|대한민국;여권
gr|#6b1a2a|ΕΥΡΩΠΑΪΚΗ ΕΝΩΣΗ;ΕΛΛΗΝΙΚΗ ΔΗΜΟΚΡΑΤΙΑ;ΔΙΑΒΑΤΗΡΙΟ
ch|#c8202f|Schweizer Pass;Passeport suisse;Passaporto svizzero
pt|#6b1a2a|UNIÃO EUROPEIA;PASSAPORTE
nl|#6b1a2a|EUROPESE UNIE;KONINKRIJK DER ...;PASPOORT
se|#6b1a2a|EUROPEISKA UNIONEN;PASS
ar|#1b2a4e|REPÚBLICA ...;MERCOSUR;PASAPORTE
ma|#17402a|المملكة ...;ⵜⴰⴳⵍⴷⵉⵜ;جواز سفر
th|#6e1b2b|ประเทศไทย;หนังสือเดินทาง
pl|#6b1a2a|UNIA EUROPEJSKA;RZECZPOSPOLITA ...;PASZPORT
fi|#6b1a2a|EUROOPAN UNIONI;PASSI • PASS
dk|#6b1a2a|DEN EUROPÆISKE UNION;PAS
hr|#1b2a4e|EUROPSKA UNIJA;REPUBLIKA ...;PUTOVNICA
vn|#17402a|CỘNG HÒA XÃ HỘI CHỦ NGHĨA;HỘ CHIẾU
hu|#6b1a2a|EURÓPAI UNIÓ;ÚTLEVÉL
is|#1b2f5e|ÍSLAND;VEGABRÉF
ge|#6b1a2a|საქართველო;პასპორტი
am|#1b2a4e|ՀԱՅԱՍՏԱՆ;ԱՆՁՆԱԳԻՐ
et|#5a2130|ኢትዮጵያ;ፓስፖርት
kh|#6b1a2a|ព្រះរាជាណាចក្រ;លិខិតឆ្លងដែន
ee|#6b1a2a|EUROOPA LIIT;... VABARIIK;PASS
lv|#6b1a2a|EIROPAS SAVIENĪBA;... REPUBLIKA;PASE
lt|#6b1a2a|EUROPOS SĄJUNGA;... RESPUBLIKA;PASAS
si|#6b1a2a|EVROPSKA UNIJA;REPUBLIKA ...;POTNI LIST`;
for (const r of PS.replace(/#(?=[a-z]{2}\|)/g, '').split('\n')) {
  const [c, col, t] = r.split('|'), L = t.split(';');
  put(svg(520, 720, `<rect x="30" y="20" width="460" height="680" rx="26" fill="${col}"/><rect x="30" y="20" width="26" height="680" fill="#000" opacity=".22"/><g fill="none" stroke="#d9b95b" stroke-width="7"><circle cx="265" cy="360" r="92"/><path d="M173 360h184M265 268v184M195 305q70 34 140 0M195 415q70-34 140 0"/><ellipse cx="265" cy="360" rx="42" ry="92"/><rect x="225" y="622" width="80" height="44" rx="6"/><circle cx="265" cy="644" r="12"/></g><g fill="#e6cc7a" font-family="Tahoma,Arial,sans-serif" font-weight="700" text-anchor="middle">${L.map((x, i) => `<text x="268" y="${i === L.length - 1 ? 560 : 120 + i * 60}" ${/[؀-ۿ]/.test(x) ? 'direction="rtl" ' : ''}font-size="${x.length > 20 ? 25 : x.length > 13 ? 32 : 42}">${x}</text>`).join('')}</g>`), `|${C[c].a}|${C[c].al}`, c);
}
/* خمن الصورة */
/* لون الصورة */
cat('لون الصورة', 'gray', '!pic gray ما اللون؟'); // أول رقم بالسطر رقم الملف
const Q = `1|🍌|ما لون الموز الناضج؟|أصفر
2|🍓|ما لون الفراولة الناضجة؟|أحمر
3|🥕|ما لون الجزر المعروف؟|برتقالي
4|🐸|ما لون الضفدع في الرسوم عادةً؟|أخضر
5|🍆|ما لون قشرة الباذنجان؟|بنفسجي
6|🐘|ما لون الفيل الحقيقي؟|رمادي
7|🚒|ما لون سيارة الإطفاء المعتاد؟|أحمر
8|🐧|ما لون بطن البطريق؟|أبيض
9|🧽|ما لون الشخصية الكرتونية سبونج بوب؟|أصفر
10|⭐|ما لون «باتريك» نجم البحر صديق سبونج بوب؟|وردي
11|🍄|ما لون ملابس ماريو العليا، القميص والقبعة؟|أحمر
12|👨|ما لون ملابس لويجي شقيق ماريو؟|أخضر
13|🥝|ما لون لب الكيوي الشائع؟|أخضر
14|🦩|ما لون طائر الفلامنغو؟|وردي
15|🚕|ما لون تاكسي نيويورك الشهير؟|أصفر
16|🐼|ما لون أذني الباندا؟|أسود
17|👕|ما لون قميص منتخب هولندا الأساسي؟|برتقالي
18|👕|ما لون قميص منتخب إيطاليا الأساسي؟|أزرق
20|👕|ما لون قميص بوروسيا دورتموند الأساسي مع الأسود؟|أصفر
39|✈️|ما اللون الحقيقي لـ«الصندوق الأسود»؟|برتقالي
22|🐱|ما لون القط الكرتوني غارفيلد؟|برتقالي
25|👕|ما لون قميص المتصدر في سباق فرنسا للدراجات؟|أصفر
29|🎱|ما لون الكرة رقم 8 في البلياردو؟|أسود
32|🚪|ما لون باب 10 داوننغ ستريت مقر رئيس وزراء بريطانيا؟|أسود
33|🩸|ما لون دم الأخطبوط؟|أزرق
34|🐻‍❄️|ما لون جلد الدب القطبي تحت الفرو؟|أسود
35|🌅|ما لون غروب الشمس على المريخ؟|أزرق
40|🦒|ما لون لسان الزرافة الغالب؟|أسود
27|👕|ما لون قميص نادي فيورنتينا الإيطالي؟|بنفسجي
31|📕|ما لون الدليل السياحي «ميشلان» الشهير؟|أحمر
41|🎱|ما لون الكرة رقم 1 في البلياردو؟|أصفر
42|🔥|ما لون لهب النار إذا احترق فيها النحاس؟|أخضر
36|🥚|ما لون بيض طائر الإيمو؟|أخضر
37|🦛|ما لون إفراز فرس النهر المسمى «العرق الدموي»؟|أحمر
38|👕|ما لون قميص أفضل متسلق جبال في سباق فرنسا، مع نقاط حمراء؟|أبيض
43|🔥|ما لون اللهب الذي يعطيه عنصر البوتاسيوم؟|بنفسجي
44|🎱|ما لون الكرة رقم 4 في البلياردو؟|بنفسجي
45|🚴|ما لون قميص أفضل متسابق شاب في سباق فرنسا للدراجات؟|أبيض
46|🚴|ما لون قميص متصدر سباق إيطاليا للدراجات «الجيرو»؟|وردي
47|🎱|ما لون الكرة التي تساوي خمس نقاط في السنوكر؟|أزرق`;
const CO = { 'أصفر': 'صفراء،Yellow،لون أصفر', 'أحمر': 'حمراء،Red،لون أحمر', 'برتقالي': 'برتقالية،Orange،لون برتقالي', 'أخضر': 'خضراء،Green،لون أخضر', 'بنفسجي': 'أرجواني،Purple،لون بنفسجي', 'رمادي': 'رصاصي،Gray،لون رمادي', 'أبيض': 'بيضاء،White،لون أبيض', 'أسود': 'سوداء،Black،لون أسود', 'وردي': 'زهري،Pink،لون وردي', 'أزرق': 'زرقاء،Blue،لون أزرق' };
for (const r of Q.split('\n')) { const [no, e, q, a] = r.split('|'); put(svg(420, 420, `<filter id="g"><feColorMatrix type="saturate" values="0"/></filter><g filter="url(#g)">${at(e, 40, 40, 340)}</g>`, '#e9e9e9'), `${q}|${a}|${CO[a]}`, +no); }
/* ركز شوي: عدّ رمز بين أشباهه، رمز واحد مختلف، رمز بلا توأم، ورقم بين أرقام تشبهه */
cat('ركز شوي', 'focus2');
seed = 2027;
const opt = (n, hi) => { const s = new Set(); while (s.size < 3) { const v = Math.max(1, n + rnd(7) - 3); if (v !== n && (!hi || v <= hi)) s.add(v); } return [...s].join('|'); };
const COUNT = [['🍎', '🍅', 'تفاحة'], ['🐶', '🐻', 'وجه كلب'], ['⚽', '🏐', 'كرة قدم'], ['🌹', '🌷', 'وردة جوري'], ['🐟', '🐠', 'سمكة زرقاء'], ['🍋', '🍌', 'ليمونة'], ['😃', '😄', 'وجه عيونه مفتوحة'], ['🐺', '🦝', 'وجه ذئب'], ['🚕', '🚖', 'تاكسي مصور من الجنب'], ['🕐', '🕑', 'ساعة تشير إلى الواحدة']];
const PAIR = [['😀', '😃'], ['🐥', '🐤'], ['🌕', '🌝'], ['😺', '😸'], ['🌗', '🌓'], ['🔒', '🔓'], ['🕐', '🕑'], ['🕒', '🕘'], ['😐', '😑'], ['🙍', '🙎']];
const TWIN = [...'🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🐺🐗🐴🦄🐝🐛🦋🐌🐞🐜🦂🐢🐍🦎🐙🦑🦐🦀🐡'], DIG = [['6', '9', '8'], ['8', '3', '6'], ['O', 'Q', 'C'], ['M', 'N', 'W']];
for (let l = 0; l < 5; l++) for (let i = 0; i < 8; i++) {
  const s = 84, defs = {}, W0 = [8, 9, 11, 12, 14][l], H0 = [5, 6, 7, 8, 10][l];
  const cell = (e, x, y, turn = 0) => { defs[e] ??= 'e' + Object.keys(defs).length; return `<use href="#${defs[e]}" x="${x * s + 10}" y="${y * s + 10}"${turn ? ` transform="rotate(${turn} ${x * s + 42} ${y * s + 42})"` : ''}/>`; };
  const wrap = (w, h, b) => svg(w * s + 4, h * s + 4, `<defs>${Object.entries(defs).map(([e, d]) => `<g id="${d}"><g transform="scale(1.8)">${emo(e)}</g></g>`).join('')}</defs>${b}`, '#ffffff');
  const at2 = (w, f) => (e, j) => f(e, j % w, Math.floor(j / w)), kind = i % 4, row = i < 4;
  if (kind === 0) {
    const [a, b, name] = COUNT[(l * 2 + i / 4) % COUNT.length], n = Math.round(W0 * H0 * (.28 + rnd(10) / 100)), cells = shuf([...Array(n).fill(a), ...Array(W0 * H0 - n).fill(b)]);
    put(wrap(W0, H0, cells.map(at2(W0, (e, x, y) => cell(e, x, y, a === '🕐' ? 0 : l * 8 * (rnd(3) - 1)))).join('')), `{pic:focus2}كم ${name} في الصورة؟|${n}|${opt(n)}|=${n}`);
  } else if (kind === 1) {
    const HI = H0, WI = W0, [a, b] = PAIR[(l * 2 + (i - 1) / 4) % PAIR.length], p = rnd(W0 * H0), ans = row ? Math.floor(p / W0) + 1 : p % W0 + 1;
    put(wrap(W0, H0, Array(W0 * H0).fill(a).map((e, j) => j === p ? b : e).map(at2(W0, (e, x, y) => cell(e, x, y))).join('')), `{pic:focus2}رمز واحد مختلف! في أي ${row ? 'صف من الأعلى' : 'عمود من اليسار'}؟|${ans}|${opt(ans, row ? HI : WI)}|=${ans}`);
  } else if (kind === 2) {
    const [w, h] = [[5, 3], [7, 3], [7, 5], [9, 5], [9, 7]][l], t = shuf([...TWIN]).slice(0, (w * h + 1) / 2), solo = t[0], cells = shuf([solo, ...t.slice(1), ...t.slice(1)]), p = cells.indexOf(solo), ans = row ? Math.floor(p / w) + 1 : p % w + 1, HI = Math.max(h, 4), WI = w;
    put(wrap(w, h, cells.map(at2(w, (e, x, y) => cell(e, x, y))).join('')), `{pic:focus2}كل حيوان له توأم إلا واحداً! في أي ${row ? 'صف من الأعلى' : 'عمود من اليسار'}؟|${ans}|${opt(ans, row ? HI : WI)}|=${ans}`);
  } else {
    const [a, b, c] = DIG[(l + (i - 3) / 4) % DIG.length], n = Math.round(W0 * H0 * (.2 + rnd(8) / 100)), cells = shuf([...Array(n).fill(a), ...Array.from({ length: W0 * H0 - n }, () => rnd(2) ? b : c)]);
    put(svg(W0 * s + 4, H0 * s + 4, `<g font-family="Verdana,DejaVu Sans,sans-serif" font-weight="700" font-size="58" text-anchor="middle" fill="#123">${cells.map(at2(W0, (e, x, y) => `<text x="${x * s + 44}" y="${y * s + 63}">${e}</text>`)).join('')}</g>`, '#ffffff'), `{pic:focus2}كم مرة يظهر ${/\d/.test(a) ? 'الرقم' : 'الحرف'} ${a} في الصورة؟|${n}|${opt(n)}|=${n}`);
  }
}
/* خمن الفيلم */
cat('خمن الفيلم', 'films', '!pic films اربط الرموز، ما اسم الفيلم؟');
const R = `⚡🔨🦸‍♂️|ثور|Thor،ثور راغناروك،إله الرعد
🧜‍♀️🌊🎶|حورية البحر الصغيرة|حورية البحر،The Little Mermaid،أرييل
👻🚫🔫|صائدو الأشباح|Ghostbusters،طاردو الأشباح،غوست باسترز
🧸🤠🚀|حكاية لعبة|Toy Story،توي ستوري،قصة لعبة
🎈🏠👴|فوق|Up،أب،البيت الطائر بالبالونات
🚗⚡🏁|سيارات|Cars،كارز،برق بنزين
🤖🔁🚗|المتحولون|Transformers،ترانسفورمرز،ترانسفورمر
👸🌹👹|الجميلة والوحش|Beauty and the Beast،بيل والوحش،الجميلة و الوحش الديزني
🦈🏊‍♀️😱|الفك المفترس|Jaws،الفك،جوز
🐜👨🔬|الرجل النملة|Ant-Man،انت مان،رجل النملة
🐢🥷🍕|سلاحف النينجا|Ninja Turtles،نينجا تيرتلز،سلاحف النينجا المتحولة
🏠👦🎄|وحدي في المنزل|Home Alone،هوم ألون،وحيد في المنزل
😴👸💋|الجميلة النائمة|Sleeping Beauty،الأميرة النائمة،ماليفسنت
👦🐉🎓|كيف تدرب تنينك|How to Train Your Dragon،ترويض التنين،كيف تروض تنينك
👽🚲🌕|إي تي|E.T.،الفضائي إي تي،إي تي خارج الأرض
🐧🎤💃|هابي فيت|Happy Feet،الأقدام السعيدة،البطريق الراقص
🚗💨😡|السرعة والغضب|Fast & Furious،فاست آند فيوريوس،سريع وغاضب
🐕💔🔫🤵|جون ويك|John Wick،جون وك،جون ويك القاتل المأجور
🦍🌍👑|كوكب القرود|Planet of the Apes،كوكب القردة،قيامة كوكب القرود
🤠🏺🐍|إنديانا جونز|Indiana Jones،إنديانا جونس،سارقو التابوت الضائع
💊🕶️💻|ماتريكس|The Matrix،المصفوفة،الماتركس
🧠😀😢😡|قلباً وقالباً|Inside Out،انسايد أوت،المشاعر
🥊🥩🏃|روكي|Rocky،روكي بالبوا،روكي 1
🧙💍🌋|سيد الخواتم|The Lord of the Rings،لورد أوف ذا رينغز،ملك الخواتم
🌽🚀🕳️⏳|بين النجوم|Interstellar،إنترستيلر،انترستلر
😴🌀🏙️|البداية|Inception،إنسبشن،انسبشن
🍫🏭🎫|تشارلي ومصنع الشوكولاتة|Charlie and the Chocolate Factory،مصنع الشوكولاتة،ويلي وونكا
🏝️🏐🧔|كاست أواي|Cast Away،المنبوذ،كاست اوي
🪶🏃‍♂️🍫|فورست غامب|Forrest Gump،فوريست غامب،فورست جامب
🔪🚿🏨|سايكو|Psycho،نفوس معقدة،سيكو
👨‍🚀🔴🥔|المريخي|The Martian،ذا مارشن،رجل المريخ
🎹🌃💃|لا لا لاند|La La Land،لا لا لند،أرض لا لا
👨‍👩‍👧‍👦🪨🏠⬇️|باراسايت|Parasite،طفيلي،الطفيلي
🥁🩸👨‍🏫|ويبلاش|Whiplash،وبلاش،جلد السوط
🦢🖤🩰|البجعة السوداء|Black Swan،بلاك سوان،البجعه السوداء
👴⏪👶|قضية بنجامين باتون الغريبة|Benjamin Button،بنجامين بوتون،بنجامين باتون
🚕🌃🔫|سائق التاكسي|Taxi Driver،تاكسي درايفر،سواق التاكسي
🏝️🧠🚢|شاتر آيلاند|Shutter Island،الجزيرة المغلقة،شتر ايلاند
⛓️🔨🕳️🌧️|الخلاص من شاوشانك|The Shawshank Redemption،شاوشانك،إصلاحية شاوشانك
🎩🐦⚡👯‍♂️|البرستيج|The Prestige،ذا برستيج،العظمة`;
const seg = s => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map(x => x.segment);
for (const r of R.split('\n')) { const [e, ...x] = r.split('|'), E = seg(e), s = 220, w = E.length * s + (E.length - 1) * 70 + 80; put(svg(w, 300, E.map((y, i) => at(y, 40 + i * (s + 70), 40, s) + (i ? `<path d="M${40 + i * (s + 70) - 55} 150h40M${40 + i * (s + 70) - 35} 130v40" stroke="#d42b48" stroke-width="10" stroke-linecap="round"/>` : '')).join(''), '#d9f3f0'), `|${x[0]}|${x[1]}`); }
fs.writeFileSync(__dirname + '/q13.txt', T.join('\n') + '\n'); console.log(T.length, 'سطر');
