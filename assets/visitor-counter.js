(()=>{'use strict';
const base='https://mpnyvjulonpommrxqxeg.supabase.co/rest/v1/rpc/';
const key='sb_publishable_IrsJ0ZIDmHaMY8NsJxSH0w_Rz33kZpg';
const pref='mmi-analytics-consent-v1',sid='mmi-analytics-session-v1';
const fmt=new Intl.NumberFormat('hu-HU');
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const del=k=>{try{localStorage.removeItem(k)}catch{}};
const rpc=async(name,data)=>{const res=await fetch(base+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});if(!res.ok)throw Error(res.status);return res.status===204?null:res.json()};
const bot=/bot|crawler|spider|headless|preview|facebookexternalhit/i.test(navigator.userAgent);
let consent=get(pref),session=null,registered=false,busy=false;
let page=location.pathname.replace(/\/index\.html$/,'/');if(page==='/alkatreszek/2g'||page==='/alkatreszek/3g')page+='/';
const device=/iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'tablet':/Mobi|iPhone|Android/i.test(navigator.userAgent)?'mobil':'asztali';
function source(){try{const h=new URL(document.referrer).hostname.toLowerCase();if(/(^|\.)mmifazek\.(hu|com)$/.test(h))return 'belso';if(/(^|\.)facebook\.com$|^fb\.com$|^l\.facebook\.com$/.test(h))return 'facebook';if(/(^|\.)google\.[a-z.]+$/.test(h))return 'google';if(/(^|\.)instagram\.com$/.test(h))return 'instagram';if(/(^|\.)bing\.com$/.test(h))return 'bing';return h.replace(/[^a-z0-9.-]/g,'').slice(0,100)||'ismeretlen'}catch{return 'kozvetlen'}}
const wrap=document.createElement('div');wrap.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:12px;padding:12px 18px;font:13px system-ui;color:#a8b0bc;text-align:center;background:#080b10;border-top:1px solid #ffffff18';
const counter=document.createElement('span');counter.textContent='Összes mért látogatás: —';wrap.append(counter);
const settings=document.createElement('button');settings.type='button';settings.textContent='Statisztikai beállítások';settings.style.cssText='background:none;border:0;color:#a8b0bc;text-decoration:underline;cursor:pointer;font:inherit';wrap.append(settings);
const footer=document.querySelector('footer');if(footer)footer.append(wrap);else document.body.append(wrap);
const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;max-width:480px;z-index:10000;background:#111923;color:#fff;border:1px solid #40536a;border-radius:15px;padding:18px;font:14px/1.5 system-ui;box-shadow:0 6px 30px #0009';
const heading=document.createElement('strong');heading.textContent='Látogatottsági statisztika';
const info=document.createElement('p');info.textContent='Hozzájárulás esetén egy véletlen munkamenet-azonosítóval mérjük a látogatásokat, a megnyitott oldalakat, a forrás webhelyét, az eszköz típusát és – ha elérhető – az országot. Az adatbázisba nem mentünk IP-címet. A munkamenet 30 perc inaktivitás után lejár; a választás bármikor módosítható.';
const buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
function button(label,allow){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='border:1px solid #667080;background:'+(allow?'#b81b2a':'#202b39')+';color:white;border-radius:8px;padding:10px 14px;cursor:pointer;font:inherit';b.onclick=()=>{consent=allow?'yes':'no';put(pref,consent);panel.hidden=true;if(allow)record();else{del(sid);session=null;registered=false}};buttons.append(b)}
button('Elutasítom',false);button('Engedélyezem',true);panel.append(heading,info,buttons);document.body.append(panel);settings.onclick=()=>{panel.hidden=!panel.hidden};if(!consent&&!bot)panel.hidden=false;
async function total(){try{const n=await rpc('mmi_visit_total',{});counter.textContent='Összes mért látogatás: '+fmt.format(n)}catch{counter.textContent=''}}
function activeSession(){let old=session;try{old=JSON.parse(get(sid))||old}catch{};if(!old||Date.now()-old.at>1800000){old={id:crypto.randomUUID(),at:Date.now()};registered=false}return old}
async function record(){if(consent!=='yes'||bot||busy||registered)return;busy=true;try{session=activeSession();await rpc('mmi_visit_record',{p_id:session.id,p_page:page,p_source:source(),p_device:device,p_view:true});session.at=Date.now();if(consent==='yes'){put(sid,JSON.stringify(session));registered=true}await total()}catch{}finally{busy=false}}
async function heartbeat(){if(document.hidden||consent!=='yes'||bot||busy)return;if(!registered||!session||Date.now()-session.at>1800000){registered=false;return record()}busy=true;try{await rpc('mmi_visit_record',{p_id:session.id,p_page:page,p_source:source(),p_device:device,p_view:false});if(consent==='yes'&&session){session.at=Date.now();put(sid,JSON.stringify(session))}}catch{}finally{busy=false}}
window.addEventListener('storage',e=>{if(e.key===pref){consent=e.newValue;if(consent!=='yes'){session=null;registered=false}else record()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)heartbeat()});setInterval(heartbeat,120000);total();if(consent==='yes')record();
})();