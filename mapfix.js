/* QSOcat · Mapa de repetidors
   Coordenades precises quan estan disponibles + selecció individual/múltiple.
   Si diversos repetidors comparteixen coordenades, el punt es converteix en un
   marcador agrupat que permet escollir quin repetidor obrir.
*/
function locatorToLatLon(locator){
  const s=String(locator||'').trim().toUpperCase();
  if(s.length<4)return null;
  const A='ABCDEFGHIJKLMNOPQR';
  const fLon=A.indexOf(s[0]), fLat=A.indexOf(s[1]);
  const sqLon=Number(s[2]), sqLat=Number(s[3]);
  if(fLon<0||fLat<0||!Number.isFinite(sqLon)||!Number.isFinite(sqLat)||sqLon<0||sqLon>9||sqLat<0||sqLat>9)return null;
  const lon=-180+(fLon*20)+(sqLon*2)+1;
  const lat=-90+(fLat*10)+sqLat+0.5;
  return [lat,lon];
}
function repeaterCoverageKm(r){return r.coverageKm?Number(r.coverageKm):(r.band==='VHF'?55:32)}
function repeaterHeight(r){const h=Number(r.heightM);return Number.isFinite(h)&&h>0?`${h.toLocaleString('ca-ES')} m`:'—'}
const repeaterColorsVHF=['#00b4d8','#0077b6','#2a9d8f','#00a896','#577590','#219ebc','#48cae4','#118ab2','#06d6a0','#3a86ff','#4cc9f0','#43aa8b','#277da1','#00b4d8'];
const repeaterColorsUHF=['#9b5de5','#f15bb5','#8338ec','#c77dff','#ff4d6d','#e76f51','#ff9f1c','#b5179e','#7209b7','#d946ef','#fb7185','#a855f7','#ec4899','#f97316'];
function repeaterColor(r,i){const p=r.band==='VHF'?repeaterColorsVHF:repeaterColorsUHF;return p[i%p.length]}
function repeaterLatLon(r){const lat=Number(r.lat),lon=Number(r.lon);if(Number.isFinite(lat)&&Number.isFinite(lon))return [lat,lon];return locatorToLatLon(r.locator)}
function getMapSelection(){try{const raw=sessionStorage.getItem('qsocat-map-selection');if(raw){const a=JSON.parse(raw);if(Array.isArray(a)){const valid=a.map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<repeaters.length);if(valid.length>=43&&repeaters.length>43&&Array.from({length:43},(_,i)=>valid.includes(i)).every(Boolean))return repeaters.map((_,i)=>i);return valid}}}catch(e){}return repeaters.map((_,i)=>i)}
function setMapSelection(a){try{sessionStorage.setItem('qsocat-map-selection',JSON.stringify(a))}catch(e){}}
function toggleMapRepeater(i,checked){const s=new Set(getMapSelection());checked?s.add(i):s.delete(i);setMapSelection([...s]);mapView()}
function mapSelectAll(){setMapSelection(repeaters.map((_,i)=>i));mapView()}
function mapSelectNone(){setMapSelection([]);mapView()}
function mapSelectBand(band){setMapSelection(repeaters.map((r,i)=>r.band===band?i:null).filter(i=>i!==null));mapView()}
function repeaterPopup(r,i){const color=repeaterColor(r,i);return `<div class="rep-popup"><div class="rep-popup-head" style="border-left-color:${color}"><b>${esc(r.call)}</b><span class="pill" style="background:${color}">${r.band}</span></div><strong>${esc(r.name)}</strong>${r.approxLocation?'<div class="map-approx">⚠️ Posició aproximada</div>':''}<div class="rep-popup-grid"><span>RX <b>${r.rx} MHz</b></span><span>TX <b>${r.tx} MHz</b></span><span>Mode <b>${esc(r.mode)}</b></span><span>${String(r.tone||"").startsWith("CC")?"Color Code":"CTCSS"} <b>${esc(r.tone)}${String(r.tone||"").startsWith("CC")||r.tone==="—"?"":" Hz"}</b></span><span>Altitud <b>${repeaterHeight(r)}</b></span><span>Abast <b>≈ ${repeaterCoverageKm(r)} km</b></span></div><button onclick="openRepeaterFromMap(${i})">Obrir fitxa</button></div>`}
function repeater(){const r=repeaters[selectedRepeater]||repeaters[0];const color=repeaterColor(r,selectedRepeater);screen.innerHTML=`${shell(r.call,r.name)}<div class="panel repeater-detail"><div class="rep-detail-top"><div><div class="freq">${r.rx} MHz</div><div class="rep-subtitle">Freqüència de recepció · ${r.band}</div></div><span class="rep-band" style="background:${color}">${r.band}</span></div><div class="rep-detail-grid"><div><small>TX / entrada</small><b>${r.tx} MHz</b></div><div><small>Offset</small><b>${esc(r.offset)}</b></div><div><small>${String(r.tone||"").startsWith("CC")?"Color Code":"CTCSS"}</small><b>${esc(r.tone)}${String(r.tone||"").startsWith("CC")||r.tone==="—"?"":" Hz"}</b></div><div><small>Mode</small><b>${esc(r.mode)}</b></div><div><small>Altitud</small><b>${repeaterHeight(r)}</b></div><div><small>Abast aproximat</small><b>≈ ${repeaterCoverageKm(r)} km</b></div><div><small>Zona</small><b>${esc(r.area)}</b></div><div><small>Locator</small><b>${esc(r.locator)}</b></div></div><div class="coverage-note">🗺️ <b>Cobertura orientativa</b><span>El cercle del mapa representa aproximadament aquest abast. No és una predicció de cobertura real.</span></div><div class="actions" style="margin-top:12px"><button class="btn secondary" onclick="copyText('${esc(`QSOcat ${r.call}\nRX ${r.rx} MHz\nTX ${r.tx} MHz\nCTCSS ${r.tone} Hz\nMode ${r.mode}\nAbast aproximat ${repeaterCoverageKm(r)} km\n${r.area}`)}')">📋 Copiar</button><button class="btn" onclick="useRepeater(${selectedRepeater})">📻 Utilitzar aquest repetidor</button><button class="btn secondary" onclick="toggleFav('${r.id}');repeater()">${isFav(r.id)?'★ Treure de favorits':'☆ Afegir a favorits'}</button><button class="btn secondary" onclick="nav('qso')">📒 Registrar QSO</button></div></div><div class="panel"><p style="color:var(--muted)">Font: ${esc(r.source)}. Les dades de repetidors poden canviar; comprova-les abans de transmetre.</p></div>`}
function sameLocationGroups(indices){const groups=[];indices.forEach(i=>{const p=repeaterLatLon(repeaters[i]);if(!p)return;let g=groups.find(x=>Math.abs(x.p[0]-p[0])<0.001&&Math.abs(x.p[1]-p[1])<0.001);if(!g){g={p,indices:[]};groups.push(g)}g.indices.push(i)});return groups}
function groupedPopup(indices){return `<div class="rep-popup"><b>${indices.length} repetidors en aquest punt</b><div class="grouped-reps">${indices.map(i=>{const r=repeaters[i],c=repeaterColor(r,i);return `<button class="grouped-rep" onclick="openRepeaterFromMap(${i})"><span class="rep-color" style="background:${c}"></span><span><b>${esc(r.call)}</b><small>${esc(r.name)} · ${r.rx} MHz · ${r.band}</small></span></button>`}).join('')}</div></div>`}
function mapView(){const selected=getMapSelection(),selectedSet=new Set(selected);screen.innerHTML=`${shell('Mapa de repetidors','Selecciona un o diversos repetidors · la resta no es mostren')}<div class="panel map-filter-panel"><div class="map-filter-head"><div><b>📡 Repetidors visibles</b><small>${selected.length} de ${repeaters.length} seleccionats</small></div><div class="map-filter-actions"><button class="mini-btn" onclick="mapSelectAll()">Tots</button><button class="mini-btn" onclick="mapSelectNone()">Cap</button><button class="mini-btn" onclick="mapSelectBand('VHF')">Només VHF</button><button class="mini-btn" onclick="mapSelectBand('UHF')">Només UHF</button></div></div><div class="rep-selector">${repeaters.map((r,i)=>{const c=repeaterColor(r,i);return `<label class="rep-check"><input type="checkbox" ${selectedSet.has(i)?'checked':''} onchange="toggleMapRepeater(${i},this.checked)"><span class="rep-color" style="background:${c}"></span><span class="rep-check-main"><b>${esc(r.call)}</b><small>${esc(r.name)} · ${r.rx} MHz</small></span><em>${r.band}</em></label>`}).join('')}</div></div><div class="panel map-panel"><div id="repMap" class="rep-map"></div><div class="coverage-legend"><span class="legend-dot"></span><b>Punt = repetidor</b><span class="legend-line"></span><b>Cercle = abast aproximat</b><small>VHF en tons blaus/turquesa · UHF en tons violeta/magenta. Cada repetidor té el seu color.</small></div><div class="map-info">💡 Si diversos repetidors són al mateix lloc, el punt mostra quants n'hi ha i et deixa escollir-ne un.</div></div>`;if(!window.L){document.querySelector('#repMap').innerHTML='<div class="empty">El mapa necessita connexió a Internet. La selecció continua disponible.</div>';return}if(mapInstance){try{mapInstance.remove()}catch(e){}}mapInstance=L.map('repMap',{zoomControl:true}).setView([41.65,1.75],7.5);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(mapInstance);const bounds=[];const groups=sameLocationGroups(selected);groups.forEach(g=>{bounds.push(g.p);if(g.indices.length>1){L.circleMarker(g.p,{radius:12,weight:3,opacity:1,fillOpacity:1,color:'#fff',fillColor:'#111827'}).addTo(mapInstance).bindPopup(groupedPopup(g.indices));return}const i=g.indices[0],r=repeaters[i],color=repeaterColor(r,i),radius=repeaterCoverageKm(r)*1000;L.circle(g.p,{radius,weight:2.5,opacity:.8,fillOpacity:.10,color,fillColor:color}).addTo(mapInstance).bindPopup(repeaterPopup(r,i));L.circleMarker(g.p,{radius:8,weight:3,opacity:1,fillOpacity:1,color:'#fff',fillColor:color}).addTo(mapInstance).bindPopup(repeaterPopup(r,i))});if(bounds.length)mapInstance.fitBounds(bounds,{padding:[25,25],maxZoom:10})}
function openRepeaterFromMap(i){selectedRepeater=i;nav('repeater')}


