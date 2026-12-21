const CSV='https://docs.google.com/spreadsheets/d/e/2PACX-1vRuIIr2tpGvdOKteKNl4ActTu_fwYGzzresrFPdJzkHWSgUOTmdy00hIU8lcwtPjmGxF8fTgzIyktTZ/pub?gid=0&single=true&output=csv';
const CTR=[21.1458,79.0882],$=i=>document.getElementById(i),str=v=>v==null?'':String(v);
const esc=v=>str(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=v=>{
  const s=str(v).trim();
  if(!s)return'';
  try{const u=new URL(s);return/^https?:$/.test(u.protocol)?u.href:'';}catch{return'';}
};
const phones=v=>{
  const d=str(v).replace(/\D/g,'');
  const c=d.length===10?'91'+d:d.length===11&&d[0]==='0'?'91'+d.slice(1):d.length===12&&d.startsWith('91')?d:'';
  return c?{tel:'tel:+'+c,wa:'https://wa.me/'+c}:d.length>=6?{tel:'tel:'+d,wa:''}:{tel:'',wa:''};
};
const init=n=>{
  const p=str(n).trim().split(/\s+/).filter(Boolean);
  return!p.length?'WL':p.length===1?p[0].slice(0,2).toUpperCase():(p[0][0]+p[1][0]).toUpperCase();
};
const km=(a,b,c,d)=>{
  const r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b);
  const h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;
  return 12742*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
};
let all=[],cat='All',uPos=null,uMark=null,map=null,layer=null,lp=null,mpInit=null;

function parseCSV(t){
  const s=str(t).replace(/^\uFEFF/,''),rows=[];let r=[],f='',q=false;
  for(let i=0;i<s.length;i++){
    const c=s[i],n=s[i+1];
    if(q){if(c==='"'&&n==='"'){f+='"';i++;}else if(c==='"')q=false;else f+=c;}
    else if(c==='"')q=true;
    else if(c===','){r.push(f);f='';}
    else if(c==='\r'&&n==='\n'){r.push(f);rows.push(r);r=[];f='';i++;}
    else if(c==='\n'||c==='\r'){r.push(f);rows.push(r);r=[];f='';}
    else f+=c;
  }
  if(f||r.length){r.push(f);rows.push(r);}
  return rows.filter(x=>x.some(v=>v.trim()));
}

function mapRows(rows){
  if(rows.length<2)return[];
  const ix=Object.create(null);
  rows[0].forEach((h,i)=>ix[h.trim().toLowerCase()]=i);
  const g=(r,k,fb)=>str(r[ix[k]!==undefined?ix[k]:fb]).trim();
  return rows.slice(1).map((r,id)=>{
    const name=g(r,'business_name',0);
    if(!name||name[0]==='#')return null;
    const lat=parseFloat(g(r,'latitude',8)),lng=parseFloat(g(r,'longitude',9));
    const ok=Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180;
    return{id,name,phone:g(r,'phone',1),cat:g(r,'category',2)||'Other',sub:g(r,'subcategory',3),
      desc:g(r,'description_hours',4),addr:g(r,'address',5),loc:g(r,'locality',6),
      link:safeUrl(g(r,'social_map_link',7)),lat:ok?lat:null,lng:ok?lng:null,photo:safeUrl(g(r,'photo_url',10))};
  }).filter(Boolean);
}

const loadCss=(h,ms=6000)=>new Promise(res=>{
  if(document.querySelector(`link[href="${h}"]`))return res(true);
  const l=document.createElement('link');let done=false;l.rel='stylesheet';l.href=h;
  const tm=setTimeout(()=>{if(!done){done=true;res(false);}},ms);
  l.onload=()=>{if(!done){done=true;clearTimeout(tm);res(true);}};
  l.onerror=()=>{if(!done){done=true;clearTimeout(tm);l.remove();res(false);}};
  document.head.appendChild(l);
});

const loadJs=(s,ms=10000)=>new Promise((res,rej)=>{
  const e=document.querySelector(`script[src="${s}"]`);
  if(e){if(e.dataset.ok)return res();e.addEventListener('load',()=>res(),{once:true});e.addEventListener('error',()=>rej(new Error('err')),{once:true});return;}
  const el=document.createElement('script');let done=false;el.src=s;el.async=true;
  const tm=setTimeout(()=>{if(!done){done=true;el.remove();rej(new Error('timeout'));}},ms);
  el.onload=()=>{if(!done){done=true;clearTimeout(tm);el.dataset.ok='1';res();}};
  el.onerror=()=>{if(!done){done=true;clearTimeout(tm);el.remove();rej(new Error('err'));}};
  document.head.appendChild(el);
});

