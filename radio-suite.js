/* QSOcat · Mòduls ampliats de radioafició
   Integra APRS amb clau pròpia, telemetria ISS, directoris digitals i accés a les eines existents.
   No incorpora claus API compartides ni transmet cap dada sense acció de l'usuari. */
(function(){
 const $=s=>document.querySelector(s);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const panel=(title,body)=>'<section class="panel"><h3>'+title+'</h3>'+body+'</section>';
 const btn=(label,fn,cls='btn')=>'<button class="'+cls+'" onclick="'+fn+'">'+label+'</button>';
 const style=`
 .suite-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .suite-card{display:flex;flex-direction:column;gap:7px;text-align:left;padding:15px;min-height:112px;border:1px solid var(--line,#29425c);border-radius:15px;background:var(--card,#10243a);color:var(--text,#eef5fc)}
 .suite-card .emoji{font-size:1.55rem}.suite-card b{font-size:.98rem}.suite-card small{color:var(--muted);line-height:1.35}
 .suite-tag{display:inline-flex;padding:4px 8px;border-radius:20px;background:#193b56;color:#a9d8f3;font-size:.7rem;font-weight:800}
 .suite-note{font-size:.8rem;color:var(--muted);line-height:1.5}
 .suite-form{display:grid;gap:10px}.suite-form label{display:grid;gap:5px;font-size:.85rem;font-weight:700}
 .suite-form input{width:100%;box-sizing:border-box}.suite-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
 .suite-data{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .suite-data>div{background:var(--surface,#0b1c2d);border-radius:10px;padding:10px;min-width:0}
 .suite-data small{display:block;color:var(--muted);font-size:.72rem}.suite-data b{display:block;margin-top:4px;overflow-wrap:anywhere}
 @media(max-width:370px){.suite-grid{grid-template-columns:1fr}}
 `;
 const st=document.createElement('style');st.textContent=style;document.head.appendChild(st);
 function go(r){if(typeof nav==='function')nav(r);else location.hash=r}
 window.radioHubView=function(){
  screen.innerHTML=shell('Centre radioaficionat','Les vuit àrees de QSOcat en un únic espai')+
  '<div class="panel"><span class="suite-tag">QSOcat · EINES CONNECTADES</span><p class="suite-note">Accés ràpid a les funcions existents i als nous mòduls. Les dades en directe necessiten connexió; el registre i les preferències es conserven al dispositiu.</p></div>'+
  '<div class="suite-grid">'+
  '<button class="suite-card" onclick="nav(\'nearby\')"><span class="emoji">📡</span><b>1. Repetidors intel·ligents</b><small>GPS, distància, orientació i perfil del terreny</small></button>'+
  '<button class="suite-card" onclick="nav(\'propagation\')"><span class="emoji">☀️</span><b>2. Propagació</b><small>Flux solar, taques, Kp i bandes HF</small></button>'+
  '<button class="suite-card" onclick="nav(\'mapView\')"><span class="emoji">🗺️</span><b>3. Mapa radioelèctric</b><small>Mapa i filtres de repetidors</small></button>'+
  '<button class="suite-card" onclick="nav(\'aprs\')"><span class="emoji">📍</span><b>4. APRS</b><small>Consulta d’estacions mitjançant aprs.fi</small></button>'+
  '<button class="suite-card" onclick="nav(\'satellites\')"><span class="emoji">🛰️</span><b>5. Satèl·lits</b><small>Posició ISS i recursos de seguiment</small></button>'+
  '<button class="suite-card" onclick="nav(\'log\')"><span class="emoji">📒</span><b>6. Llibre de contactes</b><small>Registre local de QSO i mapa de contactes</small></button>'+
  '<button class="suite-card" onclick="nav(\'tools\')"><span class="emoji">🧰</span><b>7. Eines RF</b><small>Calculadores i utilitats de ràdio</small></button>'+
  '<button class="suite-card" onclick="nav(\'digital\')"><span class="emoji">🔊</span><b>8. Modes digitals</b><small>DMR, D-STAR, C4FM i M17</small></button>'+
  '</div>'+
  panel('També tens a mà','<div class="suite-actions">'+btn('Mode ràdio','nav(\'radio\')')+btn('DX Cluster','nav(\'dxCluster\')','btn secondary')+btn('Manual Baofeng','nav(\'manual\')','btn secondary')+'</div>');
 };
 window.aprsView=function(){
  const key=localStorage.getItem('qsocat-aprs-key')||'';
  const calls=localStorage.getItem('qsocat-aprs-calls')||localStorage.getItem('qsocat-call')||'';
  screen.innerHTML=shell('APRS','Consulta d’estacions i posicions')+
   panel('Consulta d’estacions','<p class="suite-note">La consulta directa d’APRS.fi requereix una clau API personal gratuïta i connexió a Internet. La clau queda guardada només en aquest dispositiu.</p><div class="suite-form"><label>Clau API aprs.fi<input id="aprsKey" type="password" autocomplete="off" placeholder="Enganxa la teva clau" value="'+esc(key)+'"></label><label>Indicatius (separats per comes)<input id="aprsCalls" autocapitalize="characters" placeholder="EA3XXX, EA3YYY" value="'+esc(calls)+'"></label></div><div class="suite-actions">'+btn('Desar i consultar','aprsLookup()')+btn('Obrir mapa APRS','aprsOpenMap()','btn secondary')+'</div><div id="aprsResults" class="suite-note" aria-live="polite"></div>')+
   panel('Què podràs veure','<ul><li>Indicatiu de l’estació</li><li>Última posició rebuda i hora</li><li>Coordenades i altitud, quan estiguin disponibles</li><li>Enllaç al mapa per veure el context</li></ul>')+
   '<p class="suite-note">APRS.fi és un servei extern. La cobertura i l’antiguitat de les posicions depenen de les estacions i passarel·les que hagin rebut el senyal. QSOcat no descodifica trames APRS per ràdio directament.</p>';
 };
 window.aprsLookup=async function(){
  const key=$('#aprsKey')?.value.trim()||'',calls=$('#aprsCalls')?.value.trim().toUpperCase()||'',out=$('#aprsResults');
  if(!key||!calls){if(out)out.textContent='Introdueix la clau API i almenys un indicatiu.';return}
  localStorage.setItem('qsocat-aprs-key',key);localStorage.setItem('qsocat-aprs-calls',calls);
  if(out)out.textContent='Consultant APRS.fi…';
  try{
   const url=new URL('https://api.aprs.fi/api/get');
   url.search=new URLSearchParams({name:calls,what:'loc',apikey:key,format:'json'}).toString();
   const res=await fetch(url.toString(),{cache:'no-store'});
   if(!res.ok)throw Error('HTTP '+res.status);
   const data=await res.json();
   if(data.result!=='ok')throw Error(data.description||'La consulta no ha estat acceptada');
   const entries=Array.isArray(data.entries)?data.entries:[];
   if(!entries.length){out.innerHTML='No s’han trobat posicions per als indicatius indicats.';return}
   out.innerHTML=entries.map(e=>{
    const lat=Number(e.lat),lon=Number(e.lng),valid=Number.isFinite(lat)&&Number.isFinite(lon);
    const when=e.time?new Date(Number(e.time)*1000).toLocaleString('ca-ES'):'Hora no indicada';
    const map=valid?'https://www.google.com/maps?q='+encodeURIComponent(lat+','+lon):'https://aprs.fi/';
    return '<div class="row"><div><b>'+esc(e.name||'Estació')+'</b><small>'+when+'</small><small>'+(valid?lat.toFixed(5)+', '+lon.toFixed(5):'Posició no disponible')+(e.altitude?' · '+esc(e.altitude)+' m':'')+'</small></div><a href="'+map+'" target="_blank" rel="noopener">Mapa ↗</a></div>';
   }).join('');
  }catch(e){out.textContent='No s’ha pogut consultar APRS.fi: '+(e.message||'error de connexió')+'. Comprova la clau, els indicatius i la connexió. També pots obrir el mapa públic.'}
 };
 window.aprsOpenMap=function(){
  const calls=$('#aprsCalls')?.value.trim()||localStorage.getItem('qsocat-aprs-calls')||'';
  const url='https://aprs.fi/#!call='+encodeURIComponent(calls||'')+'&timerange=3600&tail=3600';
  window.open(url,'_blank','noopener');
 };
 window.satellitesView=function(){
  screen.innerHTML=shell('Satèl·lits','Seguiment bàsic i recursos orbitals')+
   '<div id="issPanel" class="panel"><span class="suite-tag">ISS · OBJECTE NORAD 25544</span><p class="suite-note">Consultant la posició actual…</p></div>'+
   panel('Seguiment i passades','<p class="suite-note">La posició en directe de l’ISS és una dada orbital, no una predicció de passada visible des de la teva ubicació. Per calcular passades locals, configura el teu locator en Configuració i utilitza un servei orbital amb dades TLE actualitzades.</p><div class="suite-actions">'+btn('Actualitzar posició ISS','satRefresh()')+'<a class="btn secondary" href="https://www.n2yo.com/?s=25544" target="_blank" rel="noopener">Predicció ISS ↗</a><a class="btn secondary" href="https://www.amsat.org/status/" target="_blank" rel="noopener">Estat satèl·lits AMSAT ↗</a></div>')+
   panel('Directoris de satèl·lits','<ul><li><a href="https://db.satnogs.org/" target="_blank" rel="noopener">SatNOGS DB</a> — satèl·lits, freqüències i modes</li><li><a href="https://celestrak.org/NORAD/elements/" target="_blank" rel="noopener">CelesTrak TLE</a> — elements orbitals</li><li><a href="https://www.amsat.org/" target="_blank" rel="noopener">AMSAT</a> — activitat i informació amateur</li></ul>')+
   '<p class="suite-note">Les freqüències publicades poden canviar. Verifica sempre l’estat i el pla de freqüències abans de transmetre.</p>';
  satRefresh();
 };
 window.satRefresh=async function(){
  const el=$('#issPanel');if(!el)return;el.innerHTML='<span class="suite-tag">ISS · NORAD 25544</span><p class="suite-note">Actualitzant posició…</p>';
  try{
   const r=await fetch('https://api.wheretheiss.at/v1/satellites/25544',{cache:'no-store'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const d=await r.json(),lat=Number(d.latitude),lon=Number(d.longitude),alt=Number(d.altitude),vel=Number(d.velocity);
   if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Dades no vàlides');
   const map='https://www.google.com/maps?q='+encodeURIComponent(lat+','+lon);
   el.innerHTML='<span class="suite-tag">ISS · POSICIÓ ACTUAL</span><div class="suite-data"><div><small>Latitud</small><b>'+lat.toFixed(3)+'°</b></div><div><small>Longitud</small><b>'+lon.toFixed(3)+'°</b></div><div><small>Altitud</small><b>'+alt.toFixed(1)+' km</b></div><div><small>Velocitat</small><b>'+vel.toFixed(0)+' km/h</b></div></div><p class="suite-note">Dada rebuda: '+new Date().toLocaleTimeString('ca-ES')+'. La posició es refresca quan prems Actualitzar.</p><a class="btn" href="'+map+'" target="_blank" rel="noopener">Veure posició al mapa ↗</a>';
  }catch(e){el.innerHTML='<span class="suite-tag">ISS</span><p class="suite-note">No s’ha pogut obtenir la posició actual. Comprova la connexió i torna-ho a provar. També pots utilitzar N2YO o SatNOGS.</p>'}
 };
 window.digitalView=function(){
  screen.innerHTML=shell('Modes digitals','Guies i directoris per a xarxes digitals')+
   '<div class="panel"><span class="suite-tag">IMPORTANT PER AL TEU EQUIP</span><p class="suite-note">El Baofeng UV-21 Pro que utilitzes és un equip FM analògic. No descodifica DMR, D-STAR ni C4FM/Fusion. Aquesta secció serveix per consultar xarxes, repetidors i informació abans de fer servir un equip compatible.</p></div>'+
   panel('DMR','<p>Identificació per ID, color code, ranura (TS1/TS2) i talkgroups.</p><ul><li><a href="https://brandmeister.network/" target="_blank" rel="noopener">BrandMeister</a> — xarxa i talkgroups</li><li><a href="https://www.radioid.net/" target="_blank" rel="noopener">RadioID</a> — consulta i registre d’ID</li><li><a href="https://www.dmr-marc.net/" target="_blank" rel="noopener">DMR-MARC</a> — informació de xarxa</li></ul>')+
   panel('D-STAR','<p>Mode digital Icom amb indicatius, reflector, gateway i configuració UR/RPT.</p><a href="https://www.dstarusers.org/repeaters.php" target="_blank" rel="noopener">Directori de repetidors D-STAR ↗</a>')+
   panel('C4FM / Yaesu System Fusion','<p>Mode digital de Yaesu, amb opcions DN/VW i xarxa WIRES-X segons l’equip i el repetidor.</p><a href="https://www.yaesu.com/" target="_blank" rel="noopener">Documentació oficial Yaesu ↗</a>')+
   panel('M17','<p>Mode digital de veu i dades obert, amb especificacions i implementacions comunitàries.</p><a href="https://m17project.org/" target="_blank" rel="noopener">M17 Project ↗</a>')+
   panel('Comprova abans de transmetre','<ul><li>Mode digital exacte admès pel teu equip</li><li>Freqüència RX/TX i desplaçament autoritzats</li><li>Color Code / Time Slot / Talkgroup o reflector</li><li>Indicatiu i ID correctes</li><li>Normativa i condicions d’ús del repetidor</li></ul>');
 };
})();
