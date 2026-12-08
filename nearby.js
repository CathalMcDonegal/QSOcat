/* QSOcat · A prop meu: cercador de repetidors */
function nearbyLoadSavedPosition(){
 try{
  const p=JSON.parse(localStorage.getItem('qsocat-pos')||'null');
  if(p&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))&&Math.abs(Number(p.lat))<=90&&Math.abs(Number(p.lon))<=180)
   return {lat:Number(p.lat),lon:Number(p.lon),label:p.label||'Darrera ubicació desada',accuracy:Number(p.accuracy)||null,savedAt:Number(p.t)||null};
 }catch(e){}
 return null;
}
let nearbyPosition=nearbyLoadSavedPosition(), nearbyMap=null, nearbyResults=[], nearbyBand='ALL', nearbyMode='FM';
function nearbyDistanceKm(a,b){
 const R=Math.PI/180,p1=a[0]*R,p2=b[0]*R,dp=(b[0]-a[0])*R,dl=(b[1]-a[1])*R;
 const h=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
function nearbyBearing(a,b){
 const R=Math.PI/180,p1=a[0]*R,p2=b[0]*R,dl=(b[1]-a[1])*R;
 return (Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl))/R+360)%360;
}
function nearbyCompass(d){return ['N','NE','E','SE','S','SO','O','NO'][Math.round(d/45)%8]}
function nearbyPoint(r){
 if(typeof repeaterLatLon==='function')return repeaterLatLon(r);
 if(Number.isFinite(Number(r.lat))&&Number.isFinite(Number(r.lon)))return [Number(r.lat),Number(r.lon)];
 return locatorToLatLon(r.locator);
}
function nearbyModeMatches(r){
 if(nearbyMode==='ALL')return true;
 const m=String(r.mode||'').toUpperCase();
 if(nearbyMode==='FM')return m.includes('FM')&&!/DMR|D-STAR|C4FM/.test(m);
 return m.includes(nearbyMode);
}
function nearbyCalculate(){
 if(!nearbyPosition)return [];
 return repeaters.map((r,i)=>{
  const p=nearbyPoint(r);if(!p)return null;
  const km=nearbyDistanceKm([nearbyPosition.lat,nearbyPosition.lon],p);
  const bearing=nearbyBearing([nearbyPosition.lat,nearbyPosition.lon],p);
  const coverage=Number(r.coverageKm)||(r.band==='VHF'?55:32),height=Number(r.heightM)||0;
  const heightFactor=height>1000?0.88:(height>500?0.95:1);
  return {r:r,i:i,p:p,km:km,bearing:bearing,score:km/Math.sqrt(Math.max(coverage,10))*heightFactor};
 }).filter(Boolean).filter(x=>(nearbyBand==='ALL'||x.r.band===nearbyBand)&&nearbyModeMatches(x.r)).sort((a,b)=>a.score-b.score);
}
function nearbyStatus(s){const e=document.querySelector('#nearbyStatus');if(e)e.textContent=s}
function nearbyFilter(k,v){if(k==='band')nearbyBand=v;else nearbyMode=v;nearbyRender()}
function nearbyManual(){const e=document.querySelector('#nearbyManual');if(e)e.style.display='grid';document.querySelector('#nearbyPlaceInput')?.focus()}
function nearbyGPS(){
 if(!window.isSecureContext){nearbyStatus('La ubicació només funciona en una connexió segura (HTTPS). Obre QSOcat des de la seva adreça oficial.');return}
 if(!navigator.geolocation){nearbyStatus('Aquest navegador no ofereix geolocalització. Utilitza la cerca manual de municipi.');return}
 nearbyStatus('Sol·licitant permís d’ubicació al mòbil…');
 try{
  navigator.geolocation.getCurrentPosition(pos=>{
   const lat=Number(pos.coords.latitude),lon=Number(pos.coords.longitude);
   if(!Number.isFinite(lat)||!Number.isFinite(lon)){nearbyStatus('El GPS ha retornat unes coordenades no vàlides. Prova la cerca manual.');return}
   nearbyPosition={lat,lon,label:'La meva ubicació',accuracy:pos.coords.accuracy,savedAt:Date.now()};try{localStorage.setItem('qsocat-pos',JSON.stringify({lat:nearbyPosition.lat,lon:nearbyPosition.lon,label:nearbyPosition.label,accuracy:nearbyPosition.accuracy,t:Date.now()}))}catch(e){}
   nearbyRender();
  },err=>{
   const msg=err.code===1?'Permís d’ubicació denegat. Autoritza la ubicació per a QSOcat a la configuració del navegador o utilitza la cerca manual.':err.code===2?'El mòbil no ha pogut obtenir la posició. Activa la ubicació/GPS i torna-ho a provar, o cerca un municipi.':'El GPS ha trigat massa a respondre. Activa la ubicació del mòbil o utilitza la cerca manual.';
   nearbyStatus(msg);
  },{enableHighAccuracy:true,timeout:25000,maximumAge:120000});
 }catch(e){nearbyStatus('No s’ha pogut iniciar el GPS. Comprova els permisos del navegador o utilitza la cerca manual.')}
}
async function nearbySearch(){
 const q=(document.querySelector('#nearbyPlaceInput')?.value||'').trim();
 if(!q){nearbyStatus('Escriu un municipi o una adreça.');return}
 nearbyStatus('Cercant la població…');
 try{
  const res=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(q),{headers:{'Accept-Language':'ca'}});
  if(!res.ok)throw new Error('search');
  const data=await res.json();
  if(!data.length){nearbyStatus('No s’ha trobat aquesta ubicació. Prova amb municipi i comarca.');return}
  nearbyPosition={lat:Number(data[0].lat),lon:Number(data[0].lon),label:data[0].display_name.split(',').slice(0,3).join(','),savedAt:Date.now()};try{localStorage.setItem('qsocat-pos',JSON.stringify({lat:nearbyPosition.lat,lon:nearbyPosition.lon,label:nearbyPosition.label,accuracy:nearbyPosition.accuracy,t:Date.now()}))}catch(e){}
  nearbyRender();
 }catch(e){nearbyStatus('No s’ha pogut fer la cerca. Comprova la connexió i torna-ho a provar.')}
}
function nearbyRender(){
 nearbyResults=nearbyCalculate();
 const best=nearbyResults[0],nearest=nearbyResults.slice().sort((a,b)=>a.km-b.km)[0];
 let h=shell('A prop meu','Recomanació de repetidors segons la teva ubicació');
 h+='<div class="panel nearby-location"><div class="nearby-loc-head"><div><b>📍 '+esc(nearbyPosition?.label||'Ubicació no seleccionada')+'</b><small>'+(nearbyPosition?(nearbyPosition.savedAt?'Darrera ubicació recuperada · '+new Date(nearbyPosition.savedAt).toLocaleString('ca-ES'):'Ubicació disponible'):'Activa el GPS o cerca una població')+'</small></div><span class="pill">'+(nearbyPosition?'LOCALITZAT':'GPS')+'</span></div>'; 
 h+='<div class="actions" style="margin-top:12px"><button class="btn" onclick="nearbyGPS()">◎ Utilitzar la meva ubicació</button><button class="btn secondary" onclick="nearbyManual()">⌕ Cercar població</button></div>';
 h+='<div id="nearbyManual" class="form" style="margin-top:10px;display:grid"><label>Municipi o adreça<input id="nearbyPlaceInput" placeholder="Ex. Santa Pau, Girona" onkeydown="if(event.key===\'Enter\')nearbySearch()"></label><button class="btn" onclick="nearbySearch()">Cercar</button></div><p id="nearbyStatus" class="nearby-status">El GPS es calcula al dispositiu. La cerca manual envia el nom del municipi al servei de geocodificació.</p></div>';
 h+='<details class="advanced-panel nearby-filters"><summary>⚙️ Filtres de banda i mode</summary><div class="form"><label>Banda<select onchange="nearbyFilter(\'band\',this.value)"><option value="ALL" '+(nearbyBand==='ALL'?'selected':'')+'>VHF i UHF</option><option value="VHF" '+(nearbyBand==='VHF'?'selected':'')+'>Només VHF</option><option value="UHF" '+(nearbyBand==='UHF'?'selected':'')+'>Només UHF</option></select></label><label>Mode<select onchange="nearbyFilter(\'mode\',this.value)"><option value="ALL" '+(nearbyMode==='ALL'?'selected':'')+'>Tots els modes</option><option value="FM" '+(nearbyMode==='FM'?'selected':'')+'>FM analògic (Baofeng)</option><option value="DMR" '+(nearbyMode==='DMR'?'selected':'')+'>DMR</option><option value="D-STAR" '+(nearbyMode==='D-STAR'?'selected':'')+'>D-STAR</option><option value="C4FM" '+(nearbyMode==='C4FM'?'selected':'')+'>C4FM</option></select></label></div></details>';
 if(!nearbyPosition)h+='<div class="panel empty">Indica una ubicació per veure els repetidors ordenats per proximitat i recomanació.</div>';
 else{
  h+='<div class="nearby-highlight"><small>RECOMANACIÓ ORIENTATIVA PER PROVAR</small><b>'+(best?esc(best.r.call+' · '+best.r.name):'Cap repetidor disponible')+'</b><span>'+(best?best.km.toFixed(1)+' km · '+nearbyCompass(best.bearing)+' · '+best.r.band+' · '+esc(best.r.mode):'')+'</span><p>Prioritza distància i abast orientatiu declarat. No és una predicció de cobertura real ni té en compte les muntanyes.</p>'+(best?'<button class="btn" onclick="openRepeater('+best.i+')">Obrir fitxa i configuració</button>':'')+'</div>';
  h+='<div class="panel"><b>📏 Més proper geogràficament</b><p style="margin:5px 0 0;color:var(--muted)">'+(nearest?esc(nearest.r.call+' · '+nearest.r.name)+' — '+nearest.km.toFixed(1)+' km':'—')+'</p></div>';
  h+='<div class="panel map-panel"><h3>🗺️ Mapa de proximitat</h3><div id="nearbyMap" class="rep-map"></div><small class="nearby-status">La teva posició i els repetidors propers. Les ubicacions aproximades poden tenir desviacions.</small></div>';
  h+=(nearbyResults.length?'<div class="list">'+nearbyResults.map(x=>'<div class="row nearby-row"><div class="nearby-result-main"><button class="nearby-open" onclick="openRepeater('+x.i+')"><b>'+esc(x.r.call)+' · '+esc(x.r.name)+'</b></button><small>'+x.km.toFixed(1)+' km · '+nearbyCompass(x.bearing)+' · RX '+x.r.rx+' MHz · '+esc(x.r.mode)+'</small><small>'+esc(x.r.area)+(x.r.approxLocation?' · posició aproximada':'')+'</small><button class="nearby-profile-btn" onclick="nearbyTerrainProfile('+x.i+')">⛰️ Analitzar perfil del terreny</button><div id="nearbyProfile'+x.i+'"></div></div><span class="pill">'+x.r.band+'</span></div>').join('')+'</div>':'<div class="panel empty">No hi ha repetidors amb coordenades vàlides per a aquesta selecció.</div>');
  h+='<div class="panel nearby-disclaimer">⚠️ <b>Important sobre la cobertura</b><p>La distància i l’abast publicat només orienten. Pots calcular el perfil del terreny de cada repetidor; aquesta consulta envia les coordenades a Open-Meteo. El model de 90 m no substitueix una predicció de cobertura ni incorpora l’alçada real de les antenes. El Baofeng UV-21 Pro treballa amb FM analògic i no descodifica DMR, D-STAR ni C4FM.</p></div>';
 }
 screen.innerHTML=h;
 if(nearbyPosition&&window.L)nearbyDrawMap();
}

