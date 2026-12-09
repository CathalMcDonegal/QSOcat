const KEY='qsocat-qso-log';
const screen=document.querySelector('#screen');
const toastEl=document.querySelector('#toast');
const installBtn=document.querySelector('#installBtn');
const backBtn=document.querySelector('#backBtn');
let route=location.hash.replace('#','')||'home';
let selectedRepeater=0;
let mapInstance=null;

const bands=[['160 m','1.8 MHz'],['80 m','3.5 MHz'],['40 m','7 MHz'],['30 m','10.1 MHz'],['20 m','14 MHz'],['17 m','18.1 MHz'],['15 m','21 MHz'],['12 m','24.9 MHz'],['10 m','28 MHz']];

function loadLog(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}}
function saveLog(x){localStorage.setItem(KEY,JSON.stringify(x))}
function toast(t){toastEl.textContent=t;toastEl.classList.add('show');setTimeout(()=>toastEl.classList.remove('show'),2200)}
function esc(s=''){return String(s).replace(/[&<>\'\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
const ICON={
 home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 tower:'<circle cx="12" cy="11" r="1.6"/><path d="M12 12.6V21M8.5 21h7M7.8 7.3a5.2 5.2 0 0 0 0 7.4M16.2 7.3a5.2 5.2 0 0 1 0 7.4M4.9 4.4a9.3 9.3 0 0 0 0 13.2M19.1 4.4a9.3 9.3 0 0 1 0 13.2"/>',
 pin:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>'
};
function icon(n){return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]||''}</svg>`}

/* Rutes: cada mòdul exposa una funció global; aquí només hi ha un mapa nom → funció */
const ROUTES={home:'home',vhf:'vhf',hf:'hf',ssb:'ssb',cw:'cw',ft8:'ft8',log:'log',more:'more',tools:'tools',calculator:'calculator',manual:'manual',settings:'settings',qso:'qso',repeater:'repeater',mapView:'mapView',qsoMap:'qsoMap',nearby:'nearby',radio:'radioView',propagation:'propagationView',dxCluster:'dxClusterView',vhfPropagation:'vhfPropagationView',radioHub:'radioHubView',aprs:'aprsView',satellites:'satellitesView',digital:'digitalView',chirp:'chirpView'};
const TAB={repeater:'vhf',mapView:'vhf',nearby:'vhf',ssb:'hf',cw:'hf',ft8:'hf',propagation:'hf',dxCluster:'hf',vhfPropagation:'vhf',qso:'log',qsoMap:'log',radio:'log',tools:'more',calculator:'more',manual:'more',settings:'more',radioHub:'more',aprs:'more',satellites:'more',digital:'more',chirp:'more'};
function render(){
 window.dispatchEvent(new Event('qsocat:route'));
 const tab=TAB[route]||route;
 document.querySelectorAll('.bottom-nav button').forEach(b=>b.classList.toggle('active',b.dataset.route===tab));
 backBtn.style.display=route==='home'?'none':'';
 const fn=window[ROUTES[route]];
 (typeof fn==='function'?fn:home)();
 window.scrollTo(0,0);
}
function nav(r,push=true){
 const d=history.state?.d||0;
 if(push&&r!==route)history.pushState({d:d+1},'','#'+r);else history.replaceState({d},'','#'+r);
 route=r;render();
}

function more(){
 const g=(t,items)=>`<h3 class="group">${t}</h3><div class="menu">${items.map(([l,s,r])=>`<button onclick="nav('${r}')"><span>${l}<small>${s}</small></span><i>›</i></button>`).join('')}</div>`;
 screen.innerHTML=shell('Més','Eines, ajuda i configuració')
 +g('Centre radioaficionat',[['Panell de radioafició','Accés a les vuit àrees de QSOcat','radioHub'],['Propagació VHF/UHF','Perfil topogràfic i zona de Fresnel','vhfPropagation'],['APRS','Consulta d’estacions i mapa','aprs'],['Satèl·lits','ISS i predicció de passades','satellites'],['Modes digitals','DMR, D-STAR, C4FM i M17','digital']])
 +g('Operar',[['Mode ràdio','RX, TX i cronòmetre del QSO','radio'],['Mapa dels meus contactes','Distància i azimut','qsoMap'],['Mapa de repetidors','Tots els repetidors al mapa','mapView']])
 +g('Eines',[['Programador CHIRP','Selecciona canals i exporta memòries CSV','chirp'],['Calculadores RF','Longitud d’ona i antenes','tools']])
 +g('Ajuda',[['Manual','Guia pas a pas','manual'],['Configuració','El teu indicatiu','settings']]);
}


/* ---- Dades de l'usuari: favorits, posició i últim repetidor ---- */
function lsGet(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{return d}}
function favs(){return lsGet('qsocat-favs',[])}
function isFav(id){return favs().includes(id)}
function toggleFav(id){const f=favs(),i=f.indexOf(id);i<0?f.push(id):f.splice(i,1);localStorage.setItem('qsocat-favs',JSON.stringify(f));if(route==='vhf')vhfList();else if(route==='home')home()}
function lastRep(){const id=localStorage.getItem('qsocat-last-rep');return repeaters.find(r=>r.id===id)}
function userPos(){
 const p=lsGet('qsocat-pos',null);
 if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon))return {lat:p.lat,lon:p.lon,gps:true};
 const ll=window.maidenheadToLatLon&&maidenheadToLatLon(localStorage.getItem('qsocat-own-locator')||'');
 return ll?{lat:ll[0],lon:ll[1],gps:false}:null;
}
function nearestRepeaters(pos){
 if(!pos)return [];
 return repeaters.filter(r=>String(r.mode||'').trim().toUpperCase()==='FM'&&Number.isFinite(Number(r.tx))&&Number(r.tx)>0).map(r=>{const p=repeaterLatLon(r);if(!p)return null;const km=nearbyDistanceKm([pos.lat,pos.lon],p);return {r,km,bearing:nearbyBearing([pos.lat,pos.lon],p),score:km/Math.sqrt(repeaterCoverageKm(r))}}).filter(Boolean).sort((a,b)=>a.score-b.score);
}
const fmtKm=k=>k<10?k.toFixed(1):Math.round(k);
function homeLocate(){
 if(!navigator.geolocation){toast('Aquest dispositiu no té GPS');return}
 toast('Cercant la teva ubicació…');
 navigator.geolocation.getCurrentPosition(p=>{localStorage.setItem('qsocat-pos',JSON.stringify({lat:p.coords.latitude,lon:p.coords.longitude,label:'La meva ubicació',accuracy:p.coords.accuracy,t:Date.now()}));if(route==='home')home()},()=>toast('No s’ha pogut obtenir la ubicació. Revisa el permís del navegador.'),{timeout:10000,maximumAge:600000});
}

/* ---- Inici: dades vives ---- */
function homeNearest(){
 const pos=userPos(),n=nearestRepeaters(pos)[0];
 if(!n)return `<button class="near near-empty" onclick="homeLocate()"><small>Repetidor més proper</small><b>Activa la ubicació</b><small>Un toc i veuràs el repetidor que tens més a prop. També pots desar el teu locator a Configuració.</small></button>`;
 const r=n.r,i=repeaters.indexOf(r);
 return `<div class="near"><div class="near-head"><small>Repetidor més proper</small><button class="link" onclick="homeLocate()">${pos.gps?'Actualitza':'Usa el GPS'}</button></div>
 <button class="near-main" onclick="openRepeater(${i})"><div><b>${esc(r.call)}</b><small>${esc(r.name)}</small><small>${fmtKm(n.km)} km cap al ${nearbyCompass(n.bearing)}</small></div><span class="freq-sm big">${r.rx}</span></button>
 <div class="actions"><button class="btn" onclick="useRepeater(${i})">Utilitzar</button><button class="btn secondary" onclick="nav('nearby')">Veure’n més</button></div></div>`;
}
function quickChips(){
 const idx=[...new Set([lastRep()?.id,...favs()].filter(Boolean))].slice(0,6).map(id=>repeaters.findIndex(r=>r.id===id)).filter(i=>i>=0);
 if(!idx.length)return '';
 return `<h3 class="group">Accés ràpid</h3><div class="chips">${idx.map(i=>`<button class="chip" onclick="openRepeater(${i})">${isFav(repeaters[i].id)?'★':'↺'} ${esc(repeaters[i].call)}<small>${repeaters[i].rx}</small></button>`).join('')}</div>`;
}
function homeSolar(){
 const c=lsGet('qsocat-solar',null);
 const draw=d=>{const el=document.querySelector('#homeSolar');if(!el||!d)return;const kp=d.kp,hint=!Number.isFinite(kp)?'—':kp<3?'Tranquil':kp<5?'Moderat':'Tempesta';el.innerHTML=`<div><small>Flux solar</small><b>${Number.isFinite(d.flux)?Math.round(d.flux):'—'}</b></div><div><small>Kp</small><b>${Number.isFinite(kp)?kp.toFixed(1):'—'}</b></div><div><small>Geomagnetisme</small><b>${hint}</b></div>`};
 draw(c);
 if(c&&Date.now()-c.t<300000)return;
 fetch('https://www.mapforham.com/hf-propagation/data/solar.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(v=>{const d={flux:Number(v.solar_flux),kp:Number(v.kp??v.k_index),t:Date.now()};localStorage.setItem('qsocat-solar',JSON.stringify(d));draw(d)}).catch(()=>{const el=document.querySelector('#homeSolar');if(el&&!c)el.textContent='Sense dades (sense connexió)'});
}
function homeLast(){
 const d=loadLog().slice(0,3);if(!d.length)return '';
 return `<h3 class="group">Últims QSO</h3><div class="list">${d.map((x,i)=>`<div class="row"><div><b>${esc(x.call||'—')}</b><small>${esc((x.date||'').replace('T',' '))} · ${esc(x.freq||'—')} MHz · ${esc(x.mode||'')}</small></div><button class="mini-btn" onclick="qsoFrom(${i})" aria-label="Nou QSO amb aquesta estació">↻</button></div>`).join('')}</div>`;
}
function home(){
 const n=loadLog().length,call=localStorage.getItem('qsocat-call');
 screen.innerHTML=`<section class="home-hero compact"><span class="senyera" aria-hidden="true"></span><h1>${call?'Hola, '+esc(call):'Benvingut a QSOcat'}</h1><p>La teva ràdio, els repetidors i els contactes, en un sol lloc.</p></section>
 <section class="home-section-block"><h3 class="group">Comença a operar</h3><div class="home-primary">
  <button class="home-action home-action-main" onclick="nav('qso')"><span>＋</span><b>Registrar un QSO</b><small>Desa un contacte al teu registre</small></button>
  <button class="home-action" onclick="nav('nearby')"><span>📍</span><b>Repetidors a prop meu</b><small>Troba quin repetidor pots provar</small></button>
 </div></section>
 <section class="home-section-block"><h3 class="group">Repetidors</h3>${homeNearest()}<div class="home-shortcuts"><button onclick="nav('vhf')">📡 Tots els repetidors <span>${repeaters.length}</span></button><button onclick="nav('mapView')">🗺️ Mapa de repetidors <span>›</span></button></div>${quickChips()}</section>
 <section class="home-section-block"><h3 class="group">Comunicacions HF</h3><button class="solar" onclick="nav('propagation')"><div id="homeSolar" class="solar-stats">Carregant dades solars…</div><i>›</i></button><div class="home-shortcuts"><button onclick="nav('hf')">🎙️ Modes HF <span>SSB · CW · FT8</span></button><button onclick="nav('dxCluster')">🌍 DX Cluster <span>Spots en directe</span></button></div></section>
 <section class="home-section-block"><h3 class="group">El meu registre</h3><div class="home-summary"><button onclick="nav('log')"><b>${n}</b><span>QSO desats</span></button><button onclick="nav('qsoMap')"><b>🗺️</b><span>Mapa de contactes</span></button><button onclick="nav('more')"><b>⚙️</b><span>Altres eines</span></button></div>${homeLast()}</section>`;
 homeSolar();
}

/* ---- Repetidors: favorits i exportació ---- */
let repBand='ALL';
function vhf(){
 const tones=['—','67.0','71.9','77.0','79.7','82.5','88.5','94.8','107.2','110.9','114.8','118.8','123.0','1750'];
 screen.innerHTML=`${shell('Repetidors',repeaters.length+' repetidors a Catalunya')}
 <div class="toolbar"><input id="repSearch" type="search" placeholder="Cerca per indicatiu, zona o locator" oninput="vhfList()" autocomplete="off" aria-label="Cerca">
 <div class="seg" role="group" aria-label="Filtre">${[['ALL','Tots'],['FAV','Favorits'],['VHF','VHF'],['UHF','UHF']].map(([b,t])=>`<button data-b="${b}" class="${repBand===b?'on':''}" onclick="setRepBand('${b}')">${t}</button>`).join('')}</div></div>
 <div class="actions"><button class="btn secondary" onclick="nav('mapView')">Veure al mapa</button><button class="btn secondary" onclick="nav('nearby')">A prop meu</button><button class="btn" onclick="nav('chirp')">📥 Preparar fitxer CHIRP</button></div>
 <div class="list" id="repList"></div>
 <details class="advanced-panel"><summary>Exportar per programar la ràdio (CHIRP)</summary><div class="form"><label>Quins repetidors<select id="expScope"><option value="FAV" ${favs().length?'selected':''}>Els meus favorits</option><option value="NEAR">Els 20 més propers</option><option value="ALL" ${favs().length?'':'selected'}>Tots</option><option value="VHF">Només VHF</option><option value="UHF">Només UHF</option></select></label></div><div class="actions"><button class="btn" onclick="exportCHIRP()">Descarregar CSV</button></div><p class="note">A CHIRP: Fitxer › Importar i tria el fitxer. Només s’hi inclouen repetidors FM analògics. Si no en tenim el TX, es deixen només en recepció (Duplex «off») perquè no puguis transmetre per error a una freqüència equivocada.</p></details>
 <details class="advanced-panel"><summary>Configurador ràpid per a la ràdio</summary><div class="form"><label>RX (MHz)<input id="rx" inputmode="decimal" value="145.650"></label><label>TX (MHz)<input id="tx" inputmode="decimal" value="145.050"></label><label>CTCSS (Hz)<select id="tone">${tones.map(t=>`<option>${t}</option>`).join('')}</select></label></div><div class="actions"><button class="btn secondary" onclick="copyConfig()">Copiar configuració</button></div></details>
 <p class="note">Font: URE / FCR. Són dades de referència: comprova-les abans de transmetre.</p>`;
 vhfList();
}
function setRepBand(b){repBand=b;document.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x.dataset.b===b));vhfList()}
function vhfList(){
 const q=(document.querySelector('#repSearch')?.value||'').trim().toLowerCase(),fv=favs();
 const list=repeaters.map((r,i)=>[r,i]).filter(([r])=>(repBand==='ALL'||(repBand==='FAV'?fv.includes(r.id):r.band===repBand))&&(!q||`${r.call} ${r.name} ${r.area} ${r.locator}`.toLowerCase().includes(q))).sort((a,b)=>fv.includes(b[0].id)-fv.includes(a[0].id));
 document.querySelector('#repList').innerHTML=list.map(([r,i])=>{const f=fv.includes(r.id);return `<div class="row"><button class="row-main" onclick="openRepeater(${i})"><div><b>${esc(r.call)}</b><small>${esc(r.name)}</small><small>TX ${r.tx} · CTCSS ${r.tone} · ${esc(r.area)}</small></div><div class="rep-end"><span class="freq-sm">${r.rx}</span><span class="pill">${r.band}</span></div></button><button class="star${f?' on':''}" onclick="toggleFav('${r.id}')" aria-pressed="${f}" aria-label="${f?'Treure de favorits':'Afegir a favorits'} ${esc(r.call)}">${f?'★':'☆'}</button></div>`}).join('')||`<div class="empty">${repBand==='FAV'?'Encara no tens favorits. Toca ☆ en un repetidor per afegir-lo.':'No s’han trobat repetidors.'}</div>`;
}
function exportCHIRP(){
 const sc=document.querySelector('#expScope').value;
 let list=repeaters.filter(r=>/^FM$/i.test(String(r.mode).trim()));
 if(sc==='FAV')list=list.filter(r=>favs().includes(r.id));
 else if(sc==='VHF'||sc==='UHF')list=list.filter(r=>r.band===sc);
 else if(sc==='NEAR'){const pos=userPos();if(!pos){toast('Primer necessito la teva ubicació: activa-la a l’Inici');return}list=nearestRepeaters(pos).map(x=>x.r).filter(r=>list.includes(r)).slice(0,20)}
 if(!list.length){toast(sc==='FAV'?'No tens cap favorit FM analògic':'No hi ha repetidors per exportar');return}
 const clean=s=>String(s).replace(/[,\r\n]/g,' ');
 let rxOnly=0;
 const rows=list.map((r,i)=>{const rx=Number(r.rx),tx=Number(r.tx),t=Number(r.tone),ct=t>=60&&t<=260,known=Number.isFinite(tx);if(!known)rxOnly++;
  return [i,clean(r.call).slice(0,8),rx.toFixed(6),known?(tx>rx?'+':tx<rx?'-':''):'off',known?Math.abs(rx-tx).toFixed(6):'0.000000',ct?'Tone':'',ct?t.toFixed(1):'88.5',ct?t.toFixed(1):'88.5','023','NN','FM','5.00','',clean(r.name+' · '+r.area+(known?'':' · TX desconegut: només recepció'))].join(',')});
 const csv='Location,Name,Frequency,Duplex,Offset,Tone,rToneFreq,cToneFreq,DtcsCode,DtcsPolarity,Mode,TStep,Skip,Comment\r\n'+rows.join('\r\n')+'\r\n';
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='QSOcat-repetidors-chirp.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast(list.length+' repetidors exportats'+(rxOnly?' · '+rxOnly+' només en recepció':''));
}

/* ---- QSO ràpid ---- */
function bandFromFreq(v){const f=Number(String(v).replace(',','.'));if(!f)return '';const T=[[144,148,'VHF'],[430,450,'UHF'],[1.8,2,'160 m'],[3.5,4,'80 m'],[7,7.3,'40 m'],[10.1,10.15,'30 m'],[14,14.35,'20 m'],[18.068,18.168,'17 m'],[21,21.45,'15 m'],[24.89,24.99,'12 m'],[28,29.7,'10 m']];const t=T.find(([a,b])=>f>=a&&f<=b);return t?t[2]:''}
function qsoFreq(el){const b=bandFromFreq(el.value);if(b)el.form.band.value=b}
function qsoNow(){const el=document.querySelector('input[name=date]');if(el)el.value=new Date().toISOString().slice(0,16)}
function setRst(v){document.querySelector('input[name=rst]').value=v}
function qsoFrom(i){const x=loadLog()[i];if(!x)return;sessionStorage.setItem('qsocat-qso-preset',JSON.stringify(x));sessionStorage.removeItem('qsocat-active-repeater');nav('qso')}
function qso(){
 const last=loadLog()[0]||{},preset=lsGetS('qsocat-qso-preset'),active=lsGetS('qsocat-active-repeater');
 sessionStorage.removeItem('qsocat-qso-preset');
 const base=preset||last,my=localStorage.getItem('qsocat-call')||'',d=new Date().toISOString().slice(0,16);
 const freq=active?.rx||base.freq||'',band=(active?active.band:base.band)||bandFromFreq(freq)||'VHF',mode=active?'FM':(base.mode||'FM');
 const opt=(arr,v)=>arr.map(x=>`<option${x===v?' selected':''}>${x}</option>`).join('');
 const hint=!active&&!preset&&last.call?'<p class="note" style="margin-top:0">Hem posat la freqüència i el mode de l’últim QSO.</p>':'';
 const pr=active?`<div class="panel selected-repeater"><b>Repetidor seleccionat</b><strong>${esc(active.call)}</strong><small>RX ${active.rx} MHz · TX ${active.tx} MHz · CTCSS ${active.tone}</small></div>`:'';
 screen.innerHTML=`${shell('Nou QSO','Només cal l’indicatiu; la resta ja va omplert')}${pr}${hint}
 <div class="panel qso-form-panel"><form onsubmit="saveQso(event)">
 <div class="form"><label style="grid-column:1/-1">Indicatiu de l’altra estació *<input name="call" required autocapitalize="characters" autocomplete="off" placeholder="EA3XXXX" value="${esc(preset?.call||'')}"></label>
 <label>Freqüència (MHz)<input name="freq" inputmode="decimal" value="${esc(freq)}" placeholder="145.650" oninput="qsoFreq(this)"></label>
 <label>Mode<select name="mode">${opt(['FM','SSB','CW','FT8','FT4','AM','D-STAR','C4FM','DMR'],mode)}</select></label>
 <label>Banda<select name="band">${opt(['VHF','UHF',...bands.map(b=>b[0])],band)}</select></label>
 <label>RST<input name="rst" value="${esc(preset?.rst||'59')}" autocomplete="off"></label>
 <div class="chips rst">${['59','57','55','599','579'].map(v=>`<button type="button" class="chip" onclick="setRst('${v}')">${v}</button>`).join('')}</div>
 <label style="grid-column:1/-1">Data i hora (UTC)<span class="inline"><input name="date" type="datetime-local" value="${d}"><button type="button" class="btn secondary" onclick="qsoNow()">Ara</button></span></label></div>
 <details class="advanced-panel qso-extra"><summary>Dades addicionals (opcional)</summary><div class="form">
 <label>QTH / localitat<input name="qth" value="${esc(preset?.qth||'')}" placeholder="Localitat de l’altra estació"></label>
 <label>Locator Maidenhead<input name="locator" autocapitalize="characters" value="${esc(preset?.locator||'')}" placeholder="JN01AB"></label>
 <label>El meu indicatiu<input name="ownCall" value="${esc(my)}" placeholder="EA3XXXX"></label>
 <label>Repetidor<input name="repeater" value="${esc(active?.call||'')}" placeholder="Opcional"></label>
 <label style="grid-column:1/-1">Observacions<textarea name="notes" placeholder="Antena, potència, comentaris..."></textarea></label></div></details>
 <div class="actions qso-submit"><button class="btn" type="submit">Desar QSO</button><button class="btn secondary" type="submit" data-again="1">Desar i nou</button></div>
 <button class="btn secondary" type="button" style="width:100%" onclick="goBack()">Cancel·lar</button>
 </form></div>`;
}
function lsGetS(k){try{return JSON.parse(sessionStorage.getItem(k)||'null')}catch{return null}}
function saveQso(e){
 e.preventDefault();const again=e.submitter?.dataset.again==='1';
 const o=Object.fromEntries(new FormData(e.target).entries());o.call=o.call.trim().toUpperCase();o.ownCall=(o.ownCall||'').trim().toUpperCase();
 const data=loadLog(),key=[o.call,o.date,o.freq,o.mode].join('|').toUpperCase();
 if(data.some(x=>[x.call,x.date,x.freq,x.mode].join('|').toUpperCase()===key)&&!confirm('Aquest QSO sembla duplicat (mateix indicatiu, data, freqüència i mode). Vols desar-lo igualment?'))return;
 data.unshift(o);saveLog(data);
 if(o.ownCall)localStorage.setItem('qsocat-call',o.ownCall);
 const rp=repeaters.find(r=>r.call===o.repeater);if(rp)localStorage.setItem('qsocat-last-rep',rp.id);
 if(again){toast('QSO desat · llest per al següent');qso();window.scrollTo(0,0);document.querySelector('input[name=call]')?.focus()}
 else{sessionStorage.removeItem('qsocat-active-repeater');toast('QSO desat');nav('log',false)}
}
function goBack(){if(history.state&&history.state.d>0)history.back();else nav('home',false)}

/* ---- Configuració ---- */
function settings(){
 const call=localStorage.getItem('qsocat-call')||'',loc=localStorage.getItem('qsocat-own-locator')||'';
 screen.innerHTML=`${shell('Configuració','Les teves dades es queden en aquest dispositiu')}<div class="panel"><div class="form"><label>El meu indicatiu<input id="myCall" value="${esc(call)}" placeholder="EA3XXX" autocapitalize="characters"></label><label>El meu locator Maidenhead<input id="myLoc" value="${esc(loc)}" placeholder="JN11BI" autocapitalize="characters"></label></div><div class="actions"><button class="btn" onclick="saveSettings()">Desar</button></div><p class="note">Amb el locator, l’Inici et suggereix el repetidor més proper sense necessitat de GPS.</p></div><div class="panel"><h3>Sobre QSOcat</h3><p class="note" style="margin:0">Versió 1.4 · Eina educativa i de suport per a radioaficionats.</p></div>`;
}
function saveSettings(){
 const loc=document.querySelector('#myLoc').value.trim().toUpperCase();
 if(loc&&!(window.maidenheadToLatLon&&maidenheadToLatLon(loc))){toast('Locator no vàlid. Exemple: JN11BI');return}
 localStorage.setItem('qsocat-call',document.querySelector('#myCall').value.trim().toUpperCase());localStorage.setItem('qsocat-own-locator',loc);toast('Configuració desada');
}

function shell(title,sub=''){return `<div class="section-title"><div><h2>${title}</h2><span>${sub}</span></div></div>`}
function card(i,t,s,r){return `<button class="card" onclick="nav('${r}')"><div class="ico">${i}</div><b>${t}</b><small>${s}</small></button>`}


function copyConfig(){const rx=document.querySelector('#rx').value,tx=document.querySelector('#tx').value,t=document.querySelector('#tone').value;navigator.clipboard?.writeText(`QSOcat\nRX: ${rx} MHz\nTX: ${tx} MHz\nCTCSS: ${t} Hz`);toast('Configuració copiada')}
function openRepeater(i){selectedRepeater=i;nav('repeater')}

function useRepeater(i){const r=repeaters[i];localStorage.setItem('qsocat-last-rep',r.id);sessionStorage.setItem('qsocat-active-repeater',JSON.stringify(r));nav('qso')}
function copyText(t){navigator.clipboard?.writeText(t);toast('Copiat')}



function log(){
 const focusId=document.activeElement?.id,selectionStart=document.activeElement?.selectionStart,selectionEnd=document.activeElement?.selectionEnd;
 const filtersOpen=!!document.querySelector('.log-filters')?.open,toolsOpen=!!document.querySelector('.log-tools')?.open;
 const data=loadLog();
 const q=(document.querySelector('#logSearch')?.value||'').trim().toUpperCase();
 const band=document.querySelector('#logBand')?.value||'ALL';
 const mode=document.querySelector('#logMode')?.value||'ALL';
 const filtered=data.filter(x=>[x.call,x.qth,x.ownCall,x.repeater,x.notes,x.freq,x.date].join(' ').toUpperCase().includes(q)&&(band==='ALL'||x.band===band)&&(mode==='ALL'||x.mode===mode));
 const bands=[...new Set(data.map(x=>x.band).filter(Boolean))].sort(),modes=[...new Set(data.map(x=>x.mode).filter(Boolean))].sort();
 screen.innerHTML=shell('QSO / LOG',data.length+' contactes guardats · '+filtered.length+' visibles')+
 '<div class="actions"><button class="btn" onclick="nav(\'qso\')">＋ Nou QSO</button><button class="btn secondary" onclick="nav(\'qsoMap\')">🌍 Mapa QSO</button></div>'+
 '<input id="adifFile" type="file" accept=".adi,.adif,text/plain" hidden onchange="importADIF(this)">'+
 '<details class="advanced-panel log-filters"><summary>🔎 Cerca i filtres</summary><div class="form"><label>Cerca per indicatiu, QTH o text<input id="logSearch" value="'+esc(q)+'" oninput="log()" placeholder="EA3..., Barcelona..."></label><label>Banda<select id="logBand" onchange="log()"><option value="ALL">Totes les bandes</option>'+bands.map(x=>'<option value="'+esc(x)+'" '+(band===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label><label>Mode<select id="logMode" onchange="log()"><option value="ALL">Tots els modes</option>'+modes.map(x=>'<option value="'+esc(x)+'" '+(mode===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label></div></details>'+
 '<div class="panel" style="margin-top:14px">'+(filtered.length?'<div class="list">'+filtered.map(x=>{const i=data.indexOf(x);return '<div class="row log-row"><div><b>'+esc(x.call||'—')+'</b><small style="display:block;color:var(--muted)">'+esc(x.date||'—')+' · '+esc(x.freq||'—')+' MHz · '+esc(x.band||'—')+' · '+esc(x.mode||'—')+'</small><small style="display:block;color:var(--muted)">QTH: '+esc(x.qth||'—')+' · RST: '+esc(x.rst||'—')+'</small>'+(x.notes?'<small style="display:block;color:var(--muted)">'+esc(x.notes)+'</small>':'')+'</div><div class="row-actions"><button class="mini-btn" onclick="qsoFrom('+i+')" aria-label="Nou QSO amb aquesta estació">↻</button><button class="mini-btn" onclick="deleteQso('+i+')" aria-label="Eliminar QSO">✕</button></div></div>'}).join('')+'</div>':'<div class="empty">No hi ha contactes que coincideixin amb els filtres.</div>')+'</div>'+
 '<details class="advanced-panel log-tools"><summary>⇧ Importar, exportar i gestió</summary><div class="actions"><button class="btn secondary" onclick="exportADIF()">⇩ Exportar ADIF</button><button class="btn secondary" onclick="document.querySelector(\'#adifFile\').click()">⇧ Importar ADIF</button><button class="btn secondary" onclick="exportLog()">Còpia JSON</button>'+(data.length?'<button class="btn danger" onclick="clearLog()">🗑 Esborrar tot el LOG</button>':'')+'</div><small class="log-note">El LOG es desa en aquest dispositiu. Exporta periòdicament una còpia per conservar els contactes.</small></details>';
 const filters=document.querySelector('.log-filters'),tools=document.querySelector('.log-tools');
 if(filters)filters.open=filtersOpen;if(tools)tools.open=toolsOpen;
 if(focusId){const el=document.getElementById(focusId);if(el){el.focus();if(typeof selectionStart==='number'&&el.setSelectionRange)el.setSelectionRange(selectionStart,selectionEnd)}}
}
function deleteQso(i){const d=loadLog();if(!d[i])return;if(confirm('Vols eliminar el QSO amb '+(d[i].call||'aquesta estació')+'?')){d.splice(i,1);saveLog(d);log();toast('QSO eliminat')}}
function adifField(n,v){v=String(v??'');return v?'<'+n+':'+v.length+'>'+v:''}
function adifBand(q){const f=Number(String(q.freq||'').replace(',','.'));if((f>=144&&f<148)||String(q.band||'').toUpperCase()==='VHF')return '2m';if((f>=430&&f<450)||String(q.band||'').toUpperCase()==='UHF')return '70cm';return String(q.band||'').replace(/\s*m$/i,'')+'m'}
function exportADIF(){
 const rows=loadLog();let out='ADIF Export from QSOcat\r\n<ADIF_VER:5>3.1.4<PROGRAMID:6>QSOcat<EOH>\r\n';
 rows.forEach(q=>{const dt=String(q.date||'').replace(/[-:T]/g,''),date=dt.length>=8?dt.slice(0,8):'',time=dt.length>=12?dt.slice(8,12):'';
 const fields=[adifField('CALL',q.call),adifField('QSO_DATE',date),adifField('TIME_ON',time),adifField('FREQ',q.freq),adifField('BAND',adifBand(q)),adifField('MODE',q.mode),adifField('RST_RCVD',q.rst),adifField('QTH',q.qth),adifField('GRIDSQUARE',q.locator),adifField('MY_GRIDSQUARE',q.ownLocator||localStorage.getItem('qsocat-own-locator')||''),adifField('STATION_CALLSIGN',q.ownCall),adifField('COMMENT',[q.repeater,q.notes].filter(Boolean).join(' · '))].filter(Boolean);
 out+=fields.join('')+'<EOR>\r\n'});
 const blob=new Blob([out],{type:'application/octet-stream'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='QSOcat-log.adi';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast(rows.length+' QSO exportats en ADIF');
}
function parseADIF(txt){
 const body=txt.replace(/<EOH[^>]*>/i,'<EOH>').split(/<EOH>/i).slice(1).join('<EOH>')||txt,records=[];let current={},re=/<EOR>|<([^:>]+):(\d+)(?::[^>]*)?>/gi,m;
 while((m=re.exec(body))){
  if(m[0].toUpperCase()==='<EOR>'){if(current.CALL)records.push(current);current={};continue}
  const name=m[1].toUpperCase(),len=Number(m[2]),value=body.substr(re.lastIndex,len);re.lastIndex+=len;current[name]=value;
 }
 if(current.CALL)records.push(current);
 return records.map(x=>{const d=x.QSO_DATE||'',t=(x.TIME_ON||'0000').padEnd(4,'0'),rawBand=(x.BAND||'').toLowerCase(),b=rawBand==='2m'?'VHF':rawBand==='70cm'?'UHF':rawBand?(rawBand.endsWith('m')?rawBand.replace('m',' m'):rawBand+' m'):'';
 return {call:x.CALL||'',date:d.length===8?d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8)+'T'+t.slice(0,2)+':'+t.slice(2,4):'',freq:x.FREQ||'',band:b,mode:x.SUBMODE||x.MODE||'',rst:x.RST_RCVD||x.RST_SENT||'',qth:x.QTH||'',locator:x.GRIDSQUARE||'',ownLocator:x.MY_GRIDSQUARE||'',ownCall:x.STATION_CALLSIGN||x.MY_CALL||'',repeater:'',notes:x.COMMENT||''}});
}
async function importADIF(input){
 const file=input.files?.[0];if(!file)return;
 try{const parsed=parseADIF(await file.text());if(!parsed.length){toast('No s’han trobat QSO vàlids');return}
 const existing=loadLog(),keys=new Set(existing.map(q=>[q.call,q.date,q.freq,q.mode].join('|').toUpperCase())),fresh=parsed.filter(q=>!keys.has([q.call,q.date,q.freq,q.mode].join('|').toUpperCase()));
 if(!fresh.length){toast('Tots els QSO ja consten al LOG');return}
 if(!confirm('S’han trobat '+parsed.length+' QSO, dels quals '+fresh.length+' són nous. Vols importar-los?'))return;
 saveLog([...fresh,...existing]);log();toast(fresh.length+' QSO importats');
 }catch(e){console.error(e);toast('No s’ha pogut llegir el fitxer ADIF')}finally{input.value=''}
}
function clearLog(){if(confirm('Vols esborrar tot el LOG?')){saveLog([]);render()}}
function exportLog(){const rows=loadLog();const blob=new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='QSOcat-log.json';a.click();URL.revokeObjectURL(a.href);toast('LOG exportat')}

function tools(){screen.innerHTML=`${shell('Eines','Calculadores RF')}<div class="grid">${card('📏','Longitud d’ona','Calcula λ a partir de MHz','calculator')}${card('〰','Dipol','Longitud aproximada d’un dipol de mitja ona','calculator')}${card('📡','¼ d’ona','Longitud aproximada','calculator')}${card('⚡','ROE / SWR','Conceptes i càlcul bàsic','manual')}</div><div class="panel"><h3>Conversió ràpida</h3><div class="form"><label>Freqüència (MHz)<input id="mhz" type="number" step="0.001" value="145.650" oninput="quickCalc()"></label><div id="quickResult" class="freq">2.06 m</div></div></div>`;quickCalc()}
function calculator(){screen.innerHTML=`${shell('Calculadora','Antena i longitud d’ona')}<div class="panel"><div class="form"><label>Freqüència (MHz)<input id="calcMhz" type="number" step="0.001" value="145.650"></label><label>Tipus<select id="calcType"><option value="lambda">Longitud d’ona</option><option value="dipol">Dipol ½ ona</option><option value="quarter">¼ d’ona</option></select></label><button class="btn" onclick="calculate()">Calcular</button></div><div id="calcOut" class="freq" style="margin-top:18px">—</div><p style="color:var(--muted)">Resultat teòric aproximat. Una antena real requereix ajustament i mesura.</p></div>`}
function result(mhz,type){const lambda=299.792458/mhz;if(type==='dipol')return `${(lambda*.95).toFixed(2)} m`;if(type==='quarter')return `${(lambda/4*.95).toFixed(2)} m`;return `${lambda.toFixed(2)} m`}
function quickCalc(){const e=document.querySelector('#mhz'),o=document.querySelector('#quickResult');if(e&&o)o.textContent=result(Number(e.value)||145.65,'lambda')}
function calculate(){const m=Number(document.querySelector('#calcMhz').value),t=document.querySelector('#calcType').value;document.querySelector('#calcOut').textContent=result(m,t)}


if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
window.addEventListener('popstate',()=>{route=location.hash.replace('#','')||'home';render()});
backBtn.addEventListener('click',goBack);
document.querySelectorAll('.bottom-nav button').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.route)));
render();
