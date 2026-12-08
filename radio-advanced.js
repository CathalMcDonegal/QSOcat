/* QSOcat · Funcions avançades: APRS al mapa, passades ISS i enllaç VHF/UHF */
(function(){
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const savedPos=()=>{try{const p=JSON.parse(localStorage.getItem('qsocat-pos')||'null');if(p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lon))return {lat:+p.lat,lon:+p.lon,label:p.label||'Ubicació desada'};}catch(e){}return null};
 const panel=(t,b)=>'<section class="panel"><h3>'+t+'</h3>'+b+'</section>';
 const action=(t,fn)=>'<button class="btn" onclick="'+fn+'">'+t+'</button>';
 const secondary=(t,url)=>'<a class="btn secondary" href="'+url+'" target="_blank" rel="noopener">'+t+'</a>';
 const css=document.createElement('style');css.textContent='.adv-map{height:340px;min-height:280px;border-radius:12px;overflow:hidden}.adv-muted{font-size:.78rem;color:var(--muted);line-height:1.5}.adv-statgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.adv-stat{padding:10px;border-radius:10px;background:var(--surface,#0b1c2d)}.adv-stat small{display:block;color:var(--muted)}.adv-stat b{display:block;margin-top:3px}.adv-pass{padding:10px 0;border-bottom:1px solid var(--line,#29425c)}.adv-pass:last-child{border:0}.adv-form{display:grid;gap:10px}.adv-form label{display:grid;gap:5px;font-size:.84rem}.adv-form input,.adv-form select{width:100%;box-sizing:border-box}.adv-map-wrap{margin-top:12px}';document.head.appendChild(css);
 let aprsMap=null;
 window.aprsView=function(){
  const key=localStorage.getItem('qsocat-aprs-key')||'',calls=localStorage.getItem('qsocat-aprs-calls')||'';
  screen.innerHTML=shell('APRS','Estacions rebudes a través de la xarxa APRS.fi')+
   panel('Consulta APRS','<p class="adv-muted">Per carregar estacions al mapa cal una clau API personal d’APRS.fi. Es desa únicament al navegador d’aquest dispositiu. La consulta és de recepció; QSOcat no transmet trames APRS.</p><div class="adv-form"><label>Clau API APRS.fi<input id="aprsKey" type="password" autocomplete="off" value="'+esc(key)+'" placeholder="Clau personal"></label><label>Indicatius o ALL per consultar estacions properes<input id="aprsCalls" autocapitalize="characters" value="'+esc(calls)+'" placeholder="EA3XXX, EA3YYY"></label></div><div class="actions">'+action('Consultar i mostrar al mapa','aprsLookup()')+secondary('Obrir APRS.fi','https://aprs.fi/')+'</div><p id="aprsResults" class="adv-muted" aria-live="polite"></p><div id="aprsMap" class="adv-map adv-map-wrap"></div>')+
   panel('Privacitat i cobertura','<p class="adv-muted">La consulta envia la clau API i els indicatius introduïts a APRS.fi. Amb ALL, el servei pot retornar estacions disponibles a la seva xarxa; no equival a totes les estacions de la zona ni a una recepció directa del teu equip.</p>');
 };
 window.aprsLookup=async function(){
  const key=document.querySelector('#aprsKey')?.value.trim()||'',calls=(document.querySelector('#aprsCalls')?.value.trim()||'ALL').toUpperCase(),out=document.querySelector('#aprsResults');
  if(!key||!calls){if(out)out.textContent='Introdueix la clau API i un o més indicatius separats per comes.';return}
  localStorage.setItem('qsocat-aprs-key',key);localStorage.setItem('qsocat-aprs-calls',calls);
  if(out)out.textContent='Consultant APRS.fi…';
  try{
   const url=new URL('https://api.aprs.fi/api/get');url.search=new URLSearchParams({name:calls,what:'loc',apikey:key,format:'json',limit:'100'}).toString();
   const res=await fetch(url.toString(),{cache:'no-store'});if(!res.ok)throw Error('HTTP '+res.status);
   const data=await res.json();if(data.result!=='ok')throw Error(data.description||'Resposta no vàlida');
   const entries=(Array.isArray(data.entries)?data.entries:[]).filter(e=>Number.isFinite(+e.lat)&&Number.isFinite(+(e.lng??e.lon)));
   if(!entries.length){if(out)out.textContent='No s’han trobat posicions per aquesta consulta.';return}
   if(!window.L){if(out)out.textContent='S’han rebut '+entries.length+' estacions, però el mapa necessita connexió a Leaflet.';return}
   if(aprsMap){try{aprsMap.remove()}catch(e){}}
   aprsMap=L.map('aprsMap').setView([+entries[0].lat,+(entries[0].lng??entries[0].lon)],6);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(aprsMap);
   const bounds=[];
   entries.forEach(e=>{
    const lat=+e.lat,lon=+(e.lng??e.lon),name=esc(e.name||'Estació'),time=e.time?new Date(+e.time*1000).toLocaleString('ca-ES'):'Hora no indicada';
    bounds.push([lat,lon]);
    L.circleMarker([lat,lon],{radius:7,color:'#fff',weight:2,fillColor:'#0891b2',fillOpacity:.95}).addTo(aprsMap).bindPopup('<b>'+name+'</b><br>'+lat.toFixed(5)+', '+lon.toFixed(5)+'<br>'+time+(e.altitude?'<br>Altitud: '+esc(e.altitude)+' m':''));
   });
   if(bounds.length>1)aprsMap.fitBounds(bounds,{padding:[20,20],maxZoom:11});
   if(out)out.textContent='Estacions representades: '+entries.length+'. Dades de l’última posició coneguda, no necessàriament en directe.';
  }catch(e){if(out)out.textContent='No s’ha pogut consultar APRS.fi: '+(e.message||'error de connexió')+'. Revisa la clau, el límit de consultes i la connexió.'}
 };
 function observer(){
  const p=savedPos();if(p)return p;
  const locator=localStorage.getItem('qsocat-own-locator')||'';
  if(typeof maidenheadToLatLon==='function'){const ll=maidenheadToLatLon(locator);if(ll)return {lat:ll[0],lon:ll[1],label:'Locator '+locator}}
  return null;
 }
 function fmtTime(d){return d.toLocaleString('ca-ES',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
 function satellitePasses(lat,lon,tle1,tle2){
  if(!window.satellite)throw Error('No s’ha carregat la biblioteca orbital satellite.js');
  const sat=window.satellite,satrec=sat.twoline2satrec(tle1,tle2),passes=[];
  const now=new Date(),end=new Date(now.getTime()+24*3600*1000);
  const obs={latitude:sat.degreesToRadians(lat),longitude:sat.degreesToRadians(lon),height:0};
  let active=null,previous=null;
  for(let t=now.getTime();t<=end.getTime();t+=30000){
   const date=new Date(t),pv=sat.propagate(satrec,date);
   if(!pv.position||typeof pv.position==='boolean')continue;
   const gmst=sat.gstime(date),look=sat.ecfToLookAngles(obs,sat.eciToEcf(pv.position,gmst));
   const el=sat.radiansToDegrees(look.elevation),az=(sat.radiansToDegrees(look.azimuth)+360)%360;
   if(el>10&&!active)active={aos:date,maxEl:el,maxAz:az,peak:date};
   if(active&&el>active.maxEl){active.maxEl=el;active.maxAz=az;active.peak=date}
   if(active&&el<=10){active.los=previous||date;passes.push(active);active=null;if(passes.length>=8)break}
   previous=date;
  }
  return passes;
 }
 window.satellitesView=function(){
  const p=observer();
  screen.innerHTML=shell('Satèl·lits','ISS en directe i properes passades sobre la teva ubicació')+
   '<div id="issPanel" class="panel"><p class="adv-muted">Carregant posició orbital…</p></div>'+
   panel('Properes passades de l’ISS',(!p?'<p class="adv-muted">Per calcular passades locals, activa la ubicació a «A prop meu» o desa el locator a Configuració.</p>'+'<button class="btn" onclick="nav(&#39;nearby&#39;)">Configurar ubicació</button>':'<p class="adv-muted">Ubicació utilitzada: '+esc(p.label)+' ('+p.lat.toFixed(3)+', '+p.lon.toFixed(3)+'). Passades amb elevació màxima superior a 10° durant les pròximes 24 hores.</p><div id="issPasses" class="adv-muted">Descarregant elements orbitals actualitzats…</div>'))+
   panel('Altres recursos','<div class="actions">'+secondary('SatNOGS DB','https://db.satnogs.org/')+secondary('AMSAT','https://www.amsat.org/status/')+secondary('CelesTrak TLE','https://celestrak.org/NORAD/elements/')+'</div><p class="adv-muted">Les freqüències i els modes dels satèl·lits poden canviar. Verifica sempre l’estat operatiu i les condicions abans de transmetre.</p>');
  issPosition();if(p)loadPasses(p);
 };
 async function issPosition(){
  const el=document.querySelector('#issPanel');if(!el)return;
  try{
   const r=await fetch('https://api.wheretheiss.at/v1/satellites/25544',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
   const d=await r.json();el.innerHTML='<span class="suite-tag">ISS · POSICIÓ ACTUAL</span><div class="adv-statgrid"><div class="adv-stat"><small>Latitud</small><b>'+Number(d.latitude).toFixed(3)+'°</b></div><div class="adv-stat"><small>Longitud</small><b>'+Number(d.longitude).toFixed(3)+'°</b></div><div class="adv-stat"><small>Altitud</small><b>'+Number(d.altitude).toFixed(1)+' km</b></div><div class="adv-stat"><small>Velocitat</small><b>'+Number(d.velocity).toFixed(0)+' km/h</b></div></div><p class="adv-muted">Posició actualitzada: '+new Date().toLocaleTimeString('ca-ES')+'</p>'+secondary('Veure ISS al mapa','https://www.google.com/maps?q='+encodeURIComponent(d.latitude+','+d.longitude));
  }catch(e){el.innerHTML='<p class="adv-muted">No s’ha pogut consultar la posició de l’ISS. Comprova la connexió i torna-ho a provar.</p>'}
 }
 async function loadPasses(p){
  const el=document.querySelector('#issPasses');if(!el)return;
  try{
   const r=await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE',{cache:'no-store'});if(!r.ok)throw Error('TLE HTTP '+r.status);
   const lines=(await r.text()).trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   const i1=lines.findIndex(x=>x.startsWith('1 '));if(i1<0||!lines[i1+1]?.startsWith('2 '))throw Error('TLE no disponible');
   const passes=satellitePasses(p.lat,p.lon,lines[i1],lines[i1+1]);
   if(!passes.length){el.textContent='No s’han trobat passades amb elevació superior a 10° en les pròximes 24 hores. Pot haver-hi passades més baixes.';return}
   el.innerHTML=passes.map((x,i)=>'<div class="adv-pass"><b>Passada '+(i+1)+'</b><div>Inici: '+fmtTime(x.aos)+'</div><div>Màxima elevació: '+x.maxEl.toFixed(0)+'° · Azimut: '+x.maxAz.toFixed(0)+'°</div><div>Final: '+fmtTime(x.los)+'</div></div>').join('')+'<p class="adv-muted">Càlcul aproximat amb elements TLE de CelesTrak i model SGP4 (satellite.js). L’orografia, els edificis i l’horitzó local poden reduir la visibilitat. Actualitza per obtenir TLE recents.</p>';
  }catch(e){el.textContent='No s’han pogut calcular les passades: '+(e.message||'error de dades')+'. Consulta N2YO o torna-ho a provar.'}
 }
 window.vhfPropagationView=function(){
  const p=savedPos();
  const reps=typeof repeaters!=='undefined'?repeaters:[];
  const options=reps.map((r,i)=>'<option value="'+i+'">'+esc(r.call+' · '+r.name+' · '+r.rx+' MHz')+'</option>').join('');
  screen.innerHTML=shell('Propagació VHF/UHF','Perfil del terreny, horitzó radioelèctric i zona de Fresnel')+
   panel('Punt d’origen','<p class="adv-muted">'+(p?'Ubicació desada: '+esc(p.label)+' ('+p.lat.toFixed(4)+', '+p.lon.toFixed(4)+')':'Encara no tens una ubicació desada. Ves a «A prop meu» i activa el GPS o cerca un municipi.')+'</p>'+(!p?'<button class="btn" onclick="nav(&#39;nearby&#39;)">Configurar ubicació</button>':'')+'<div class="adv-form"><label>Repetidor<select id="vhfRep">'+options+'</select></label><label>Freqüència de càlcul<select id="vhfFreq"><option value="145.5">VHF · 145 MHz</option><option value="438.5">UHF · 438 MHz</option></select></label><label>Alçada antena local sobre el terreny (m)<input id="vhfLocalH" type="number" min="1" max="100" value="2"></label><label>Alçada antena repetidor sobre el terreny (m)<input id="vhfRemoteH" type="number" min="1" max="150" value="10"></label></div><div class="actions">'+action('Analitzar enllaç','vhfAnalyse()')+'</div><div id="vhfResult" aria-live="polite"></div>')+
   panel('Com interpretar el resultat','<p class="adv-muted">El perfil usa elevacions digitals d’Open-Meteo al llarg del trajecte. Calcula una aproximació geomètrica de la línia de visió i del 60% de la primera zona de Fresnel, amb refracció estàndard aproximada (factor k=4/3). No és un simulador de cobertura: no incorpora potència, sensibilitat, diagrama d’antena, vegetació, edificis ni interferències. L’alçada de l’antena del repetidor és un valor editable estimat, no una dada verificada.</p>');
 };
 window.vhfAnalyse=async function(){
  const out=document.querySelector('#vhfResult'),p=savedPos(),i=Number(document.querySelector('#vhfRep')?.value),r=(typeof repeaters!=='undefined'?repeaters:[])[i];
  if(!out)return;if(!p){out.textContent='Primer configura la teva ubicació a «A prop meu».';return}
  if(!r||!Number.isFinite(+r.lat)||!Number.isFinite(+r.lon)){out.textContent='Aquest repetidor no té coordenades verificables.';return}
  const h1=Math.max(1,Math.min(100,Number(document.querySelector('#vhfLocalH')?.value)||2)),h2=Math.max(1,Math.min(150,Number(document.querySelector('#vhfRemoteH')?.value)||10)),mhz=Number(document.querySelector('#vhfFreq')?.value)||145.5;
  out.innerHTML='<p class="adv-muted">Consultant el perfil d’elevació…</p>';
  try{
   const R=6371,rad=Math.PI/180,lat1=p.lat*rad,lat2=Number(r.lat)*rad,dl=(Number(r.lon)-p.lon)*rad;
   const a=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dl/2)**2,dist=2*R*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)),count=Math.min(100,Math.max(25,Math.ceil(dist*2)));
   const lats=[],lons=[];for(let n=0;n<count;n++){const t=n/(count-1);lats.push((p.lat+(Number(r.lat)-p.lat)*t).toFixed(5));lons.push((p.lon+(Number(r.lon)-p.lon)*t).toFixed(5))}
   const q=new URLSearchParams({latitude:lats.join(','),longitude:lons.join(',')});
   const res=await fetch('https://api.open-meteo.com/v1/elevation?'+q.toString());if(!res.ok)throw Error('HTTP '+res.status);
   const d=await res.json(),e=d.elevation;if(!Array.isArray(e)||e.length!==count)throw Error('Perfil no vàlid');
   const start=Number(e[0])+h1,end=Number(e[count-1])+h2,lambda=299.792458/mhz,km=dist;
   let worst=Infinity,worstIndex=0,blocked=false,pts=[],minClear=Infinity;
   for(let n=1;n<count-1;n++){
    const t=n/(count-1),x=km*t,terrain=Number(e[n]),earthBulge=(x*(km-x))/(2*6371*(4/3))*1000;
    const ray=start+(end-start)*t-earthBulge,clear=ray-terrain;
    const fresnel=Math.sqrt(lambda*(x*1000)*((km-x)*1000)/(km*1000))*0.6;
    if(clear<worst){worst=clear;worstIndex=n}
    minClear=Math.min(minClear,clear-fresnel);
    if(clear<0)blocked=true;
    const mn=Math.min(...e),mx=Math.max(...e),y=112-(terrain-mn)/Math.max(20,mx-mn)*92;
    pts.push((12+n*296/(count-1)).toFixed(1)+','+y.toFixed(1));
   }
   const verdict=blocked?'El perfil mostra terreny per sobre de la línia de visió geomètrica.':minClear<0?'La línia de visió pot estar lliure, però no hi ha el marge del 60% de Fresnel en tot el trajecte.':'El perfil no mostra obstacles sobre la línia de visió i hi ha marge geomètric aproximat de Fresnel.';
   const state=blocked?'Obstacle de terreny possible':minClear<0?'Marge Fresnel insuficient':'Geometria favorable';
   out.innerHTML='<div class="panel"><span class="suite-tag">'+state+'</span><div class="adv-statgrid"><div class="adv-stat"><small>Distància</small><b>'+dist.toFixed(1)+' km</b></div><div class="adv-stat"><small>Banda calculada</small><b>'+mhz.toFixed(1)+' MHz</b></div><div class="adv-stat"><small>Obstacle més crític</small><b>'+Math.max(0,-worst).toFixed(0)+' m sobre la línia</b></div><div class="adv-stat"><small>Marge mínim Fresnel 60%</small><b>'+minClear.toFixed(0)+' m</b></div></div><p>'+verdict+'</p><p class="adv-muted">Perfil: '+esc(r.call)+' · '+esc(r.name)+'. Altures d’antena utilitzades: '+h1+' m i '+h2+' m. Mostres: '+count+'. Model d’elevació aproximat.</p><svg viewBox="0 0 320 132" role="img" aria-label="Perfil topogràfic del trajecte"><line x1="12" y1="112" x2="308" y2="112" stroke="currentColor" opacity=".3"/><polyline points="'+pts.join(' ')+'" fill="none" stroke="#20b6c8" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><text x="12" y="128" fill="currentColor" font-size="9">0 km</text><text x="308" y="128" fill="currentColor" font-size="9" text-anchor="end">'+dist.toFixed(1)+' km</text></svg><p class="adv-muted">Estimació de perfil, no predicció real de recepció. Les coordenades del repetidor poden ser aproximades. Verifica la la ubicació i les dades tècniques abans de transmetre.</p></div>';
  }catch(e){out.innerHTML='<p class="adv-muted">No s’ha pogut calcular el perfil: '+esc(e.message||'error de connexió')+'. Torna-ho a provar amb connexió a Internet.</p>'}
 };
})();