/* QSOcat · filtres millorats del mapa i accés al directori internacional */
function getRepeaterMapFilters(){
  try{return JSON.parse(sessionStorage.getItem('qsocat-map-filters')||'{}')}catch(e){return {}}
}
function setRepeaterMapFilter(key,value){
  const f=getRepeaterMapFilters();f[key]=value;
  try{sessionStorage.setItem('qsocat-map-filters',JSON.stringify(f))}catch(e){}
  mapView();
}
function mapView(){
  const selected=getMapSelection(),selectedSet=new Set(selected),f=getRepeaterMapFilters();
  const q=String(f.q||'').trim().toLowerCase(),band=f.band||'ALL',mode=f.mode||'ALL';
  const filtered=repeaters.map((r,i)=>({r,i})).filter(x=>
    (!q||[x.r.call,x.r.name,x.r.area,x.r.locator,x.r.mode,x.r.rx,x.r.tx].join(' ').toLowerCase().includes(q))&&
    (band==='ALL'||x.r.band===band)&&
    (mode==='ALL'||String(x.r.mode||'').toUpperCase().includes(mode))
  );
  screen.innerHTML=`${shell('Mapa de repetidors','Filtres, selecció de punts i consulta internacional')}
  <div class="panel map-filter-panel">
    <div class="form">
      <label>Cerca per indicatiu, municipi, locator o freqüència
        <input id="repMapSearch" value="${esc(f.q||'')}" placeholder="Ex. ED3YAK, Barcelona, JN11" onchange="setRepeaterMapFilter('q',this.value)">
      </label>
      <label>Banda
        <select onchange="setRepeaterMapFilter('band',this.value)">
          <option value="ALL" ${band==='ALL'?'selected':''}>Totes les bandes</option>
          <option value="VHF" ${band==='VHF'?'selected':''}>VHF</option>
          <option value="UHF" ${band==='UHF'?'selected':''}>UHF</option>
        </select>
      </label>
      <label>Mode
        <select onchange="setRepeaterMapFilter('mode',this.value)">
          <option value="ALL" ${mode==='ALL'?'selected':''}>Tots els modes</option>
          <option value="FM" ${mode==='FM'?'selected':''}>FM</option>
          <option value="DMR" ${mode==='DMR'?'selected':''}>DMR</option>
          <option value="D-STAR" ${mode==='D-STAR'?'selected':''}>D-STAR</option>
          <option value="C4FM" ${mode==='C4FM'?'selected':''}>C4FM</option>
        </select>
      </label>
    </div>
    <div class="map-filter-head" style="margin-top:12px">
      <div><b>${filtered.length} resultats</b><small>${selected.length} repetidors seleccionats al mapa</small></div>
      <div class="map-filter-actions">
        <button class="mini-btn" onclick="mapSelectAll()">Tots</button>
        <button class="mini-btn" onclick="mapSelectNone()">Cap</button>
        <button class="mini-btn" onclick="mapSelectBand('VHF')">VHF</button>
        <button class="mini-btn" onclick="mapSelectBand('UHF')">UHF</button>
      </div>
    </div>
    <div class="rep-selector">${filtered.map(({r,i})=>{
      const c=repeaterColor(r,i);
      return `<label class="rep-check"><input type="checkbox" ${selectedSet.has(i)?'checked':''} onchange="toggleMapRepeater(${i},this.checked)">
      <span class="rep-color" style="background:${c}"></span>
      <span class="rep-check-main"><b>${esc(r.call)}</b><small>${esc(r.name)} · ${r.rx} MHz · ${esc(r.mode||r.band)}</small></span><em>${r.band}</em></label>`;
    }).join('')||'<div class="empty">No hi ha repetidors que coincideixin amb aquests filtres.</div>'}</div>
  </div>
  <div class="panel map-panel"><div id="repMap" class="rep-map"></div>
    <div class="coverage-legend"><span class="legend-dot"></span><b>Punt = repetidor</b><span class="legend-line"></span><b>Cercle = abast orientatiu</b></div>
    <p class="map-info">Les posicions poden ser aproximades quan només hi ha locator Maidenhead. Comprova sempre RX, TX i tons abans de transmetre.</p>
  </div>
  <div class="panel">
    <b>Directori internacional de Radio Club Quixots</b>
    <p style="color:var(--muted)">La font consultada publica un directori de 500 repetidors d'Espanya, Portugal i Andorra, amb VHF, UHF i DMR. La pàgina carrega el catàleg de manera dinàmica; per evitar copiar dades incompletes o coordenades inventades, mantinc aquest accés directe a la font original.</p>
    <a class="btn" href="https://radioclubquijotes.org/repetidores/" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none">🌍 Obrir directori complet (500 repetidors)</a>
  </div>`;
  if(!window.L){document.querySelector('#repMap').innerHTML='<div class="empty">El mapa necessita connexió a Internet. La llista i els filtres continuen disponibles.</div>';return}
  if(mapInstance){try{mapInstance.remove()}catch(e){}}
  mapInstance=L.map('repMap',{zoomControl:true}).setView([40.3,-4.5],5.5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(mapInstance);
  const visible=selected.filter(i=>filtered.some(x=>x.i===i));
  const bounds=[];
  sameLocationGroups(visible).forEach(g=>{
    bounds.push(g.p);
    if(g.indices.length>1){
      L.circleMarker(g.p,{radius:12,weight:3,opacity:1,fillOpacity:1,color:'#fff',fillColor:'#111827'}).addTo(mapInstance).bindPopup(groupedPopup(g.indices));
      return;
    }
    const i=g.indices[0],r=repeaters[i],color=repeaterColor(r,i);
    L.circle(g.p,{radius:repeaterCoverageKm(r)*1000,weight:2,opacity:.8,fillOpacity:.10,color,fillColor:color}).addTo(mapInstance).bindPopup(repeaterPopup(r,i));
    L.circleMarker(g.p,{radius:8,weight:3,opacity:1,fillOpacity:1,color:'#fff',fillColor:color}).addTo(mapInstance).bindPopup(repeaterPopup(r,i));
  });
  if(bounds.length)mapInstance.fitBounds(bounds,{padding:[25,25],maxZoom:9});
}
