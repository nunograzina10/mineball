// Checks that everything the app says has a Portuguese and a Spanish version: node tools/check-lang.js
// Add --missing to print the missing sentences as JSON, ready to fill in.
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),keys=new Map();
const add=(k,from)=>{if(typeof k==='string'&&/[a-z]{2}/i.test(k)&&!keys.has(k))keys.set(k,from)};

// 1. Sentences written straight into tt(), ttA() and ttN().
const STR=/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/.source,val=s=>vm.runInNewContext(s);
for(const f of ['index.html','404.html']){const src=read(f);
 for(const m of src.matchAll(new RegExp(`\\bttA?\\((${STR})`,'g')))add(val(m[1]),'screen');
 for(const m of src.matchAll(new RegExp(`\\bttN\\([^'"]*?,(${STR}),(${STR})`,'g'))){add(val(m[1]),'screen');add(val(m[2]),'screen')}}

// 2. The tables: goals, tips, medals, drawings and so on. Each is run on its own, outside the page.
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw Error('Not found in index.html: '+a);return html.slice(i,j)};
const box=vm.createContext({});
const run=code=>vm.runInContext(code,box);
box.Lang={live:o=>o};
run(cut('const BADGE_SVG','let SPORT,CATS').replace(/^const /gm,'var '));
run(cut('const DRAW={','\n};').replace('const ','var ')+'\n};');
for(const [a,b] of [['const LOOKS=','\n\n'],['const RESULTS=',"Object.values(RESULTS)"],['const FEEL=','\n'],['const BADGE_BASE=','function useSport'],['const TOLD=','const YELL='],['const YELL=','const yell'],['const VOWS=','// In Portuguese'],['const FB_KINDS=','Object.values(FB_KINDS)'],['const WHY=','Lang.live(WHY'],['const ON_DAY=','\n'],['const FOR_DAY=','\n'],['const WARM=','const warmFor'],['const STEPS=','\n};']])
 run(cut(a,b).replace(/^const /gm,'var ')+(b==='\n};'?b:''));
const words=o=>{if(typeof o==='string')add(o);else if(o&&typeof o==='object')Object.values(o).forEach(words)};
const {SPORTS,STEPS,WARM,WARM_G,LOOKS,BADGE_BASE,TOLD,YELL,VOWS,FB_KINDS,WHY,DRAW}=run('({SPORTS,STEPS,WARM,WARM_G,LOOKS,BADGE_BASE,TOLD,YELL,VOWS,FB_KINDS,WHY,DRAW})');
for(const sp of Object.values(SPORTS)){add(sp.n);sp.cats.forEach(c=>add(c.name));sp.goals.forEach(g=>{add(g.t);add(g.tip)});words(sp.positions);Object.values(sp.types).forEach(t=>add(t.n));sp.levels.forEach(l=>add(l[1]));sp.shelf.forEach(x=>add(x[1]));
 Object.values(sp.badges).forEach(b=>{add(b[1]);add(b[2])});sp.demo.forEach(g=>{add(g.t);add(g.sk)});words(sp.t)}
words(STEPS);words(WARM);words(WARM_G);Object.values(LOOKS).forEach(a=>a.forEach(x=>add(x[1])));BADGE_BASE.forEach(b=>{add(b.n);add(b.d)});words(run('RESULTS.did.n'));words(run('[RESULTS.almost.n,RESULTS.not.n,FEEL,ON_DAY,FOR_DAY]'));
Object.values(TOLD).forEach(t=>{add(t.did);add(t.saw.replace('~',''))});words(YELL);words(VOWS);words(FB_KINDS);words(WHY);
// The name of each drawing, the captions in it and what its players say. An underscore in a drawing is a space.
for(const d of Object.values(DRAW)){const[n,src]=d.split('|');add(n);for(const m of(src||'').matchAll(/(?:^| )\+?(?:t|T|say):[^; ]*;([^ ]+)/g))add(m[1].replace(/_/g,' '))}
const acts=cut('const strike=','const MADE=');
for(const m of acts.matchAll(/\.cap\((?:c\|\|)?'([^']+)'|\.say\(\w+,'([^']+)'|\(s,'([^']+)'|c='([^']+)'|cap:(?:c\|\|)?'([^']+)'/g))add(m[1]||m[2]||m[3]||m[4]||m[5]);
// Said by code rather than written in tt(), and by the server.
['Forward|basketball','Mum','Dad','Guardian','Other family','Say this {day}','Shout this {day}','I saw that!','You added this one.','Myneball has moved to myneball.com. Sign in again to carry on.','Myneball has moved to myneball.com. Your players came along.',
'Confirm your email first, then try the code again.',"That code doesn't work. Check it and try again.",'That code has no uses left.',"You've already used this code.",
'User already registered','Email not confirmed','Email rate limit exceeded','New password should be different from the old password.'].forEach(k=>add(k));
['Rui!','Rui! Ana!'].forEach(k=>keys.delete(k));

const holes=s=>[...new Set(s.toLowerCase().match(/\{\w+\}/g)||[])].sort().join(),tags=s=>(s.match(/<[^>]*>/g)||[]).join();
let bad=0;const missing=process.argv.includes('--missing');
if(missing){const have=JSON.parse(read('lang/pt.json')),es=JSON.parse(read('lang/es.json'));console.log(JSON.stringify([...keys.keys()].filter(k=>!have[k]||!es[k]),null,0).replace(/","/g,'",\n"'));process.exit()}
for(const code of ['pt','es']){const d=JSON.parse(read(`lang/${code}.json`)),say=(why,k)=>{bad++;console.log(`${code}: ${why}: ${k}`)};
 for(const k of keys.keys()){if(!d[k]){say('no translation',k);continue}
  if(holes(k)!==holes(d[k]))say('different {words}',`${k} / ${d[k]}`);if(tags(k)!==tags(d[k]))say('different tags',k);if(/[\u2013\u2014]/.test(d[k]))say('has a dash',d[k])}
 for(const k in d)if(!keys.has(k))say('not used any more',k)}
console.log(bad?`${bad} to fix`:`All ${keys.size} sentences are in Portuguese and Spanish`);process.exit(bad?1:0);