async function nearbyTerrainProfile(index){
 const item=nearbyResults.find(x=>x.i===index),box=document.querySelector('#nearbyProfile'+index);
 if(!item||!box)return;
 box.innerHTML='<p class="nearby-status">Consultant el model digital del terreny…</p>';
 try{
  const start=[nearbyPosition.lat,nearbyPosition.lon],end=item.p;
  const count=Math.min(100,Math.max(20,Math.ceil(item.km)+1));
  const lats=[],lons=[];
  for(let n=0;n<count;n++){
   const t=n/(count-1);
   lats.push((start[0]+(end[0]-start[0])*t).toFixed(5));
   lons.push((start[1]+(end[1]-start[1])*t).toFixed(5));
  }
  const params=new URLSearchParams({latitude:lats.join(','),longitude:lons.join(',')});
  const response=await fetch('https://api.open-meteo.com/v1/elevation?'+params.toString());
  if(!response.ok)throw new Error('elevation');
  const data=await response.json(),values=data.elevation;
  if(!Array.isArray(values)||values.length!==count||values.some(v=>!Number.isFinite(Number(v))))throw new Error('data');
  const min=Math.min(...values),max=Math.max(...values),range=Math.max(20,max-min);
  const pts=values.map((v,n)=>{
   const x=12+n*296/(count-1),y=112-(Number(v)-min)/range*92;
   return x.toFixed(1)+','+y.toFixed(1);
  }).join(' ');
  let peakIndex=0;
  values.forEach((v,n)=>{if(Number(v)>Number(values[peakIndex]))peakIndex=n});
  const peakDistance=item.km*peakIndex/(count-1),peak=Number(values[peakIndex]);
  const startElevation=Number(values[0]),endElevation=Number(values[values.length-1]);
  const ridgeAboveEnds=peak>Math.max(startElevation,endElevation)+30;
  box.innerHTML='<div class="nearby-profile"><b>Perfil del terreny · '+esc(item.r.call)+'</b><div class="nearby-profile-stats"><span>Inici <b>'+Math.round(startElevation)+' m</b></span><span>Punt més alt <b>'+Math.round(peak)+' m</b></span><span>Final <b>'+Math.round(endElevation)+' m</b></span></div><svg viewBox="0 0 320 132" role="img" aria-label="Perfil d\'elevació al llarg del trajecte"><line x1="12" y1="112" x2="308" y2="112" stroke="currentColor" opacity=".35"/><polyline points="'+pts+'" fill="none" stroke="#20b6c8" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><text x="12" y="128" fill="currentColor" font-size="9">0 km</text><text x="308" y="128" fill="currentColor" font-size="9" text-anchor="end">'+item.km.toFixed(1)+' km</text><text x="12" y="10" fill="currentColor" font-size="9">'+Math.round(max)+' m</text><text x="12" y="108" fill="currentColor" font-size="9">'+Math.round(min)+' m</text></svg><p class="nearby-profile-note">'+(ridgeAboveEnds?'El perfil mostra un relleu intermedi que supera l’altitud del terreny als dos extrems. Pot ser un obstacle, però l’efecte real depèn de l’alçada de les antenes.':'No apareix cap cim intermedi clarament més alt que el terreny dels dos extrems; això no garanteix visió radioelèctrica.')+'</p><small>Mostres: '+count+' · Separació mitjana: '+(item.km/(count-1)).toFixed(1)+' km · Model Copernicus GLO-90 (resolució aproximada 90 m). <a href="https://open-meteo.com/en/docs/elevation-api" target="_blank" rel="noopener">Font: Open-Meteo</a>.</small></div>';
 }catch(error){
  box.innerHTML='<p class="nearby-status">No s’ha pogut obtenir el perfil del terreny. Comprova la connexió i torna-ho a provar.</p>';
 }
}

