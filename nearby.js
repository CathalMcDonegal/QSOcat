/* QSOcat · A prop meu: cercador de repetidors */
let nearbyPosition=null, nearbyMap=null, nearbyResults=[], nearbyBand='ALL', nearbyMode='ALL';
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
 if(!navigator.geolocation){nearbyStatus('Aquest navegador no ofereix geolocalització. Cerca una població manualment.');return}
 nearbyStatus('Sol·licitant permís d’ubicació…');
 navigator.geolocation.getCurrentPosition(pos=>{
  nearbyPosition={lat:pos.coords.latitude,lon:pos.coords.longitude,label:'La meva ubicació'};
  nearbyRender();
 },err=>{
  nearbyStatus(err.code===1?'Permís denegat. Activa’l al navegador o cerca una població manualment.':'No s’ha pogut determinar la ubicació. Prova la cerca manual.');
 },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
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
  nearbyPosition={lat:Number(data[0].lat),lon:Number(data[0].lon),label:data[0].display_name.split(',').slice(0,3).join(',')};
  nearbyRender();
 }catch(e){nearbyStatus('No s’ha pogut fer la cerca. Comprova la connexió i torna-ho a provar.')}
}
function nearbyRender(){
 nearbyResults=nearbyCalculate();
 const best=nearbyResults[0],nearest=nearbyResults.slice().sort((a,b)=>a.km-b.km)[0];
 let h=shell('A prop meu','Recomanació de repetidors segons la teva ubicació');
 h+='<div class="panel nearby-location"><div class="nearby-loc-head"><div><b>📍 '+esc(nearbyPosition?.label||'Ubicació no seleccionada')+'</b><small>'+(nearbyPosition?'Ubicació disponible':'Activa el GPS o cerca una població')+'</small></div><span class="pill">'+(nearbyPosition?'LOCALITZAT':'GPS')+'</span></div>';
 h+='<div class="actions" style="margin-top:12px"><button class="btn" onclick="nearbyGPS()">◎ Utilitzar la meva ubicació</button><button class="btn secondary" onclick="nearbyManual()">⌕ Cercar població</button></div>';
 h+='<div id="nearbyManual" class="form" style="margin-top:10px;display:none"><label>Municipi o adreça<input id="nearbyPlaceInput" placeholder="Ex. Santa Pau, Girona" onkeydown="if(event.key===\\'Enter\\')nearbySearch()"></label><button class="btn" onclick="nearbySearch()">Cercar</button></div><p id="nearbyStatus" class="nearby-status">El GPS es calcula al dispositiu. La cerca manual envia el nom del municipi al servei de geocodificació.</p></div>';
 h+='<div class="panel"><div class="form"><label>Banda<select onchange="nearbyFilter(\\'band\\',this.value)"><option value="ALL" '+(nearbyBand==='ALL'?'selected':'')+'>VHF i UHF</option><option value="VHF" '+(nearbyBand==='VHF'?'selected':'')+'>Només VHF</option><option value="UHF" '+(nearbyBand==='UHF'?'selected':'')+'>Només UHF</option></select></label><label>Mode<select onchange="nearbyFilter(\\'mode\\',this.value)"><option value="ALL" '+(nearbyMode==='ALL'?'selected':'')+'>Tots els modes</option><option value="FM" '+(nearbyMode==='FM'?'selected':'')+'>FM analògic (Baofeng)</option><option value="DMR" '+(nearbyMode==='DMR'?'selected':'')+'>DMR</option><option value="D-STAR" '+(nearbyMode==='D-STAR'?'selected':'')+'>D-STAR</option><option value="C4FM" '+(nearbyMode==='C4FM'?'selected':'')+'>C4FM</option></select></label></div></div>';
 if(!nearbyPosition)h+='<div class="panel empty">Indica una ubicació per veure els repetidors ordenats per proximitat i recomanació.</div>';
 else{
  h+='<div class="nearby-highlight"><small>RECOMANACIÓ ORIENTATIVA PER PROVAR</small><b>'+(best?esc(best.r.call+' · '+best.r.name):'Cap repetidor disponible')+'</b><span>'+(best?best.km.toFixed(1)+' km · '+nearbyCompass(best.bearing)+' · '+best.r.band+' · '+esc(best.r.mode):'')+'</span><p>Prioritza distància i abast orientatiu declarat. No és una predicció de cobertura real ni té en compte les muntanyes.</p>'+(best?'<button class="btn" onclick="openRepeater('+best.i+')">Obrir fitxa i configuració</button>':'')+'</div>';
  h+='<div class="panel"><b>📏 Més proper geogràficament</b><p style="margin:5px 0 0;color:var(--muted)">'+(nearest?esc(nearest.r.call+' · '+nearest.r.name)+' — '+nearest.km.toFixed(1)+' km':'—')+'</p></div>';
  h+='<div class="panel map-panel"><div id="nearbyMap" class="rep-map"></div><small class="nearby-status">La teva posició i els repetidors propers. Les ubicacions aproximades poden tenir desviacions.</small></div>';
  h+='<div class="list">'+nearbyResults.map(x=>'<button class="row nearby-row" onclick="openRepeater('+x.i+')"><div><b>'+esc(x.r.call)+' · '+esc(x.r.name)+'</b><small>'+x.km.toFixed(1)+' km · '+nearbyCompass(x.bearing)+' · RX '+x.r.rx+' MHz · '+esc(x.r.mode)+'</small><small>'+esc(x.r.area)+(x.r.approxLocation?' · posició aproximada':'')+'</small></div><span class="pill">'+x.r.band+'</span></button>').join('')+'</div>';
  h+='<div class="panel nearby-disclaimer">⚠️ <b>Important sobre la cobertura</b><p>La distància, l’altitud i l’abast publicat serveixen per prioritzar què provar. QSOcat encara no calcula perfils del terreny ni obstacles. Un repetidor més llunyà pot funcionar millor. El Baofeng UV-21 Pro treballa amb FM analògic i no descodifica DMR, D-STAR ni C4FM.</p></div>';
 }
 screen.innerHTML=h;
 if(nearbyPosition&&window.L)nearbyDrawMap();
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
function nearby(){nearbyRender()}