function ensureL(){
  if(typeof L!=='undefined'&&L.map)return Promise.resolve(true);
  if(lp)return lp;
  lp=(async()=>{
    const c1=loadCss('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
    loadCss('https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.css',5000);
    loadCss('https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css',5000);
    let ok=false;
    for(const u of['https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js']){
      try{await loadJs(u);if(typeof L!=='undefined'&&L.map){ok=true;break;}}catch{}
    }
    if(!(await c1))await loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    if(!ok){lp=null;return false;}
    for(const u of['https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js','https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js']){
      try{await loadJs(u,6000);break;}catch{}
    }
    return true;
  })();
  return lp;
}

function addUMark(){
  if(!map||!uPos||typeof L==='undefined')return;
  if(uMark)map.removeLayer(uMark);
  const ic=L.divIcon({className:'',html:'<div class="upin"></div>',iconSize:[16,16],iconAnchor:[8,8]});
  uMark=L.marker([uPos.lat,uPos.lng],{icon:ic}).addTo(map).bindPopup('<div class="pop"><h4>You are here</h4></div>');
}

function setupMap(){
  const ov=$('ov');
  if(map){ov.classList.add('hid');setTimeout(()=>{try{map.invalidateSize();}catch{}renderMap(filtered());},120);return Promise.resolve(true);}
  if(mpInit)return mpInit;
  ov.classList.remove('hid');
  ov.innerHTML='<h3>Loading Nagpur map…</h3><p>Connecting to map server.</p>';
  mpInit=(async()=>{
    if(!(await ensureL())){
      mpInit=null;
      ov.innerHTML='<h3>Map could not load</h3><p>Slow or blocked connection. Listings still work.</p><button type="button" class="sbtn" id="rMap">Retry Map</button>';
      $('rMap').onclick=setupMap;return false;
    }
    try{
      map=L.map('map',{scrollWheelZoom:true}).setView(CTR,12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors',maxZoom:19}).addTo(map);
      layer=typeof L.markerClusterGroup==='function'?L.markerClusterGroup({maxClusterRadius:45,showCoverageOnHover:false}):L.layerGroup();
      map.addLayer(layer);ov.classList.add('hid');addUMark();
      setTimeout(()=>{try{map.invalidateSize();}catch{}renderMap(filtered());},180);return true;
    }catch{
      map=null;mpInit=null;
      ov.innerHTML='<h3>Map error</h3><p>Could not start map.</p><button type="button" class="sbtn" id="rMap">Retry Map</button>';
      $('rMap').onclick=setupMap;return false;
    }
  })();
  return mpInit;
}

const dirUrl=b=>b.lat!==null
  ?`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.lat+','+b.lng)}`
  :(b.link||(b.addr?`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name+', '+b.addr)}`:''));

function filtered(){
  const q=$('q').value.trim().toLowerCase(),lc=$('loc').value.toLowerCase(),mx=$('dist').value?parseFloat($('dist').value):null;
  const list=all.map(b=>({...b,d:uPos&&b.lat!==null?km(uPos.lat,uPos.lng,b.lat,b.lng):null})).filter(b=>{
    if(cat!=='All'&&b.cat!==cat)return false;
    if(lc&&!`${b.loc} ${b.addr}`.toLowerCase().includes(lc))return false;
    if(mx!==null&&uPos&&(b.d===null||b.d>mx))return false;
    if(q&&!`${b.name} ${b.cat} ${b.sub} ${b.desc} ${b.addr} ${b.loc}`.toLowerCase().includes(q))return false;
    return true;
  });
  if(uPos)list.sort((a,b)=>a.d===null?(b.d===null?a.name.localeCompare(b.name):1):(b.d===null?-1:a.d-b.d));
  return list;
}

function fillFilters(){
  const cs=['All',...[...new Set(all.map(b=>b.cat).filter(Boolean))].sort()];
  $('chips').innerHTML='';
  cs.forEach(c=>{
    const b=document.createElement('button');b.type='button';b.className='chip'+(c===cat?' on':'');b.textContent=c;
    b.onclick=()=>{cat=c;$('chips').querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x.textContent===c));render();};
    $('chips').appendChild(b);
  });
  // Preserve all Nagpur localities from HTML dropdown, only append any new ones from CSV
  const sel=$('loc'), existing=new Set([...sel.options].map(o=>o.value.toLowerCase()));
  const extras=[...new Set(all.map(b=>b.loc).filter(Boolean))].filter(l=>!existing.has(l.toLowerCase())).sort();
  if(extras.length){
    const grp=document.createElement('optgroup');grp.label='More Localities';
    extras.forEach(l=>{const o=document.createElement('option');o.value=l;o.textContent=l;grp.appendChild(o);});
    sel.appendChild(grp);
  }
}