function nearbyDrawMap(){
 const el=document.querySelector('#nearbyMap');if(!el||!window.L)return;
 if(nearbyMap){try{nearbyMap.remove()}catch(e){}}
 nearbyMap=L.map('nearbyMap').setView([nearbyPosition.lat,nearbyPosition.lon],8);
 L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(nearbyMap);
 const bounds=[[nearbyPosition.lat,nearbyPosition.lon]];
 L.circleMarker([nearbyPosition.lat,nearbyPosition.lon],{radius:10,color:'#fff',weight:3,fillColor:'#f59e0b',fillOpacity:1}).addTo(nearbyMap).bindPopup('<b>La teva ubicació</b>');
 nearbyResults.forEach(x=>{
  bounds.push(x.p);
  L.circleMarker(x.p,{radius:7,color:'#fff',weight:2,fillColor:x.r.band==='VHF'?'#00a6c8':'#a855f7',fillOpacity:.95}).addTo(nearbyMap).bindPopup('<b>'+esc(x.r.call)+'</b><br>'+esc(x.r.name)+'<br>'+x.km.toFixed(1)+' km · RX '+x.r.rx+' MHz<br>'+esc(x.r.mode)+(x.r.approxLocation?'<br>Posició aproximada':'')+'<br><button onclick="openRepeater('+x.i+')">Obrir fitxa</button>');
 });
 if(bounds.length>1)nearbyMap.fitBounds(bounds,{padding:[22,22],maxZoom:10});
}
function nearby(){nearbyPosition=nearbyLoadSavedPosition()||nearbyPosition;nearbyRender()}
