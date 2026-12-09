/* QSOcat · Exportador universal CHIRP
   CSV estàndard CHIRP: és un format d'intercanvi, no un fitxer .img específic de ràdio.
   Els canals sense TX verificat s'exporten amb Duplex=off (només recepció).
*/
(function(){
 const KEY='qsocat-chirp-custom-v1';
 const $=s=>document.querySelector(s);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const csvCell=v=>{const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 const numeric=v=>{const n=Number(String(v??'').trim().replace(',','.'));return Number.isFinite(n)?n:null};
 const analog=r=>/^(FM|NFM|AM|USB|LSB|CW)$/i.test(String(r.mode||'').trim());
 const custom=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x:[]}catch{return[]}};
 let chosen=new Set(),filter='ALL',query='';
 let adfRows=[],adfLoaded=false,adfLoading=false;
 const css=`
 .chirp-source{padding:13px;border:1px solid #3a4b60;border-radius:12px;background:#17283a;margin:10px 0;color:#d9e7f3;font-size:.8rem;line-height:1.5}.chirp-source p{margin:7px 0;color:#b5c8d9}.chirp-source a{color:#8fc5ff;text-decoration:underline}.chirp-intro{padding:14px;border:1px solid #24415d;border-radius:14px;background:#10243a;margin:10px 0;color:#dce9f5}
 .chirp-intro p{margin:6px 0;color:#9eb4c9;font-size:.82rem;line-height:1.45}
 .chirp-stats{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
 .chirp-stat{background:#10243a;border:1px solid #24415d;border-radius:10px;padding:8px 11px;font-size:.78rem;color:#a9c2d9}
 .chirp-stat b{color:#fff}
 .chirp-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
 .chirp-tools input,.chirp-tools select,.chirp-form input,.chirp-form select{min-width:0;width:100%;background:#081625;border:1px solid #28435f;color:#fff;border-radius:9px;padding:10px}
 .chirp-list{display:grid;gap:7px;margin:10px 0}
 .chirp-item{display:flex;align-items:center;gap:9px;background:#0c1c2e;border:1px solid #1a344d;border-radius:11px;padding:10px}
 .chirp-item input{width:19px;height:19px;accent-color:#1787ff;flex:0 0 auto}
 .chirp-item .meta{flex:1;min-width:0}
 .chirp-item b{display:block;font-size:.88rem}
 .chirp-item small{display:block;color:#8da7bf;font-size:.72rem;line-height:1.4;overflow-wrap:anywhere}
 .chirp-item .tag{font-size:.65rem;color:#9cc9ff;background:#173858;padding:4px 6px;border-radius:8px}
 .chirp-item.disabled{opacity:.55}
 .chirp-form{display:grid;grid-template-columns:1fr 1fr;gap:9px}
 .chirp-form label{display:grid;gap:5px;font-size:.78rem;color:#a8bdd1}
 .chirp-form .wide{grid-column:1/-1}
 .chirp-warn{padding:10px;border-radius:10px;background:#332a17;color:#f3d9a2;font-size:.78rem;line-height:1.45;margin:10px 0}
 .chirp-ok{padding:10px;border-radius:10px;background:#103326;color:#b9f1d0;font-size:.78rem;line-height:1.45;margin:10px 0}
 @media(max-width:420px){.chirp-tools{grid-template-columns:1fr}.chirp-form{grid-template-columns:1fr}.chirp-form .wide{grid-column:auto}}
 `;
 const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
 function renderAdfRows(){
  const q=($('#adfSearch')?.value||'').trim().toLocaleLowerCase('ca');
  const box=$('#adfRows'),count=$('#adfCount');if(!box)return;
  const rows=adfRows.filter(x=>[x.nom_adf,x.comarques,x.municipis,x.numero_adf].join(' ').toLocaleLowerCase('ca').includes(q));
  if(count)count.textContent=adfLoaded?rows.length+' / '+adfRows.length+' ADF':'Directori no disponible';
  box.innerHTML=rows.length?rows.map(x=>'<article class="chirp-item"><span class="meta"><b>'+esc(x.nom_adf||'ADF sense nom')+'</b><small>ADF '+esc(x.numero_adf||'—')+' · '+esc(x.comarques||'Comarca no indicada')+'</small><small>'+esc(x.municipis||'Municipis no indicats')+'</small></span></article>').join(''):'<p>No s’han trobat ADF amb aquesta cerca.</p>';
 }
 async function loadAdfCatalog(){
  adfLoading=true;
  const box=$('#adfRows');
  try{
   const url='https://analisi.transparenciacatalunya.cat/resource/gjvs-xwsf.json?$limit=500&$order=nom_adf';
   const response=await fetch(url,{headers:{Accept:'application/json'}});
   if(!response.ok)throw new Error('HTTP '+response.status);
   const data=await response.json();
   if(!Array.isArray(data))throw new Error('Resposta de dades no vàlida');
   adfRows=data.map(x=>({numero_adf:x.numero_adf||'',nom_adf:x.nom_adf||'',comarques:x.comarques||'',municipis:x.municipis||''}));
   adfLoaded=true;renderAdfRows();
  }catch(err){
   if(box)box.innerHTML='<p>No s’ha pogut carregar el directori en línia. Pots consultar-lo directament al portal de Dades Obertes de Catalunya mitjançant l’enllaç següent.</p>';
   const count=$('#adfCount');if(count)count.textContent='Sense connexió';
  }finally{adfLoading=false}
 }
 function items(){
  const reps=(window.repeaters||[]).map((r,i)=>({...r,_id:'rep:'+r.id+':'+i,_type:'repeater',_label:r.call+' · '+r.name,_rx:r.rx,_tx:r.tx,_tone:r.tone,_mode:r.mode,_area:r.area||'',_source:r.source||'QSOcat'}));
  const extras=custom().map((r,i)=>({...r,_id:'custom:'+r.id,_type:'custom',_label:r.name,_rx:r.rx,_tx:r.tx,_tone:r.tone,_mode:r.mode,_area:r.category||'Personalitzat',_source:'Afegit per l’usuari'}));
  return reps.concat(extras);
 }
 function supported(x){return analog({mode:x._mode})}
 function visible(){
  const q=query.toLowerCase();
  return items().filter(x=>(filter==='ALL'||(filter==='CUSTOM'?x._type==='custom':filter==='REPEATERS'?x._type==='repeater':filter==='HUNTING'?/caçadors/i.test(x._area):filter==='ADF'?/\bADF\b/i.test(x._area):String(x.band||'').toUpperCase()===filter))&&(!q||[x._label,x._area,x._rx,x._mode,x._source].join(' ').toLowerCase().includes(q)));
 }
 function render(){
  const all=items(),shown=visible(),valid=all.filter(supported),sel=all.filter(x=>chosen.has(x._id)&&supported(x));
  const screen=document.querySelector('#screen');if(!screen)return;
  const listHtml=shown.length?shown.map(x=>{
    const ok=supported(x),checked=chosen.has(x._id),tx=numeric(x._tx),tone=numeric(x._tone),desc='RX '+esc(x._rx)+' MHz · '+(tx!==null?'TX '+esc(x._tx)+' MHz':'només RX')+' · '+esc(x._mode||'—')+(tone!==null&&tone>=60&&tone<=260?' · CTCSS '+esc(x._tone):'');
    return '<label class=\"chirp-item '+(!ok?'disabled':'')+'\"><input type=\"checkbox\" '+(checked&&ok?'checked':'')+' '+(!ok?'disabled':'')+' data-id=\"'+esc(x._id)+'\"><span class=\"meta\"><b>'+esc(x._label)+'</b><small>'+desc+'</small><small>'+esc(x._area)+' · '+esc(x._source)+'</small></span><span class=\"tag\">'+(ok?'CHIRP':'Digital')+'</span></label>';
   }).join(''):'<div class=\"empty\">No hi ha canals per mostrar.</div>';
  screen.innerHTML=(typeof shell==='function'?shell('Programador CHIRP','Tria freqüències, repetidors o canals i crea un CSV de memòries'):'<h2>Programador CHIRP</h2>')+
   '<div class="chirp-intro"><b>📻 Prepara la ràdio des de QSOcat</b><p>Selecciona els repetidors analògics del directori o afegeix freqüències pròpies. Pots combinar-los en un sol fitxer i descarregar només els canals marcats.</p></div>'+
   '<div class="chirp-source"><b>Catàleg territorial: caçadors i ADF</b><p><b>Caçadors:</b> la Representació Territorial de Barcelona de la Federació Catalana de Caça indica que el seu projecte disposa de 150 canals assignats a societats/APC. No són canals lliures ni es publica la taula de freqüències; cada societat només pot utilitzar el canal assignat i amb autorització.</p><p><b>ADF:</b> el 6/11/2026 el SFADF va anunciar una recollida d’informació sobre repetidors i terminals de 80, 150 i 400 MHz, incloent-hi ubicació i cobertura; el termini anunciat era el 30/11/2026. Les freqüències operatives no consten al document públic consultat.</p><p><b>Referències històriques ADF (2017, no operatives):</b> les memòries del SFADF documenten treballs de repetidors de 80 MHz a Espluga de Francolí, Ullastrell, Corbera de Llobregat i Tivissa; també una passarel·la 400/150 al Vallès Occidental i treballs de cobertura al Baix Llobregat. Són antecedents tècnics, no confirmen que les instal·lacions continuïn actives ni quines freqüències utilitzen avui.</p><p><b>Caçadors:</b> la FCC documenta 150 canals assignats a societats/APC a la Territorial de Barcelona, però l’assignació concreta no és un directori públic. El canal només es pot utilitzar a l’APC assignada i amb autorització. No s’importen canals d’altres societats.</p><p><b>Estat de les dades:</b> bandes i xarxes identificades; freqüències exactes i estat actual dels repetidors pendents de confirmació oficial. No s’afegeixen valors inventats ni s’exporten canals desconeguts.</p><p><a href="https://sfadf.org/noticies/el-sfadf-inicia-una-recollida-de-dades-per-millorar-la-xarxa-de-comunicacions-de-les-adf/" target="_blank" rel="noopener">Inventari de comunicacions ADF · SFADF (2026)</a><br><a href="https://sfadf.org/wp-content/uploads/2018/02/Memoria-dactivitats-2016-2017-Final-per-Imprimir.pdf" target="_blank" rel="noopener">Memòria tècnica SFADF 2016–2017 (antecedents històrics)</a><br><a href="https://www.fedecazabarcelona.com/emissores/" target="_blank" rel="noopener">Projecte d’emissores · Federació Catalana de Caça</a><br><a href="https://www.fedecazabarcelona.com/pdf/emissores/1_pdf.pdf" target="_blank" rel="noopener">Normativa d’ús dels canals FCC (document publicat per la Territorial)</a></p></div>'+
   '<section class="chirp-source" id="adfCatalog"><b>Directori territorial d’ADF de Catalunya</b><p>Directori oficial de les 311 agrupacions registrades, amb comarca i municipis. Aquestes dades identifiquen l’àmbit territorial, no les freqüències ni els canals de comunicació.</p><div class="chirp-tools"><input id="adfSearch" type="search" placeholder="Cerca ADF, comarca o municipi"><span id="adfCount" class="chirp-stat">Preparant directori…</span></div><div id="adfRows" class="chirp-list"><p>Carregant dades obertes de la Generalitat…</p></div><p><a href="https://analisi.transparenciacatalunya.cat/ca/Medi-Rural-Pesca/Agrupacions-de-Defensa-Forestal/gjvs-xwsf" target="_blank" rel="noopener">Obrir el conjunt de dades oficial (Dades Obertes Catalunya)</a> · <a href="https://sfadf.org/adfs-de-catalunya/" target="_blank" rel="noopener">Directori del SFADF</a></p></section>'+
   '<div class="chirp-stats"><span class="chirp-stat"><b>'+sel.length+'</b> seleccionats</span><span class="chirp-stat"><b>'+valid.length+'</b> canals exportables</span><span class="chirp-stat"><b>'+all.length+'</b> registres al catàleg</span></div>'+
   '<div class="actions"><button class="btn" onclick="chirpExport()">⬇ Exportar seleccionats ('+sel.length+')</button><button class="btn secondary" onclick="chirpSelectVisible()">Seleccionar visibles</button><button class="btn secondary" onclick="chirpClear()">Netejar selecció</button></div>'+
   '<div class="chirp-tools"><input id="chirpSearch" type="search" placeholder="Cerca indicatiu, municipi o freqüència" value="'+esc(query)+'"><select id="chirpFilter"><option value="ALL">Tots els canals</option><option value="REPEATERS">Repetidors</option><option value="HUNTING">Caçadors</option><option value="ADF">ADF</option><option value="CUSTOM">Els meus canals</option><option value="VHF">VHF</option><option value="UHF">UHF</option></select></div>'+
   '<div class="chirp-list" id="chirpList">'+listHtml+'</div>'+
   '<details class="advanced-panel" open><summary>＋ Afegir una freqüència o canal manualment</summary><div class="chirp-form">'+
   '<label class="wide">Nom del canal (màxim 8 caràcters recomanat)<input id="chirpNewName" maxlength="16" placeholder="Ex. LOCAL1"></label>'+
   '<label>Freqüència RX (MHz)<input id="chirpNewRx" inputmode="decimal" placeholder="145.500" required></label>'+
   '<label>Freqüència TX (MHz)<input id="chirpNewTx" inputmode="decimal" placeholder="Deixa-ho buit per RX només"></label>'+
   '<label>Mode<select id="chirpNewMode"><option>FM</option><option>NFM</option><option>AM</option><option>USB</option><option>LSB</option><option>CW</option></select></label>'+
   '<label>CTCSS TX (Hz)<select id="chirpNewTone"><option value="">Cap</option>'+['67.0','71.9','77.0','79.7','82.5','88.5','94.8','107.2','110.9','114.8','118.8','123.0','127.3','131.8','136.5','141.3','146.2','151.4','156.7','162.2','167.9','173.8','179.9','186.2','192.8','203.5','210.7','218.1','225.7','233.6','241.8','250.3'].map(t=>'<option>'+t+'</option>').join('')+'</select></label>'+
   '<label class="wide">Categoria<select id="chirpNewCategory"><option>Personalitzat</option><option>Caçadors (freqüència facilitada per l’usuari)</option><option>ADF (freqüència facilitada per l’usuari)</option><option>Emergències (només recepció si no tens autorització)</option><option>Simplex radioaficionat</option><option>Altres</option></select></label>'+
   '<div class="wide actions"><button class="btn" onclick="chirpAddCustom()">Afegir al meu catàleg</button></div></div>'+
   '<p class="note">Els canals manuals queden desats només en aquest dispositiu. Si no introdueixes TX, el fitxer bloqueja la transmissió per aquell canal.</p></details>'+
   '<div class="chirp-warn"><b>Important:</b> les freqüències de serveis de caça, ADF, emergències o altres xarxes no són automàticament freqüències de radioaficionat. No transmetis sense autorització. Els modes digitals (DMR, D-STAR, C4FM) es mostren però no s’exporten com si fossin FM analògic.</div>'+
   '<div class="chirp-ok"><b>Com fer-ho:</b> obre CHIRP a l’ordinador → File / Fitxer → Open / Obre i selecciona el CSV. Després obre o descarrega la memòria del model concret de ràdio, copia els canals del CSV i enganxa’ls a la memòria de la ràdio. El CSV no es carrega directament al walkie.</div>';
  const adfSearch=$('#adfSearch');
  if(adfSearch&&!adfSearch.dataset.bound){adfSearch.dataset.bound='1';adfSearch.addEventListener('input',renderAdfRows)}
  if(!adfLoaded&&!adfLoading)loadAdfCatalog();
  const f=$('#chirpFilter');if(f)f.value=filter;
  $('#chirpSearch')?.addEventListener('input',e=>{query=e.target.value;const pos=e.target.selectionStart;render();const n=$('#chirpSearch');n?.focus();n?.setSelectionRange(pos,pos)});
  $('#chirpFilter')?.addEventListener('change',e=>{filter=e.target.value;render()});
  $('#chirpList')?.addEventListener('change',e=>{const id=e.target.dataset.id;if(!id)return;if(e.target.checked)chosen.add(id);else chosen.delete(id);render()});
 }
 function addCustom(){
  const name=($('#chirpNewName')?.value||'').trim().toUpperCase(),rx=numeric($('#chirpNewRx')?.value),txRaw=($('#chirpNewTx')?.value||'').trim(),tx=txRaw?numeric(txRaw):null,mode=$('#chirpNewMode')?.value||'FM',tone=$('#chirpNewTone')?.value||'',category=$('#chirpNewCategory')?.value||'Personalitzat';
  if(!name||rx===null||rx<=0||rx>1300){toast('Indica un nom i una freqüència RX vàlida (MHz).');return}
  if(txRaw&&(tx===null||tx<=0||tx>1300)){toast('La freqüència TX no és vàlida.');return}
  if(tx!==null&&Math.abs(tx-rx)>100){toast('RX i TX semblen massa allunyades. Revisa les dades.');return}
  const arr=custom();const id='u'+Date.now().toString(36);
  arr.push({id,name,rx:rx.toFixed(6).replace(/0+$/,'').replace(/\.$/,''),tx:tx===null?'':tx.toFixed(6).replace(/0+$/,'').replace(/\.$/,''),mode,tone,category});
  localStorage.setItem(KEY,JSON.stringify(arr));chosen.add('custom:'+id);toast('Canal afegit i seleccionat');filter='CUSTOM';query='';render();
 }
 function removeCustom(id){const arr=custom().filter(x=>x.id!==id);localStorage.setItem(KEY,JSON.stringify(arr));chosen.delete('custom:'+id);render()}
 function exportCsv(){
  const selected=items().filter(x=>chosen.has(x._id)&&supported(x));
  if(!selected.length){toast('Selecciona almenys un canal analògic compatible.');return}
  const headers=['Location','Name','Frequency','Duplex','Offset','Tone','rToneFreq','cToneFreq','DtcsCode','DtcsPolarity','RxDtcsCode','CrossMode','Mode','TStep','Skip','Power','Comment','URCALL','RPT1CALL','RPT2CALL','DVCODE'];
  let rxOnly=0;
  const rows=selected.map((x,i)=>{
   const rx=numeric(x._rx),tx=numeric(x._tx),tone=numeric(x._tone),validTone=tone!==null&&tone>=60&&tone<=260;
   if(rx===null||rx<=0)throw new Error('RX invàlida: '+x._label);
   let duplex='off',offset='0.000000';
   if(tx!==null&&tx>0){const delta=tx-rx;if(Math.abs(delta)<0.0000005){duplex='';offset='0.000000'}else if(Math.abs(delta)<=10){duplex=delta>0?'+':'-';offset=Math.abs(delta).toFixed(6)}else{duplex='split';offset=tx.toFixed(6)}}
   else rxOnly++;
   const name=String(x.call||x.name||x._label||'CANAL').replace(/[^A-Z0-9_-]/gi,'').slice(0,8)||'CANAL';
   const comment=[x._label,x._area,x._source,tx===null?'TX no verificat: només recepció':''].filter(Boolean).join(' · ');
   const row=[i+1,name,rx.toFixed(6),duplex,offset,validTone?'Tone':'',validTone?tone.toFixed(1):'88.5',validTone?tone.toFixed(1):'88.5','023','NN','023','',String(x._mode||'FM').toUpperCase(),'5.00','','',comment,'','','',''];
   return row.map(csvCell).join(',');
  });
  const csv='\uFEFF'+headers.join(',')+'\r\n'+rows.join('\r\n')+'\r\n';
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='QSOcat-CHIRP-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  toast(selected.length+' canals exportats'+(rxOnly?' · '+rxOnly+' només recepció':''));
 }
 window.chirpView=render;
 window.chirpExport=()=>{try{exportCsv()}catch(e){toast('Error en exportar: '+e.message)}};
 window.chirpSelectVisible=()=>{visible().filter(supported).forEach(x=>chosen.add(x._id));render()};
 window.chirpClear=()=>{chosen.clear();render()};
 window.chirpAddCustom=addCustom;
 window.chirpRemoveCustom=removeCustom;
 window.addEventListener('qsocat:route',()=>{if(location.hash!=='#chirp')return;render()});
})();