function renderMap(list){
  if(!map||!layer||typeof L==='undefined')return;
  layer.clearLayers();
  const pts=[],icon=L.divIcon({className:'',html:'<div class="wpin"></div>',iconSize:[18,18],iconAnchor:[9,9],popupAnchor:[0,-10]});
  list.forEach(b=>{
    if(b.lat===null)return;
    const p=phones(b.phone),du=safeUrl(dirUrl(b)),dl=b.d!==null?` • ${b.d.toFixed(1)} km away`:'';
    layer.addLayer(L.marker([b.lat,b.lng],{icon}).bindPopup(`<div class="pop"><h4>${esc(b.name)}</h4><div class="pm">${esc(b.cat+dl)}</div><div class="pa">${esc(b.addr||b.loc||'Nagpur')}</div><div class="pl">${p.tel?`<a href="${esc(p.tel)}">Call</a>`:''}${p.wa?`<a href="${esc(p.wa)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${du?`<a href="${esc(du)}" target="_blank" rel="noopener">Directions</a>`:''}</div></div>`));
    pts.push([b.lat,b.lng]);
  });
  if(uPos)pts.push([uPos.lat,uPos.lng]);
  if($('mp').getBoundingClientRect().width>0)pts.length?map.fitBounds(pts,{padding:[36,36],maxZoom:15}):map.setView(CTR,12);
}

function render(){
  const list=filtered();
  $('cnt').textContent=`${list.length} ${list.length===1?'listing':'listings'} found`;
  const box=$('cards');
  if(!all.length){
    box.innerHTML='<div class="sbox"><h3>No approved listings yet</h3><p>Approved Nagpur businesses appear here automatically (sheet updates usually take 2–5 min).</p><a href="register.html" class="sbtn">Register Your Business Free</a></div>';
  }else if(!list.length){
    box.innerHTML='<div class="sbox"><h3>No matches found</h3><p>Try clearing your search, locality, or distance filter.</p><button type="button" class="sbtn" id="rst">Reset Filters</button></div>';
    $('rst').onclick=()=>{$('q').value='';$('loc').value='';$('dist').value='';cat='All';fillFilters();render();};
  }else{
    box.innerHTML=list.map(b=>{
      const ini=esc(init(b.name)),p=phones(b.phone),du=safeUrl(dirUrl(b));
      const lt=esc(b.addr||b.loc||'Nagpur')+(b.loc&&b.addr&&!b.addr.toLowerCase().includes(b.loc.toLowerCase())?` (${esc(b.loc)})`:'');
      const m=b.photo?`<img class="cpimg" src="${esc(b.photo)}" alt="${esc(b.name)}" loading="lazy" data-i="${ini}"/>`:`<div class="ph">${ini}</div>`;
      return`<article class="card"><div class="cm">${m}<span class="ct">${esc(b.cat)}</span>${b.d!==null?`<span class="dt">${b.d.toFixed(1)} km</span>`:''}</div><div class="cb"><div><h2 class="ttl">${esc(b.name)}</h2>${b.sub?`<div class="sub">${esc(b.sub)}</div>`:''}</div>${b.desc?`<p class="dsc">${esc(b.desc)}</p>`:''}<p class="ad">📍 ${lt}</p><div class="acts">${p.tel?`<a class="ab" href="${esc(p.tel)}">📞 Call</a>`:''}${p.wa?`<a class="ab wa" href="${esc(p.wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>`:''}${du?`<a class="ab dir" href="${esc(du)}" target="_blank" rel="noopener">🧭 Directions</a>`:''}${b.lat!==null?`<button type="button" class="ab pin" data-f="${b.id}">📌 Map</button>`:''}</div></div></article>`;
    }).join('');
    box.querySelectorAll('.cpimg').forEach(img=>img.addEventListener('error',()=>{const d=document.createElement('div');d.className='ph';d.textContent=img.dataset.i||'WL';img.replaceWith(d);},{once:true}));
    box.querySelectorAll('[data-f]').forEach(bt=>bt.onclick=async()=>{
      const t=all.find(x=>x.id===Number(bt.dataset.f));if(!t||t.lat===null)return;
      if(innerWidth<960)await setTab('map');else await setupMap();
      if(map)setTimeout(()=>{try{map.invalidateSize();map.setView([t.lat,t.lng],15,{animate:true});}catch{}},200);
    });
  }
  renderMap(list);
}

function setTab(v){
  const m=v==='map';
  $('tC').classList.toggle('on',!m);$('tM').classList.toggle('on',m);
  $('tC').setAttribute('aria-selected',String(!m));$('tM').setAttribute('aria-selected',String(m));
  $('cp').classList.toggle('on',!m);$('mp').classList.toggle('on',m);
  return m?setupMap():Promise.resolve(true);
}

function toggleNear(){
  const g=$('geo'),nb=$('near'),ds=$('dist');
  if(uPos){uPos=null;ds.value='';ds.disabled=true;nb.classList.remove('on');nb.textContent='📍 Near Me';g.className='geo';g.textContent='';if(uMark&&map){map.removeLayer(uMark);uMark=null;}render();return;}
  if(!navigator.geolocation){g.className='geo show err';g.textContent='Location not supported. Pick a locality above.';return;}
  nb.disabled=true;nb.textContent='Locating…';g.className='geo show';g.textContent='Requesting one-time location (no background tracking)…';
  navigator.geolocation.getCurrentPosition(p=>{
    uPos={lat:p.coords.latitude,lng:p.coords.longitude};ds.disabled=false;nb.disabled=false;
    nb.classList.add('on');nb.textContent='✕ Clear Location';g.className='geo show';
    g.textContent='Sorted nearest first. Choose 1–20 km or Clear anytime.';addUMark();render();
  },()=>{
    nb.disabled=false;nb.textContent='📍 Near Me';g.className='geo show err';
    g.textContent='Location denied or unavailable. Select a Nagpur locality above.';
  },{enableHighAccuracy:true,timeout:10000,maximumAge:60000});
}

async function loadData(){
  $('cnt').textContent='Loading listings…';
  $('cards').innerHTML='<div class="sbox"><h3>Loading approved listings…</h3><p>Fetching live data from WeLoco Nagpur.</p></div>';
  const ac=typeof AbortController!=='undefined'?new AbortController():null,tm=ac?setTimeout(()=>ac.abort(),15000):null;
  try{
    const res=await fetch(CSV,{cache:'no-store',signal:ac?ac.signal:undefined});if(tm)clearTimeout(tm);
    if(!res.ok)throw new Error('HTTP '+res.status);
    const tx=await res.text();if(tx.trim()[0]==='<')throw new Error('Invalid CSV');
    all=mapRows(parseCSV(tx));fillFilters();render();
  }catch(e){
    if(tm)clearTimeout(tm);$('cnt').textContent='Could not load listings';
    const msg=e&&e.name==='AbortError'?'Connection timed out (slow internet).':'Could not reach published CSV feed.';
    $('cards').innerHTML=`<div class="sbox"><h3>Unable to load live data</h3><p>${msg}</p><button type="button" class="sbtn" id="rCsv">Retry</button><a class="slink" href="${esc(CSV)}" target="_blank" rel="noopener">Test CSV Link ↗</a></div>`;
    $('rCsv').onclick=loadData;
  }
}

$('q').oninput=render;$('loc').onchange=render;$('dist').onchange=render;
$('near').onclick=toggleNear;$('tC').onclick=()=>setTab('cards');$('tM').onclick=()=>setTab('map');
addEventListener('resize',()=>{if(innerWidth>=960)setupMap();else if(map&&$('mp').getBoundingClientRect().width>0)try{map.invalidateSize();}catch{}});
loadData();if(innerWidth>=960)setupMap();else setTimeout(ensureL,300);
// END
