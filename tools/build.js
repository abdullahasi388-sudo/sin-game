// يبني db.js من ملفات الأسئلة q1..q8.txt ويفحصها
const fs=require('fs'),path=require('path');let db=[],c,l,n=0,err=[],seen=new Map();
const norm=s=>s.replace(/[\u064B-\u0652]/g,'').replace(/[أإآ]/g,'ا').replace(/[^\p{L}\p{N}]/gu,'');
for(const f of [1,2,3,4,5,6,7,8])for(const r of fs.readFileSync(path.join(__dirname,`q${f}.txt`),'utf8').split('\n')){
 if(!r.trim())continue;
 if(r[0]=='@'){c={cat:r.slice(1),q:{}};db.push(c);continue}
 if(r[0]=='#'){l=r.slice(1);c.q[l]=[];continue}
 const p=r.split('|');if(p.length!=5||new Set(p.slice(1).map(norm)).size!=4)err.push(r);
 const k=norm(p[0]);if(seen.has(k))err.push('مكرر: '+r);seen.set(k,1);
 if(norm(p[0]).includes(norm(p[1]))&&p[1].length>3)console.log('تلميح في السؤال:',r);
 c.q[l].push({q:p[0],a:p[1],options:p.slice(1)});n++}
for(const c of db)for(const l of [100,200,300,400,500])if(c.q[l]?.length!=8)err.push(c.cat+l+':'+c.q[l]?.length);
if(err.length){console.error(err);process.exit(1)}
fs.writeFileSync(path.join(__dirname,'../db.js'),'// بنك أسئلة Sin Game — مولّد من tools/q*.txt\nwindow.DB = [\n'+db.map(c=>` { cat: ${JSON.stringify(c.cat)}, q: {\n`+Object.entries(c.q).map(([l,a])=>`  ${l}: [\n`+a.map(x=>'   '+JSON.stringify(x)).join(',\n')+'\n  ]').join(',\n')+'\n } }').join(',\n')+'\n];\n');
console.log(db.length,'فئة،',n,'سؤال');
// مقارنة مع الأسئلة القديمة (tools/old) حتى لا يرجع سؤال قديم
const oldQ=fs.readdirSync(path.join(__dirname,'old')).flatMap(f=>fs.readFileSync(path.join(__dirname,'old',f),'utf8').split('\n')).filter(r=>r.includes('|')).map(r=>r.split('|'));
const W=q=>new Set(q.replace(/[؟«»:]/g,'').split(' ').filter(w=>w.length>3).map(norm));
const oldK=new Set(oldQ.map(r=>norm(r[0]))),oldW=oldQ.map(r=>({q:r[0],a:norm(r[1]),w:W(r[0])}));
for(const c of db)for(const x of Object.values(c.q).flat()){if(oldK.has(norm(x.q)))console.log('قديم حرفياً:',x.q);
 const w=W(x.q);for(const o of oldW)if(o.a==norm(x.a)){const k=[...w].filter(z=>o.w.has(z)).length;if(k>=2&&k/Math.min(w.size,o.w.size)>=.5)console.log('يشبه قديم:',x.q,'<>',o.q,'=',x.a)}}
// أزواج بنفس الجواب ونفس الكلمات تقريباً
const all=db.flatMap(c=>Object.values(c.q).flat().map(x=>({...x,c:c.cat,w:new Set(x.q.replace(/[؟«»]/g,'').split(' ').filter(w=>w.length>3).map(norm))})));
for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(norm(all[i].a)==norm(all[j].a)){let k=[...all[i].w].filter(w=>all[j].w.has(w)).length;if(k>=2||(k==1&&Math.min(all[i].w.size,all[j].w.size)<=2))console.log(all[i].c+': '+all[i].q,'<>',all[j].c+': '+all[j].q,'=',all[i].a)}
