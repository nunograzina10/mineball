// The words of Myneball in English, Portuguese and Spanish. See docs/LANGUAGES.md.
//
// The English text in the code is the key: tt('Set my goals') looks that sentence up and shows it in the visitor's language.
//   1. pt.json and es.json, next to this file, hold the translations that ship with the site.
//   2. The Words page in /dashboard saves changes in Supabase. Those win over the files, and need no deploy.
// Whatever has no translation shows in English.
(function(){
const DB_URL='https://yupvlozyvvdectcwzzxb.supabase.co',DB_KEY='sb_publishable_dzPgQvPJh4YprzJer-b9Rw_GTP9FlNx';
const BASE=document.currentScript.src.replace(/[^/]*$/,''),SAVED='mineball.lang',TEXT='mineball.text.';
const LANGS={en:'English',pt:'Português',es:'Español'};
const read=k=>{try{return localStorage.getItem(k)}catch(e){return null}},keep=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

// A saved text may only use the tags its English has, and loses quotes that would end an attribute.
const TAG=/<\/?[a-z][^>]*>/gi;
function clean(key,v){const ok=key.match(TAG)||[];v=v.replace(TAG,t=>ok.includes(t)?t:'').replace(/<(?!\/?[a-z])/gi,'&lt;');
 if(!key.includes('"')&&!ok.length)v=v.replace(/"([^"]*)"/g,'“$1”').replace(/"/g,'”');return v}

function first(){const q=new URLSearchParams(location.search),asked=q.get('lang');
 if(asked){q.delete('lang');try{history.replaceState(history.state,'',location.pathname+(q.size?'?'+q:'')+location.hash)}catch(e){}
  if(LANGS[asked]){keep(SAVED,asked);return asked}}
 const s=read(SAVED);if(LANGS[s])return s;
 for(const l of navigator.languages||[navigator.language||'en']){const c=l.slice(0,2).toLowerCase();if(LANGS[c])return c}
 return'en'}

let base={},live={};
const Lang=window.Lang={code:'en',loc:undefined,names:LANGS,onchange:null,
 // Gives an object's words back in the current language each time they are read. en() still gives the English.
 live(o,...keys){const raw=o.$en||Object.defineProperty(o,'$en',{value:{}}).$en;
  for(const k of keys){raw[k]=o[k];Object.defineProperty(o,k,{enumerable:true,configurable:true,get:()=>tt(raw[k])})}return o},
 en:(o,k)=>o.$en?.[k]??o[k],
 // Resolves when there is text to show. English is already in the page, and so is anything this phone has seen before.
 ready:null,
 async set(code){keep(SAVED,code);const n=use(code);await n;return n}};

function put(code,d,o){base=d||{};live={};for(const k in o||{})if(typeof o[k]==='string'&&o[k].trim())live[k]=clean(k,o[k])}
const json=(url,opt)=>fetch(url,opt).then(r=>r.ok?r.json():Promise.reject(Error(r.status)));

function use(code){
 Lang.code=code;document.documentElement.lang=code==='pt'?'pt-PT':code;
 Lang.loc=code==='pt'?'pt-PT':code==='es'?'es-ES':/^en/i.test(navigator.language||'')?undefined:'en-GB';
 let had=null;try{had=JSON.parse(read(TEXT+code))}catch(e){}
 put(code,had?.d,had?.o);
 const now=JSON.stringify([had?.d||{},had?.o||{}]);
 const file=code==='en'?Promise.resolve({}):json(BASE+code+'.json',{cache:'no-cache'}).catch(()=>had?.d||null);
 const mine=json(`${DB_URL}/rest/v1/rpc/live_texts?p_lang=${code}`,{headers:{apikey:DB_KEY}}).catch(()=>had?.o||null);
 const got=(d,o)=>{if(Lang.code!==code)return;put(code,d,o);if(d)keep(TEXT+code,JSON.stringify({d,o:o||{}}))};
 let shown=code==='en'||!!had?.d;
 const all=Promise.all([file,mine]).then(([d,o])=>{const was=shown;got(d,o);if(was&&Lang.code===code&&JSON.stringify([d||{},o||{}])!==now)Lang.onchange?.()});
 if(shown)return Promise.resolve();
 // Without a copy on this phone: wait for the file, and up to a second more for the changes made in the dashboard.
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 return Promise.race([all,file.then(d=>{put(code,d,null);return wait(1000)}),wait(4000)]).then(()=>{shown=true})}

const fill=(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s;
// A key can end in |something when one English word needs two translations: 'Shooting|basketball'.
window.tt=(key,v)=>fill(live[key]??base[key]??key.replace(/\|\w+$/,''),v);
// For text inside an attribute.
window.ttA=(key,v)=>tt(key,v).replace(/"/g,'&quot;');
// One or many: ttN(3,'{n} star','{n} stars').
window.ttN=(n,one,many,v)=>tt(n===1?one:many,{n,...v});
Lang.ready=use(first());
})();
