/* INTERFACE */
(function(){
const $ = (s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)];
const D = window.DRUG_BY_ID, G = window.GERM_BY_ID, R = window.REFS;
const esc = s => (s==null?'':String(s)).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TTL = 12*3600*1000; // données patient/antibiogramme effacées automatiquement après 12 h sans modification
const store = { get(k,d){ try{ const v=localStorage.getItem('infectio_'+k); if(!v) return d; const o=JSON.parse(v); if(!o||o.__t===undefined||Date.now()-o.__t>TTL){ localStorage.removeItem('infectio_'+k); return d; } return o.v; }catch(e){ return d; } },
 set(k,v){ try{ localStorage.setItem('infectio_'+k, JSON.stringify({__t:Date.now(), v})); }catch(e){} },
 wipe(){ try{ Object.keys(localStorage).filter(k=>k.startsWith('infectio_')).forEach(k=>localStorage.removeItem(k)); }catch(e){} } };

/* ---------- état ---------- */
let P = store.get('patient', {age:'',sex:'M',weight:'',height:'',creat:'',ucr:'',uvol:'',uhours:24,crclManual:'',eer:'none',effluent:'',grave:false,allergy:'none',neuro:true,valproate:false,nimodipine:false});
let AB = store.get('abg', {sites:['bact'], isolates:[]});
window.__PAT=P;
const saveP=()=>{store.set('patient',P); window.__PAT=P; renderPatientChip();};
const saveAB=()=>store.set('abg',AB);

/* ---------- glossaire : acronymes annotés ---------- */
const GL = window.GLOSS||{};
const NOANN = new Set(['Se','Sp']);
const FT = window.FDR_TERMS||{};
const GKEYS = [...new Set([...Object.keys(GL).filter(k=>k.length>=2 && !NOANN.has(k)), ...Object.keys(FT)])].sort((a,b)=>b.length-a.length);
const GSRC = ('(^|[^A-Za-zÀ-ÿ0-9\\-])(' + GKEYS.map(k=>k.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')).join('|') + ')(?![A-Za-zÀ-ÿ0-9])');
const GRE = new RegExp(GSRC,'g'), GRE1 = new RegExp(GSRC);
function fdrCtx(after,before){ if(/^\s*[=(]/.test(after)) return ''; if(/^\s*:/.test(after)) return /(?:Précoce|précoce|Tardive|tardive)\b[^.;]*$/.test(before)?'bmr':''; for(const [re,k] of (window.FDR_CTX||[])) if(re.test(after)) return k;
 if(/^\s*(?:de |d['’])/.test(after)) return ''; let best='',pos=-1; for(const [re,k] of (window.FDR_BEFORE||[])){ const g=new RegExp(re.source,'g'); let m; while((m=g.exec(before))){ if(m.index>pos){ pos=m.index; best=k; } } } return best; }
function annotate(root){
 const skip = new Set(['SCRIPT','STYLE','INPUT','SELECT','OPTION','TEXTAREA','BUTTON','ABBR','SUMMARY','A']);
 const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode(n){ let p=n.parentNode; while(p && p!==root){ if(skip.has(p.nodeName)|| (p.classList&&p.classList.contains('noabbr'))) return NodeFilter.FILTER_REJECT; p=p.parentNode; } return GRE1.test(n.nodeValue)? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }});
 const nodes=[]; let n; while((n=walker.nextNode())) nodes.push(n);
 nodes.forEach(t=>{ GRE.lastIndex=0; const frag=document.createDocumentFragment(); let last=0, m; const v=t.nodeValue;
   while((m=GRE.exec(v))){ const start=m.index+m[1].length; frag.append(v.slice(last,start)); const a=document.createElement('abbr'); a.textContent=m[2]; const inF=!!(t.parentNode.closest&&t.parentNode.closest('.fdrbox,summary,h2,h3,.tile b')); if(!GL[m[2]] && inF){ frag.append(m[2]); last=start+m[2].length; continue; } if(GL[m[2]]) a.title=GL[m[2]]; a.dataset.g=m[2]; let fk=FT[m[2]]; if(m[2]==='FdR' && !inF){ const blk=t.parentNode.closest&&t.parentNode.closest('li,p,td,.secbody,div'); fk=fdrCtx(v.slice(start+3,start+70), v.slice(Math.max(0,start-70),start)); if(!fk && blk && annotate._blk===blk && !/^\s*[:=(]/.test(v.slice(start+3))) fk=annotate._fk; if(fk){ annotate._blk=blk; annotate._fk=fk; } } if(fk && !inF){ a.dataset.f=fk; a.className='fdr'; } frag.append(a); last=start+m[2].length; }
   frag.append(v.slice(last)); const w=document.createElement('x-g'); w.append(frag); t.parentNode.replaceChild(w,t); });
}
/* ---------- liens automatiques vers les recommandations citées dans le texte (ex. « SPILF 2016 », « RFE SFAR 2026 ») ---------- */
const RORGS='SFAR|SPILF|SRLF|SF2H|HCSP|HAS|ANSM|ESCMID|ESC|IDSA|ECIL|ECMM|EORTC|SSC|SPLF|SFPT|SFPC|CA-SFM|EUCAST|ESICM|CORRUSS|DGS|BTS|EASL|WSES|SCCM|CPIC|NIH|AFU|GPIP|SFD|ASHP|ECDC|OMS|ePOPI|MSGERC|ISHAM|ASM|GFRUP|SFMU|AFC|ADARPEF|PIDS|SIDP|ISAP|ACCP|SIS-E|EMA|MHRA|AEPEI|ERS|EAN|SFGG';
const RLRE=new RegExp('(^|[^A-Za-z0-9])((?:RFE |Recos? )?(?:'+RORGS+')(?:-\\d)?(?:/(?:'+RORGS+'|[A-Z][A-Za-z0-9-]+))*(?: \\(avec [A-Z]+\\))?,? (?:(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) )?((?:19|20)\\d{2})(?:/(?:19|20)\\d{2})?)(?![0-9])','g');
const RL_ALIAS={'ePOPI 2025':'epopi','HAS 2019':'has_carba19','SFAR/SRLF 2017':'sfar_pavm17fr','CA-SFM 2025':'casfm25','CA-SFM 2026':'casfm26','SF2H 2025':'sf2h_resp_faq25','SFAR 2015':'sfar_iia15','SPILF 2015':'spilf_iuas15','SPILF 2021':'spilf_durees21','SPILF 2025':'spilf_perf25','SRLF 2020':'srlf_kt20','SPILF 2017':'spilf_enceph17','IDSA 2026':'idsa_amr26'};
function rlOrgs(tok){ return tok.replace(/^(RFE|Recos?) /,'').replace(/\(avec ([A-Z]+)\)/,'/$1').replace(/,? ((janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) )?(19|20)\d{2}(\/(19|20)\d{2})?$/,'').split('/').map(x=>x.trim()).filter(Boolean); }
function refFor(tok,onPage){
 const t=tok.replace(/^(RFE|Recos?) /,''); const y=(t.match(/(19|20)\d{2}/)||[])[0];
 const orgs=rlOrgs(tok);
 const norm=x=>x.toLowerCase().replace(/[\s,()]+/g,' ').trim();
 let best=[],bs=0;
 for(const [k,v] of Object.entries(R)){ const seg=(v.s||'').split(' — ')[0]; if(!y||!(seg.includes(y)||(!/(19|20)\d{2}/.test(seg)&&(v.s||'').includes(y)))) continue;
   const hay=seg+' | '+(v.soc||''); if(!orgs.every(o=>new RegExp('(^|[^A-Za-z0-9])'+o.replace(/[-]/g,'\\-')+'($|[^A-Za-z0-9])','i').test(hay))) continue;
   const sc=(norm(seg)===norm(t)?4:0)+(onPage.has(k)?2:0)+1; if(sc>bs){bs=sc;best=[k];} else if(sc===bs) best.push(k); }
 if(best.length===1) return best[0];
 if(RL_ALIAS[t]) return RL_ALIAS[t];
 return null;
}
window.__RL_MISS=window.__RL_MISS||{};
const RLRE2=new RegExp('(^|[^A-Za-z0-9/-])((?:'+RORGS+')(?:/(?:'+RORGS+'))*)(?![A-Za-z0-9/-])','g');
function refForOrgs(tok,onPage){ const orgs=tok.split('/'); const c=[...onPage].filter(k=>{ const v=R[k]; if(!v) return false; const hay=(v.s||'').split(' — ')[0]+' | '+(v.soc||''); return orgs.every(o=>new RegExp('(^|[^A-Za-z0-9])'+o.replace(/[-]/g,'\\-')+'($|[^A-Za-z0-9])','i').test(hay)); }); if(c.length===1) return c[0]; if(orgs.length<2) return null; const g=Object.keys(R).filter(k=>{ const v=R[k]; const hay=(v.s||'').split(' — ')[0]+' | '+(v.soc||''); return orgs.every(o=>new RegExp('(^|[^A-Za-z0-9])'+o.replace(/[-]/g,'\\-')+'($|[^A-Za-z0-9])','i').test(hay)); }); return g.length===1?g[0]:null; }
function linkRecos(root){ linkRecos1(root); linkOrgs(root); }
function linkOrgs(root){
 const byUrl={}; for(const [k,v] of Object.entries(R)) byUrl[v.u]=k;
 const onPage=new Set([...root.querySelectorAll('a.ref')].map(a=>byUrl[a.getAttribute('href')]).filter(Boolean));
 const skip=new Set(['SCRIPT','STYLE','INPUT','SELECT','OPTION','TEXTAREA','BUTTON','A','TITLE','H2','H3','SUMMARY']);
 const re1=new RegExp(RLRE2.source);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){ let p=n.parentNode; while(p&&p!==root){ if(skip.has(p.nodeName)||(p.classList&&(p.classList.contains('noabbr')||p.classList.contains('refs')))) return NodeFilter.FILTER_REJECT; p=p.parentNode; } return re1.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT; }});
 const nodes=[]; let n; while((n=walker.nextNode())) nodes.push(n);
 nodes.forEach(t=>{ const v=t.nodeValue; RLRE2.lastIndex=0; let m,last=0,did=false; const frag=document.createDocumentFragment();
  while((m=RLRE2.exec(v))){ const tok=m[2]; const k=refForOrgs(tok,onPage); if(!k) continue; const st=m.index+m[1].length; frag.append(v.slice(last,st)); const a=document.createElement('a'); a.className='recolink noabbr'; a.href=R[k].u; a.target='_blank'; a.rel='noopener'; a.title=R[k].t+' — '+R[k].s; a.textContent=tok; frag.append(a); last=st+tok.length; did=true; }
  if(did){ frag.append(v.slice(last)); t.parentNode.replaceChild(frag,t); } });
}
function linkRecos1(root){
 const byUrl={}; for(const [k,v] of Object.entries(R)) byUrl[v.u]=k;
 const onPage=new Set([...root.querySelectorAll('a.ref')].map(a=>byUrl[a.getAttribute('href')]).filter(Boolean));
 const skip=new Set(['SCRIPT','STYLE','INPUT','SELECT','OPTION','TEXTAREA','BUTTON','A','TITLE']);
 const re1=new RegExp(RLRE.source);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){ let p=n.parentNode; while(p&&p!==root){ if(skip.has(p.nodeName)) return NodeFilter.FILTER_REJECT; p=p.parentNode; } return re1.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT; }});
 const nodes=[]; let n; while((n=walker.nextNode())) nodes.push(n);
 nodes.forEach(t=>{ const v=t.nodeValue; RLRE.lastIndex=0; let m,last=0,did=false; const frag=document.createDocumentFragment();
  while((m=RLRE.exec(v))){ const tok=m[2]; const st=m.index+m[1].length; const mk=(txt,k)=>{ const a=document.createElement('a'); a.className='recolink noabbr'; a.href=R[k].u; a.target='_blank'; a.rel='noopener'; a.title=R[k].t+' — '+R[k].s; a.textContent=txt; return a; };
   const k=refFor(tok,onPage);
   if(k){ frag.append(v.slice(last,st)); frag.append(mk(tok,k)); last=st+tok.length; did=true; continue; }
   const orgs=rlOrgs(tok), y=m[3];
   if(orgs.length>1){ const ks=orgs.map(o=>refFor(o+' '+y,onPage)); if(ks.some(Boolean)){ frag.append(v.slice(last,st)); const pre=(tok.match(/^(RFE|Recos?) /)||[''])[0]; if(pre) frag.append(pre);
     orgs.forEach((o,i)=>{ if(i) frag.append('/'); const isLast=i===orgs.length-1; const txt=isLast? tok.slice(tok.lastIndexOf(o)) : o; frag.append(ks[i]? mk(txt,ks[i]) : txt); });
     last=st+tok.length; did=true; continue; } }
   window.__RL_MISS[tok]=(window.__RL_MISS[tok]||0)+1; }
  if(did){ frag.append(v.slice(last)); t.parentNode.replaceChild(frag,t); } });
}
function gpop(e){ const pop=$('#gpop'); if(e.target.closest('#gpop .popx') || e.target.closest('#gpop a')){ pop.hidden=true; if(e.target.closest('.popx')) return; } const a=e.target.closest('abbr[data-g]'); if(!a){ if(!e.target.closest('#gpop')) pop.hidden=true; return; } e.preventDefault(); pop.innerHTML=(GL[a.dataset.g]?`<b>${esc(a.dataset.g)}</b> : ${esc(GL[a.dataset.g])}`:'')+(a.dataset.f?fdrHTML(a.dataset.f,true):'')+'<button type="button" class="popx" aria-label="Fermer">✕</button>'; pop.hidden=false; pop.scrollTop=0; }
function fdrHTML(k,inPop){ const F=(window.FDR||{})[k]; if(!F) return ''; return `<div class="fdrbox"><div class="fdrt">⚑ ${F.t}</div>${F.blocks.map(b=>`<div class="fdrb"><div class="fdrc">${b.ctx}${b.s==='NAR'?' <span class="tag tnar">NAR</span>':(R[b.s]?` <a class="ref ${R[b.s].lvl}" href="${esc(R[b.s].u)}" target="_blank" rel="noopener">${esc(R[b.s].s.split(' — ')[0].replace(/\s*\(.*?\)/g,'').slice(0,30))}</a>`:'')}</div><ul>${b.items.map(i=>`<li>${i}</li>`).join('')}</ul>${b.note?`<div class="muted small">${b.note}</div>`:''}</div>`).join('')}${inPop?`<div class="fdrl">${F.germ?`<a href="#g-${F.germ}">Fiche germe →</a> · `:''}<a href="#hygiene:fdr">Tous les FdR (Hygiène) →</a></div>`:''}</div>`; }

/* ---------- références ---------- */
function refChips(ids){ if(!ids||!ids.length) return ''; return '<div class="refs">'+ids.filter(i=>R[i]).map(i=>`<a class="ref ${R[i].lvl}" href="${esc(R[i].u)}" target="_blank" rel="noopener" title="${esc(R[i].t)}">${esc(R[i].s.split(' — ')[0].replace(/\s*\(.*?\)/g,'').slice(0,34))}</a>`).join('')+'</div>'; }
function recoRefs(ids){ return (ids||[]).filter(k=>R[k]&&k!=='nar25'&&k!=='gpr'&&!/essai|étude|méta|revue|cohorte|^pk|ecr|in vitro|modèle|lettre|audit|^ma$|cas/i.test(R[k].soc||'')); }
function refList(ids){ return '<ol class="reflist">'+ids.filter(i=>R[i]).map(i=>`<li><a href="${esc(R[i].u)}" target="_blank" rel="noopener">${esc(R[i].t)}</a> — <span class="muted">${esc(R[i].s)}</span></li>`).join('')+'</ol>'; }

/* ---------- patient ---------- */
function patientSummary(){
 const W = weights(P), c = effCrcl(P), b = band(P);
 const parts=[];
 if(W.tbw) parts.push(`${W.tbw} kg${W.bmi?` · IMC ${W.bmi}`:''}${W.obese?' <b class="warn">obèse</b>':''}`);
 if(P.eer==='crrt') parts.push('<b>EER continue</b>'+(P.effluent?` ${P.effluent} mL/kg/h`:''));
 else if(P.eer==='ihd') parts.push('<b>HDI</b>');
 else if(c) parts.push(`ClCr ${c} mL/min${b==='arc'?' <b class="warn">ARC</b>':''}`);
 if(P.grave) parts.push('<b class="danger">choc</b>');
 if(P.allergy!=='none') parts.push('<b class="warn">allergie '+(P.allergy==='severe'?'grave β-lact.':'pénicillines')+'</b>');
 return parts.length? parts.join(' · ') : 'Renseigner le patient';
}
function renderPatientChip(){ const el=$('#patchip'); if(el) el.innerHTML = '👤 '+patientSummary(); }

function viewPatient(){
 const W=weights(P), m=crclMeasured(P);
 const cgT=cockcroft(P,W.tbw), cgA=W.abw?cockcroft(P,W.abw):null, cgL=W.lbw?cockcroft(P,W.lbw):null, cgI=W.ibw?cockcroft(P,W.ibw):null;
 const b=band(P);
 return `<section class="card"><h2>Patient — paramètres utilisés pour les posologies</h2>
 <p class="muted small">🔒 Ces paramètres et les isolats saisis restent uniquement dans ce navigateur (stockage local, aucune photo conservée) et sont <b>effacés automatiquement après 12 h sans modification</b>. <button class="btn ghost" id="wipeall">Effacer maintenant toutes les données</button></p>
 <p class="muted">Stockés uniquement dans ce navigateur. Aucune donnée nominative n'est nécessaire.</p>
 <div class="grid3">
  <label>Âge (ans)<input type="number" data-p="age" value="${esc(P.age)}"></label>
  <label>Sexe<select data-p="sex"><option value="M" ${P.sex==='M'?'selected':''}>Homme</option><option value="F" ${P.sex==='F'?'selected':''}>Femme</option></select></label>
  <label>Poids réel (kg)<input type="number" data-p="weight" value="${esc(P.weight)}"></label>
  <label>Taille (cm)<input type="number" data-p="height" value="${esc(P.height)}"></label>
  <label>Créatininémie (µmol/L)<input type="number" data-p="creat" value="${esc(P.creat)}"></label>
  <label>ClCr imposée (mL/min)<input type="number" data-p="crclManual" value="${esc(P.crclManual)}" placeholder="optionnel"></label>
 </div>
 <h3>Clairance urinaire mesurée (recommandée en réanimation — SFAR/SFPT 2019)</h3>
 <div class="grid3">
  <label>Créatinine urinaire (mmol/L)<input type="number" data-p="ucr" value="${esc(P.ucr)}"></label>
  <label>Volume urinaire (mL)<input type="number" data-p="uvol" value="${esc(P.uvol)}"></label>
  <label>Durée du recueil (h)<input type="number" data-p="uhours" value="${esc(P.uhours)}"></label>
 </div>
 <h3>Épuration extrarénale</h3>
 <div class="grid3">
  <label>Modalité<select data-p="eer"><option value="none" ${P.eer==='none'?'selected':''}>Aucune</option><option value="crrt" ${P.eer==='crrt'?'selected':''}>EER continue (CVVH/CVVHDF)</option><option value="ihd" ${P.eer==='ihd'?'selected':''}>Hémodialyse intermittente</option></select></label>
  <label>Dose d'effluent (mL/kg/h)<input type="number" data-p="effluent" value="${esc(P.effluent)}" placeholder="25–35"></label>
 </div>
 <h3>Contexte</h3>
 <div class="grid3">
  <label class="chk"><input type="checkbox" data-p="grave" ${P.grave?'checked':''}> Choc septique / infection grave</label>
  <label>Allergie<select data-p="allergy"><option value="none" ${P.allergy==='none'?'selected':''}>Aucune connue</option><option value="peni" ${P.allergy==='peni'?'selected':''}>Pénicillines (non grave)</option><option value="severe" ${P.allergy==='severe'?'selected':''}>β-lactamines — grave (IgE/SCAR)</option></select></label>
  <label class="chk"><input type="checkbox" data-p="neuro" ${P.neuro?'checked':''}> Patient cérébrolésé</label>
  <label class="chk"><input type="checkbox" data-p="valproate" ${P.valproate?'checked':''}> Sous acide valproïque</label>
  <label class="chk"><input type="checkbox" data-p="nimodipine" ${P.nimodipine?'checked':''}> Sous nimodipine</label>
  <label class="chk"><input type="checkbox" data-p="stdOk" ${P.stdOk?'checked':''}> Autoriser la posologie standard (souche S, patient stabilisé, hors SNC/BGN non fermentant)</label>
 </div>
 <h3>Résultats</h3>
 <div class="kv">
  <div><span>IMC</span><b>${W.bmi||'—'}</b></div>
  <div><span>Poids idéal (Devine)</span><b>${W.ibw||'—'} kg</b></div>
  <div><span>Poids ajusté (PI + 0,4 × excès)</span><b>${W.abw||'—'} kg</b></div>
  <div><span>Poids maigre (Janmahasatian)</span><b>${W.lbw||'—'} kg</b></div>
  <div><span>Cockcroft (poids réel)</span><b>${cgT??'—'} mL/min</b></div>
  <div><span>Cockcroft (poids ajusté)</span><b>${cgA??'—'} mL/min</b></div>
  <div><span>Cockcroft (poids maigre)</span><b>${cgL??'—'} mL/min</b></div>
  <div><span>Cockcroft (poids idéal)</span><b>${cgI??'—'} mL/min</b></div>
  <div><span>ClCr mesurée (U×V/P)</span><b>${m??'—'} mL/min</b></div>
  <div class="hl"><span>ClCr retenue</span><b>${effCrcl(P)??'—'} mL/min</b></div>
  <div class="hl"><span>Bande posologique</span><b>${b?BAND_L[b]:'—'}</b></div>
 </div>
 <div class="note">Priorité : ClCr imposée > ClCr mesurée > Cockcroft-Gault (poids ajusté si IMC ≥ 30, sinon poids réel). Hyperclairance si ≥ 130 mL/min : fréquente chez le cérébrolésé jeune (HSA, TC) → risque de sous-dosage. Ne pas réduire les β-lactamines pendant les 24 premières heures (SFAR/SFPT 2019). Obésité : poids de dosage par molécule d'après abxbmi / Märtson 2025.</div>
 ${refChips(['sfar_bl2019','abxbmi','goutelle23','martson25','meng23','gpr'])}
 </section>`;
}
function bindPatient(root){
 $('#wipeall',root) && ($('#wipeall',root).onclick=()=>{ store.wipe(); location.reload(); });
 $$('[data-p]',root).forEach(el=>{
  el.addEventListener(el.type==='checkbox'?'change':'input', ()=>{
   const k=el.dataset.p; P[k] = el.type==='checkbox'? el.checked : el.value; saveP();
   if(el.tagName==='SELECT' || el.type==='checkbox') render(); else { clearTimeout(bindPatient.t); bindPatient.t=setTimeout(()=>{ const y=window.scrollY; const f=document.activeElement && document.activeElement.dataset.p; render(); window.scrollTo(0,y); if(f){ const n=$(`[data-p="${f}"]`); if(n){ n.focus(); const v=n.value; if(n.setSelectionRange && n.type==='text') n.setSelectionRange(v.length,v.length);} } }, 700); }
  });
 });
}

/* ---------- carte posologie patient pour une molécule ---------- */
function narLine(d, regKey){
 const N=(window.NARP||{})[d.id]; if(!N) return '';
 const b=band(P); let t='', lab='';
 if(regKey==='snc'){ if(!N.snc) return ''; t=N.snc; lab='doses méningées'; }
 else if(regKey==='std' && d.dose && d.dose.high) return '';
 else if(b==='arc'){ t=N.arc||N.n; lab='hyperclairance > 150 mL/min'; }
 else if(b==='crrt' || b==='ihd'){ t=(N.n||'')+(N.seuil&&/CVVHF|HDI/.test(N.seuil)?' — '+N.seuil:''); lab='EER : posologie de la fonction rénale normale'+(b==='ihd'?' (à vérifier pour l\'HDI avec GPR)':''); }
 else if(b==='m'||b==='s'||b==='es'){ t=(N.n||'')+(N.seuil?` — seuil d'adaptation ${N.seuil} : pleine dose pendant 24 h puis adaptation selon GPR (ligne « Recommandations » ci-dessous)`:''); lab='insuffisance rénale'; }
 else { t=N.n||''; lab='fonction rénale normale'; }
 if(!t) return '';
 return `<div class="narline"><span class="tag tnar">🏥 Protocole NAR</span> <span class="muted">(${lab})</span> ${esc(t)}</div>`;
}
function narBox(d){
 const N=(window.NARP||{})[d.id]; if(!N) return '';
 const r=(l,v)=>v?`<tr><th>${l}</th><td>${esc(v)}</td></tr>`:'';
 return `<div class="narbox"><h3>🏥 Protocole du service (NAR 2025) — prioritaire</h3><table class="tbl">${r('Fonction rénale normale / EER',N.n)}${r('Hyperclairance > 150 mL/min',N.arc)}${r('Insuffisance rénale',N.seuil?'Seuil d\'adaptation : '+N.seuil:'')}${r('Doses méningées',N.snc)}${r('Concentration max.',N.cmax)}${r('Stabilité',N.stab)}${r('Précisions',N.admin)}</table>${N.diff?`<div class="narfiff"><b>Écart avec les recommandations</b> : ${esc(N.diff)}${refChips(recoRefs(d.refs))}</div>`:''}</div>`;
}
function doseBlock(d, regKey, extras=true){
 const b = band(P);
 const ob = window.OBESE[d.id]; const W=weights(P);
 const reg = (d.dose && (d.dose[regKey]||d.dose.std)) || '';
 const calcLine = window.calcDose(d.id, regKey, P);
 let html = `<div class="dose">${narLine(d,regKey)}${(window.NARP||{})[d.id]?'<div class="recolab">Recommandations / RCP :</div>':''}<div><span class="tag ${regKey==='std'&&d.dose.high?'tstd':''}">${regKey==='snc'?'Dose méningée / SNC':regKey==='high'?'Posologie de départ en réanimation (forte posologie)':(d.dose.high?'Posologie standard — désescalade possible (souche S, patient stabilisé, hors SNC)':'Posologie')}</span> ${/<b>|<br>|<i>/.test(reg)? fmtText(reg) : esc(reg)}</div>`;
 if(calcLine) html += `<div class="calc">🧮 ${esc(calcLine)}</div>`;
 if(b && d.renal && d.renal[b]) html += `<div><span class="tag t2">${esc(BAND_L[b])}</span> ${/<b>|<br>/.test(d.renal[b])? fmtText(d.renal[b]) : esc(d.renal[b])}</div>`;
 else if(!b) html += `<div class="muted">Renseigner la fonction rénale / l'EER dans l'onglet Patient pour l'adaptation.</div>`;
 if(P.eer==='crrt' && +P.effluent>35) html += `<div class="warn">Dose d'effluent > 35 mL/kg/h : viser le haut de fourchette, STP.</div>`;
 if(W.obese && ob) html += `<div><span class="tag t3">Obésité (IMC ${W.bmi})</span> ${esc(ob.t)}</div>`;
 if(extras && d.admin) html += `<div class="admin"><b>Administration</b> : ${esc(d.admin.dil)} · ${esc(d.admin.duree)} · stabilité ${d.admin.stab}</div>`;
 if(extras && d.tdm && d.tdm!=='—') html += `<div class="admin"><b>STP</b> : ${esc(d.tdm)} <a href="#pharmaco">→ cibles PK/PD & prélèvements</a></div>`;
 return html+'</div>';
}

/* ---------- MOLÉCULES ---------- */
let molFilter = {type:'all', q:''};
/* ---------- Dépliants génériques (navigation rapide, tout ouvrir/fermer, mémorisation) ---------- */
function foldGet(key){ try{ return JSON.parse(localStorage.getItem('fold:'+key)||'[]'); }catch(e){ return []; } }
document.addEventListener('toggle', e=>{
 const d=e.target; if(!d || !d.matches || !d.matches('details.fold') || d.dataset.nosave) return;
 const k=d.dataset.fk;
 try{ const all=[...document.querySelectorAll(`details.fold[data-fk="${k}"]`)].filter(x=>x.open).map(x=>x.dataset.fid); localStorage.setItem('fold:'+k, JSON.stringify(all)); }catch(err){}
}, true);
/* groups : [id, ico, titre, nombre, html] ; opts.all = tout ouvert (filtre actif, sans mémorisation) ; opts.nav=false pour masquer la barre */
function foldGroups(key, prefix, groups, opts={}){
 const op=foldGet(key), all=!!opts.all;
 const nav = opts.nav===false||all ? '' : `<nav class="jump">${groups.map(([id,ico,t,n])=>`<button type="button" data-jump="${prefix}-${id}">${ico} ${esc(String(t).split(/[,(]/)[0].trim())}${n!=null?` <span class="muted">${n}</span>`:''}</button>`).join('')}<button type="button" data-togall>⇕ Tout ouvrir/fermer</button></nav>`;
 return nav + groups.map(([id,ico,t,n,html])=>`<details class="sec fold" id="${prefix}-${id}" data-fk="${key}" data-fid="${id}"${all?' data-nosave="1"':''}${all||op.includes(id)?' open':''}><summary><span class="ico">${ico}</span>${esc(t)}${n!=null?` <span class="muted small" style="font-weight:500">· ${n}</span>`:''}</summary><div class="secbody">${html}</div></details>`).join('');
}
const MFAM=[
 ['peni','🟢','Pénicillines',d=>d.type==='ab'&&/p[ée]nicilline/i.test(d.cls)],
 ['ceph','🔵','Céphalosporines',d=>d.type==='ab'&&/c[ée]phalosporine/i.test(d.cls)],
 ['carba','🟣','Carbapénèmes et monobactames',d=>d.type==='ab'&&/carbap[ée]n|monobactame/i.test(d.cls)],
 ['amino','🟠','Aminosides',d=>d.type==='ab'&&/aminoside/i.test(d.cls)],
 ['gp','🔴','Anti-Gram + (glycopeptides, lipopeptide, oxazolidinone)',d=>d.type==='ab'&&/glycopeptide|lipopeptide|oxazolidinone/i.test(d.cls)],
 ['fq','🟡','Fluoroquinolones',d=>d.type==='ab'&&/quinolone/i.test(d.cls)],
 ['cyc','🟤','Cyclines',d=>d.type==='ab'&&/cycline/i.test(d.cls)],
 ['mac','⚪','Macrolides, lincosamides et apparentés',d=>d.type==='ab'&&/macrolide|lincosamide|macrocyclique/i.test(d.cls)],
 ['autre','⚫','Autres antibactériens (cotrimoxazole, métronidazole, rifampicine, fosfomycine, colistine…)',d=>d.type==='ab'],
 ['af','🍄','Antifongiques',d=>d.type==='af'],
 ['av','🦠','Antiviraux',d=>d.type==='av']
];
function viewMolecules(){
 const list = window.DRUGS.filter(d=>(molFilter.type==='all'||d.type===molFilter.type) && (!molFilter.q || (d.name+' '+d.cls+' '+(d.alias||[]).join(' ')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(molFilter.q)));
 const used=new Set();
 const tile=d=>`<a class="tile" href="#m-${d.id}"><b>${esc(d.name)}</b><span><i>${esc(d.cls)}</i> — ${(()=>{const t=(d.dose&&(d.dose.high||d.dose.std))||''; return esc(t.slice(0,90))+(t.length>90?'…':'');})()}</span></a>`;
 const groups=MFAM.map(([id,ico,t,f])=>{ const ds=list.filter(d=>!used.has(d.id)&&f(d)); ds.forEach(d=>used.add(d.id)); return [id,ico,t,ds.length,`<div class="tiles">${ds.map(tile).join('')}</div>`]; }).filter(g=>g[3]>0);
 const rest=list.filter(d=>!used.has(d.id)); if(rest.length) groups.push(['x','📋','Autres',rest.length,`<div class="tiles">${rest.map(tile).join('')}</div>`]);
 return `<section class="card"><div class="toolbar">
  <div class="seg">${[['all','Tous'],['ab','Antibactériens'],['af','Antifongiques'],['av','Antiviraux']].map(([k,l])=>`<button class="${molFilter.type===k?'on':''}" data-molt="${k}">${l}</button>`).join('')}</div>
  <input type="search" id="molq" placeholder="Filtrer (nom, classe, abréviation)…" value="${esc(molFilter.q)}"></div>
  <div class="transv"><b>Fiches transversales</b> : <a href="#pharmaco-atx">🧪 Antitoxiniques</a> · <a href="#pharmaco-bio">🧫 Anti-biofilm</a> · <a href="#pharmaco-ivt">💉 Intraventriculaire</a> · <a href="#pharmaco-tox">⚠️ Toxicités & surveillance (encéphalopathie aux β-lactamines…)</a> · <a href="#pharmaco">📈 PK/PD & STP</a> · <a href="#pharmaco:diffusion">🧭 Diffusion tissulaire</a></div>
  ${groups.length? foldGroups('mol','mf',groups,{all:!!molFilter.q}) : '<p class="muted">Aucun résultat.</p>'}
 </section>`;
}

function survHTML(id){
 const S=(window.SURV||{})[id]; if(!S||!S.length) return '';
 return `<details class="sec" id="s-surv" open><summary><span class="ico">🩺</span>Surveillance / particularités</summary><div class="secbody"><div class="survlist">${S.map(x=>`<div class="survit"><div class="survq">${x.q}${x.s==='NAR'?' <span class="tag tnar">NAR</span>':''}</div><div class="survf"><b>Quand</b> : ${x.f}</div><div class="survw"><b>Pourquoi</b> : ${x.w}${/neurolog/i.test(x.q)?' <a href="#pharmaco-tox:neurotox">→ chapitre encéphalopathie</a>':''}</div>${x.s!=='NAR'&&R[x.s]?`<div class="survs"><a class="ref ${R[x.s].lvl}" href="${esc(R[x.s].u)}" target="_blank" rel="noopener">${esc(R[x.s].s.split(' — ')[0].replace(/\s*\(.*?\)/g,'').slice(0,40))}</a></div>`:''}</div>`).join('')}</div><p class="muted small">« Non fixée par le RCP » : le RCP demande la surveillance sans en préciser le rythme.</p></div></details>`;
}
function viewMolecule(id){
 window.__SITES=[]; window.__GERM="";
 const d=D[id]; if(!d) return '<p>Introuvable.</p>';
 const regs = ['high','snc','std'].filter(k=>(d.dose||{})[k]);
 const siteTxt = d.site? Object.entries(d.site).map(([k,v])=>`<span class="pill ${v}">${esc((window.SITES.find(s=>s.id===k)||{l:k}).l)}</span>`).join(' '):'';
 return `<section class="card"><a class="back" href="#molecules">← Anti-infectieux</a>
 <h2>${esc(d.name)} <small class="muted">${esc(d.cls)}</small></h2>
 ${narBox(d)}
 <div class="patbox"><h3>Pour le patient actuel <small class="muted">(${patientSummary()})</small></h3>
  ${regs.map(k=>doseBlock(d,k,false)).join('')}
  <div class="admin"><b>Administration</b> : ${esc(d.admin.dil)} · ${esc(d.admin.duree)} · stabilité ${d.admin.stab}</div>
  ${d.tdm&&d.tdm!=='—'?`<div class="admin"><b>STP</b> : ${esc(d.tdm)} <a href="#pharmaco">→ cibles PK/PD & prélèvements</a></div>`:''}
  ${d.dose&&d.dose.po?`<div class="dose"><span class="tag">Voie orale</span> ${esc(d.dose.po)}</div>`:''}
  ${d.dose&&d.dose.other?`<div class="dose">${esc(d.dose.other)}</div>`:''}
 </div>
 ${['cloxa','cefazoline'].includes(d.id)?'<div class="admin"><b>Cloxacilline ou céfazoline ?</b> <a href="#pharmaco-tox:cfzclox">→ essais CloCeBa et SNAP (efficacité, néphrotoxicité)</a></div>':''}
 ${['colis','amika','genta','tobra','vanco','dapto','polyB'].includes(d.id)?'<div class="admin"><b>Voie intraventriculaire</b> : <a href="#pharmaco-ivt">→ doses, débit de DVE, technique, toxicité</a></div>':''}
 ${['rifam','cipro','levo','dapto','fosfo'].includes(d.id)?'<div class="admin"><b>Anti-biofilm</b> : <a href="#pharmaco-bio">→ rôle sur matériel, règles d\'association, situations</a></div>':''}
 ${['clinda','linez','rifam'].includes(d.id)?'<div class="admin"><b>Antitoxinique</b> : <a href="#pharmaco-atx">→ puissance comparée et schémas</a></div>':''}
 ${(d.cls||'').match(/pénicill|céphalospor|carbapén|monobact/i)?'<div class="admin"><b>Allergie</b> : <a href="#pharmaco-all">→ évaluation de l\'étiquette, chaînes latérales R1, alternatives (ESCMID 2026)</a></div>':''}
 ${survHTML(d.id)}
 <dl class="fiche">
  <dt>Formes</dt><dd>${d.forms}</dd>
  <dt>PK/PD</dt><dd>${d.pkpd}</dd>
  <dt>Spectre</dt><dd>${d.spectre}</dd>
  <dt>Indications privilégiées</dt><dd>${d.indic}</dd>
  <dt>Contre-indications</dt><dd>${d.ci}</dd>
  <dt>Effets indésirables</dt><dd>${d.ei}</dd>
  <dt>Précautions</dt><dd>${d.prec}</dd>
  <dt>Interactions</dt><dd>${d.inter}</dd>
  <dt>Administration</dt><dd>Soluté : ${esc(d.admin.dil)}<br>Mode/durée : ${esc(d.admin.duree)}<br>Stabilité : ${d.admin.stab}</dd>
  <dt>Adaptation rénale / EER</dt><dd><table class="tbl">${Object.entries(d.renal).map(([k,v])=>`<tr class="${band(P)===k?'cur':''}"><th>${esc(BAND_L[k])}</th><td>${/<b>|<br>/.test(v)? fmtText(v) : esc(v)}</td></tr>`).join('')}</table></dd>
  <dt>Obésité</dt><dd>${esc((window.OBESE[d.id]||{}).t||'—')} ${window.OBESE[d.id]?`<span class="muted">(poids de dosage : ${({TBW:'poids total',ABW:'poids ajusté',IBW:'poids idéal',fixed:'dose fixe'})[window.OBESE[d.id].wt]})</span>`:''}</dd>
  <dt>STP</dt><dd>${esc(d.tdm)}</dd>
  <dt>Diffusion LCS</dt><dd>${esc(d.lcr)}</dd>
  <dt>Sites (moteur)</dt><dd>${siteTxt}</dd>
 </dl>
 <h3>Références</h3>${refList([...new Set([...((window.NARP||{})[d.id]?['nar25']:[]), ...d.refs.filter(x=>x!=='nar25'), ...(window.OBESE[d.id]?['abxbmi','martson25']:[]), ...(((window.SURV||{})[d.id])||[]).map(x=>x.s).filter(x=>x!=='NAR')])])}
 </section>`;
}

/* ---------- GERMES ---------- */
let germQ='';
/* Dépliants par famille de germes : un germe peut figurer dans plusieurs familles */
const GFAM=[
 ['cgp','🟣','Cocci Gram +',['saureus','scn','spneumo','strepA','strepOral','efaecalis','efaecium']],
 ['bgp','🟪','Bacilles Gram + et actinomycètes',['listeria','cuti','cdiff','nocardia']],
 ['gneg','🔴','Cocci et coccobacilles Gram −',['nmen','hinf']],
 ['eb','🧬','Entérobactéries (groupes 0 → 6)',null],
 ['bgnnf','🧪','BGN non fermentants',['paeru','abaum','steno']],
 ['ana','🌑','Anaérobies stricts',['bfragilis','cuti','cdiff']],
 ['intra','🔬','Bactéries intracellulaires',['legio','mycoplasma']],
 ['lev','🍄','Levures',['calbicans','cglabrata','cparapsilosis','ckrusei','cauris','crypto']],
 ['fil','🌿','Champignons filamenteux et Pneumocystis',['asp','mucor','fusarium','scedo','pcp']],
 ['vir','🦠','Virus',['hsv','vzv','cmv','flu','covid','rsv']]
];
function viewGerms(){
 const norm=t=>t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
 const match=g=>!germQ || norm(g.name+' '+g.cat+' '+(g.alias||[]).join(' ')).includes(germQ);
 const by=Object.fromEntries(window.GERMS.map(g=>[g.id,g])), used=new Set();
 const ebs=window.GERMS.filter(g=>g.ebg!=null).sort((a,b)=>a.ebg-b.ebg);
 const tile=g=>`<a class="tile" href="#g-${g.id}"><b>${esc(g.name)}</b><span>${g.ebg!=null?`Groupe ${g.ebg}${g.heck?' · HECK-Yes':''} — `:''}${esc(g.epi).slice(0,100)}…</span></a>`;
 let groups=GFAM.map(([id,ico,t,ids])=>{ const gs=(ids?ids.map(i=>by[i]):ebs).filter(Boolean); gs.forEach(g=>used.add(g.id)); return [id,ico,t,gs.filter(match)]; });
 const rest=window.GERMS.filter(g=>!used.has(g.id)); if(rest.length) groups.push(['autres','📋','Autres',rest.filter(match)]);
 groups=groups.filter(([, , ,gs])=>gs.length);
 const fg=groups.map(([id,ico,t,gs])=>[id,ico,t,`${gs.length} fiche${gs.length>1?'s':''}`,
   `${id==='eb' && !germQ?`<details class="sec" id="ebgrp"><summary><span class="ico">📊</span>Les 7 groupes de résistance naturelle et HECK-Yes</summary><div class="secbody">${ebGroupsHTML(null)}</div></details>`:''}<div class="tiles">${gs.map(tile).join('')}</div>`]);
 return `<section class="card"><div class="toolbar"><input type="search" id="germq" placeholder="Filtrer les germes…" value="${esc(germQ)}"><a class="btn" href="#pays">🌍 Risque BMR par pays</a></div>
 ${fg.length? foldGroups('germ','gf',fg,{all:!!germQ}) : '<p class="muted">Aucun germe ne correspond.</p>'}</section>`;
}
function heckHTML(){
 const H=window.HECKYES||[];
 return `<div class="heck"><div class="heck-t">HECK-Yes — groupe 3 « fortement mutants »</div><div class="heck-l">${H.map(([l,n,id])=>`<a href="#g-${id}"><b>${l}</b> <i>${esc(n)}</i></a>`).join('')}</div>
 <ul class="pts"><li>AmpC chromosomique inductible avec un taux de mutation vers la <b>dérépression</b> élevé : une C3G (et à un moindre degré la pipéracilline-tazobactam) peut sélectionner un mutant résistant en cours de traitement, même si l'antibiogramme initial est S.</li>
 <li>En pratique : infection grave ou à fort inoculum → <b>céfépime</b> (si CMI ≤ 1 mg/L, pas de BLSE), FQ ou cotrimoxazole si S, carbapénème si BLSE.</li>
 <li>Risque de dérépression clinique bien documenté pour E. cloacae, K. aerogenes et C. freundii ; Hafnia alvei et Yersinia enterocolitica sont moins étudiés (IDSA 2024). Remplace l'ancien moyen mnémotechnique SPICE/SPACE, qui mêlait espèces faiblement mutantes (Serratia, Providencia, Morganella) et non-entérobactéries.</li></ul></div>`;
}
function ebGroupsHTML(cur){
 const E=window.EBGROUPS||[];
 return `<table class="tbl tx ebg"><tr><th>Groupe</th><th>Enzyme naturelle</th><th>Espèces</th><th>Phénotype naturel (β-lactamines)</th><th>En pratique</th></tr>
 ${E.map(r=>`<tr class="${r.g===cur?'cur':''}"><td><b>${r.g}</b></td><td>${r.enz}</td><td>${r.sp.map(([n,id])=>id?`<a href="#g-${id}"><i>${esc(n)}</i></a>`:`<i>${esc(n)}</i>`).join(' · ')}</td><td>${r.ph}</td><td>${r.cq}</td></tr>`).join('')}</table>
 ${cur==null||cur===3||cur===4?heckHTML():''}
 <p class="muted small">Toutes les entérobactéries sont en outre naturellement résistantes à la pénicilline G, aux pénicillines M, aux glycopeptides, à l'acide fusidique, aux macrolides (sauf azithromycine dans les salmonelloses), aux lincosamides, à la rifampicine et aux oxazolidinones (EUCAST 2023). Classification : L. Armand-Lefèvre (SPILF/DESC 2023) ; groupe 6 et répartition détaillée : microbiologie-clinique.com.</p>
 ${refChips(['armand23','eucast_erp23','microclin','kohlmann18','idsa_amr24','heckyes22'])}`;
}
const HLAB = {'1':['1re intention','h1'],'2':['Alternative','h2'],'A':['Allergie β-lactamines','hA'],'R':['Dernier recours','hR'],'X':['À éviter','hX']};
function hierHTML(id){
 const H=(window.HIER||{})[id]; if(!H) return '';
 return H.map(b=>`<div class="hier"><div class="hier-s">${b.s}</div>${b.t.map(([k,txt])=>`<div class="hrow"><span class="hlab ${HLAB[k][1]}">${HLAB[k][0]}</span><span class="htxt">${txt}</span></div>`).join('')}</div>`).join('')
  + '<p class="muted" style="margin:6px 0 0">Ordre indicatif : toujours confronter à l\'antibiogramme, au site (diffusion), au terrain et à la fonction rénale. Doses détaillées : fiche de chaque molécule.</p>';
}
/* résistances naturelles CA-SFM 2026 (chapitre 2) pour la fiche germe */
const CS_NAT={saureus:[4,[]],scn:[4,['Staphylococcus saprophyticus','Staphylococcus capitis']],spneumo:[4,['Streptococcus spp.']],strepA:[4,['Streptococcus spp.']],strepOral:[4,['Streptococcus spp.']],
 efaecalis:[4,['Enterococcus spp.','Enterococcus faecalis et avium']],efaecium:[4,['Enterococcus spp.']],cuti:[7,['Actinomyces']],listeria:[5,['Listeria']],nmen:[3,['Neisseria']],hinf:[3,['Haemophilus','Moraxella catarrhalis']],
 ecoli:[0,[]],pmirabilis:[0,['Proteus mirabilis']],kpneu:[0,['Klebsiella spp.']],ecloacae:[0,['Enterobacter cloacae']],kaerogenes:[0,['Klebsiella aerogenes']],cfreundii:[0,['Citrobacter freundii']],hafnia:[0,['Hafnia']],serratia:[0,['Serratia']],
 morganella:[0,['Morganella','Providencia rettgeri','Providencia stuartii']],ckoseri:[0,['Citrobacter koseri']],raoultella:[0,['Raoultella']],salmonella:[0,['Salmonella']],pvulgaris:[0,['Proteus vulgaris']],yersinia:[0,['Yersinia enterocolitica']],kluyvera:[0,[]],
 paeru:[2,['Pseudomonas aeruginosa']],abaum:[2,['Acinetobacter']],steno:[2,['Stenotrophomonas']],bfragilis:[6,['Bacteroides']],nocardia:[5,['Nocardia']],cdiff:[7,['Clostridioides']]};
function casfmNat(id){
 const S=window.CASFM, m=CS_NAT[id]; if(!S||!m) return '';
 const T=S.erp[m[0]]; if(!T) return '';
 const sp=m[1].map(k=>{ const r=T.rows.find(r=>r[1].startsWith(k)); if(!r) return ''; const R=[],lo=[]; r[2].forEach((c,i)=>{ if(!c) return; (c[0]==='r'?lo:R).push(T.cols[i].replace(' [...]','')+(c.length>1?c.slice(1):'')); });
   return `<li><i>${esc(r[1])}</i> : ${R.length?esc(R.join(', ')):'—'}${lo.length?` ; <b>bas niveau</b> : ${esc(lo.join(', '))}`:''}</li>`; }).filter(Boolean).join('');
 return `<div class="note small"><b>CA-SFM 2026</b> (chapitre 2, ${esc(T.t)}) — ${esc(T.gen)}${sp?`<ul class="pts">${sp}</ul>`:'<br>Pas de résistance naturelle spécifique supplémentaire listée pour cette espèce.'} <a href="#casfm:cs-erp">Tableaux complets et notes</a>.</div>`;
}
function viewGerm(id){
 const g=G[id]; if(!g) return '<p>Introuvable.</p>';
 return `<section class="card"><a class="back" href="#germes">← Germes</a><h2>${esc(g.name)} <small class="muted">${esc(g.cat)}</small></h2>
 ${secs([
  {id:'s-hier', ico:'🏆', t:'Traitement hiérarchisé', raw:true, html:hierHTML(g.id), open:true},
  ...(g.ebg!=null?[{id:'s-grp', ico:'🧬', t:`Groupe ${g.ebg} des entérobactéries${g.heck?' · HECK-Yes':''} — résistance naturelle aux β-lactamines`, raw:true, html:ebGroupsHTML(g.ebg), open:!!g.heck||g.ebg===4}]:[]),
  ...(['saureus','scn','cuti'].includes(g.id)?[{id:'s-biof', ico:'🧫', t:'Infection sur matériel (biofilm)', raw:true, html:'<p>DVE, dérivation, matériel rachidien, cathéter, prothèse : voir la fiche <a href="#pharmaco-bio">Antibiothérapie anti-biofilm</a> (rifampicine en association, moment d\'introduction, verrous).</p>', open:false}]:[]),
  ...(['saureus','strepA'].includes(g.id)?[{id:'s-atx', ico:'🧪', t:'Formes toxiniques', raw:true, html:'<p>Choc toxique, DHBN, pneumonie nécrosante à S. aureus PVL : voir la fiche <a href="#pharmaco-atx">Antibiothérapie antitoxinique (puissance comparée)</a>.</p>', open:true}]:[]),
  {id:'s-fr', ico:'📊', t:'Résistances en France (%)', raw:true, html:epiTable(((window.EPIFR||{}).germ||{})[g.id],'Antibiotique (% résistant)')+(((window.EPIFR||{}).germ||{})[g.id]?'<p class="muted small">% de souches résistantes sauf mention ; sources françaises (EARS-Net France = hémocultures/LCS ; REA-REZO = infections acquises en réanimation ; PRIMO = ville/Ehpad). L\'écologie locale prime.</p>':'')},
  {id:'s-ttt', ico:'💊', t:(window.HIER&&window.HIER[g.id])?'Commentaires thérapeutiques':'Traitement', html:g.ttt, open:!(window.HIER&&window.HIER[g.id])},
  {id:'s-tips', ico:'💡', t:'À savoir', html:g.tips, open:true},
  {id:'s-nat', ico:'🛡', t:'Résistances naturelles', raw:true, html:casfmNat(g.id)+(g.nat?`<div>${typeof fmt==='function'?fmt(g.nat):g.nat}</div>`:'')},
  {id:'s-mech', ico:'🧬', t:'Mécanismes de résistance acquise', html:g.mech},
  {id:'s-epi', ico:'🦠', t:'Épidémiologie', html:g.epi},
  {id:'s-mol', ico:'🔗', t:'Molécules liées', raw:true, html:(g.ast||[]).map(x=>D[x]?`<a class="pill ok" href="#m-${x}">${esc(D[x].name)}</a>`:'').join(' ')}
 ])}
 <p><button class="btn" data-newiso="${g.id}">➕ Utiliser ce germe dans l'antibiogramme</button></p>
 <h3>Références</h3>${refList([...new Set([...(g.refs||[]), ...((((window.EPIFR||{}).germ||{})[g.id])||[]).map(b=>b.ref).filter(Boolean)])])}</section>`;
}



/* ---------- épidémiologie française et mesures associées ---------- */
function epiTable(blocks, pct){
 if(!blocks||!blocks.length) return '';
 return blocks.map(b=>{
  const mx=Math.max(1,...(b.rows||[]).map(r=>parseFloat(String(r[1]).replace(',','.'))||0)); const rows=(b.rows||[]).map(r=>{ const v=parseFloat(String(r[1]).replace(',','.'))||0; return `<tr><td data-label="">${r[0]}</td><td class="num" data-label="%"><span class="bar"><i style="width:${Math.round(100*v/mx)}%"></i></span>${r[1]} %${r[2]?` <small class="muted">(${r[2]})</small>`:''}</td></tr>`; }).join('');
  const fam=b.fam?`<div class="famrow">${b.fam.map(f=>`<span class="tagg">${f[0]} ${f[1]} %</span>`).join('')}</div>`:'';
  const ref=b.ref&&R[b.ref]?` <a class="ref ${R[b.ref].lvl}" href="${esc(R[b.ref].u)}" target="_blank" rel="noopener">${esc(R[b.ref].s.split(' — ')[0].replace(/\s*\(.*?\)/g,'').slice(0,40))}</a>`:'';
  return `<div class="epiblk"><div class="epit">${b.t}${ref}</div>${rows?`<table class="epitab"><thead><tr><th>${pct}</th><th>%</th></tr></thead><tbody>${rows}</tbody></table>`:''}${fam}${b.note?`<p class="muted small">${b.note}</p>`:''}</div>`;
 }).join('');
}
function annexHTML(id){
 const A=(window.ANNEXE||{})[id]; if(!A) return '';
 return A.map(b=>`<div class="annex"><div class="sub">${b.t}</div><ul class="pts">${b.items.map(x=>`<li>${x}</li>`).join('')}</ul>${refChips(b.refs)}</div>`).join('');
}

/* ---------- mise en forme lisible des fiches ---------- */
function lbl(s){
 const ok=x=>(x.match(/\(/g)||[]).length===(x.match(/\)/g)||[]).length;
 let m=s.match(/^<b>([^<]{2,90})<\/b>\s*:\s*([\s\S]*)$/); if(m && ok(m[1])) return `<span class="lbl">${m[1]}</span>${m[2]}`;
 m=s.match(/^([^<:]{3,70})\s:\s([\s\S]+)$/); if(m && ok(m[1])) return `<span class="lbl">${m[1]}</span>${m[2]}`;
 return s;
}
function fmtText(t){
 const lines=t.split(/<br\s*\/?>/i).flatMap(s=>/<(?:ul|ol|li|div|table|tr|td)\b/i.test(s)?[s]:s.split(/\n+/)).map(s=>s.trim()).filter(Boolean);
 let out='', list=null, lt=null;
 const close=()=>{ if(list){ out+=`<${lt} class="pts">${list.join('')}</${lt}>`; list=null; lt=null; } };
 for(const ln of lines){
  let m;
  if((m=ln.match(/^[•·]\s*([\s\S]*)$/))){ if(lt!=='ul') close(); lt='ul'; list=list||[]; list.push('<li>'+lbl(m[1])+'</li>'); continue; }
  if((m=ln.match(/^(\d+)\.\s+([\s\S]*)$/))){ if(lt!=='ol') close(); lt='ol'; list=list||[]; list.push('<li>'+lbl(m[2])+'</li>'); continue; }
  close();
  if((m=ln.match(/^<b>([^<]{2,140})<\/b>\s*:?\s*$/))){ out+=`<div class="sub">${m[1]}</div>`; continue; }
  if((m=ln.match(/^<b>([^<]{2,90})<\/b>\s*[:—]\s*([\s\S]+)$/))){ out+=`<div class="sub">${m[1]}</div><p>${m[2]}</p>`; continue; }
  const parts=splitLong(ln);
  if(parts){ out+='<ul class="pts auto">'+parts.map(x=>'<li>'+lbl(x)+'</li>').join('')+'</ul>'; continue; }
  out+=`<p>${ln}</p>`;
 }
 close(); return out;
}
/* découpe des paragraphes longs en puces : séparateurs « ; » et « . » + majuscule, hors parenthèses/balises/abréviations */
const NOSPLIT=/(?:^|[\s(])(?:[A-Za-z]|cf|ex|p|vs|env|spp|sp|al|min|max|mg|kg|h|j|sem|Dr|Pr|St|etc)$/;
function splitLong(ln){
 const plain=ln.replace(/<[^>]+>/g,''); if(plain.length<260) return null;
 // découpe de premier niveau : phrases (« . » + majuscule), en mémorisant les « ; » de chaque phrase
 const sents=[]; let depth=0, tag=false, cur='', parts=[], pcur='';
 const pushPart=()=>{ parts.push(pcur); pcur=''; };
 const pushSent=()=>{ pushPart(); sents.push(parts); parts=[]; cur=''; };
 for(let i=0;i<ln.length;i++){
  const c=ln[i]; cur+=c; pcur+=c;
  if(c==='<'){tag=true;continue;} if(c==='>'){tag=false;continue;} if(tag) continue;
  if(c==='('||c==='[') depth++; else if((c===')'||c===']')&&depth>0) depth--;
  if(depth) continue;
  if(c===';' && ln[i+1]===' ' && !/&[a-zA-Z#0-9]+;$/.test(cur)){ pcur=pcur.slice(0,-1); pushPart(); i++; continue; }
  if(c==='.' && ln[i+1]===' '){ const nx=ln.slice(i+2).replace(/^(<[^>]+>)+/,''); const prev=cur.slice(0,-1).replace(/<[^>]+>/g,'');
    if(/^[A-ZÀ-ÖØ-Þ0-9«⚠]/.test(nx) && !NOSPLIT.test(prev) && !/\d$/.test(prev)){ pcur=pcur.slice(0,-1); pushSent(); i++; continue; } }
 }
 if(pcur.trim()||parts.length) pushSent();
 const clean=x=>x.trim(), vis=x=>x.replace(/<[^>]+>/g,'').trim().length>0;
 const S=sents.map(ps=>ps.map(clean).filter(vis)).filter(ps=>ps.length);
 const bal=x=>{ for(const t of ['b','i']){ const o=(x.match(new RegExp('<'+t+'>','g'))||[]).length, cl=(x.match(new RegExp('</'+t+'>','g'))||[]).length; if(o>cl) x+='</'+t+'>'.repeat(o-cl); if(cl>o) x='<'+t+'>'.repeat(cl-o)+x; } return x; };
 if(S.length===1){ const out=S[0]; return out.length<3?null:out.map(bal); }
 const nested=S.some(ps=>ps.length>=2);
 if(S.length<3 && !nested) return null;
 // plusieurs phrases : une puce par phrase ; les « ; » d'une même phrase deviennent des sous-puces
 return S.map(ps=>{
  if(ps.length<2) return bal(ps[0]);
  let head='', first=bal(ps[0]); const m=first.replace(/^<b>([^<]{2,90})<\/b>\s*:\s*/,'§$1§').match(/^§([^§]+)§([\s\S]*)$/) || first.match(/^([^<:()]{3,90})\s:\s([\s\S]+)$/);
  let items;
  if(m){ head=`<span class="lbl">${m[1]}</span>`; items=[m[2],...ps.slice(1).map(bal)]; }
  else { head=first; items=ps.slice(1).map(bal); }
  items=items.filter(vis);
  return head+'<ul class="pts pts2">'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
 });
}
function fmt(h){
 if(!h || h==='—') return '';
 return String(h).split(/(<table[\s\S]*?<\/table>)/).map(p=>p.startsWith('<table')?p:fmtText(p)).join('');
}
function secs(list){
 const L=list.filter(s=>s.html && s.html!=='—');
 const nav=`<nav class="jump">${L.map(s=>`<button type="button" data-jump="${s.id}">${s.ico} ${s.t}</button>`).join('')}<button type="button" data-togall>⇕ Tout ouvrir/fermer</button></nav>`;
 return nav + L.map(s=>`<details class="sec" id="${s.id}"${s.open?' open':''}><summary><span class="ico">${s.ico}</span>${s.t}</summary><div class="secbody">${s.raw?s.html:fmt(s.html)}</div></details>`).join('');
}
document.addEventListener('click', e=>{
 const j=e.target.closest('[data-jump]'); if(j){ const d=document.getElementById(j.dataset.jump); if(d){ d.open=true; d.scrollIntoView({behavior:'smooth', block:'start'}); } return; }
 const t=e.target.closest('[data-togall]'); if(t){ const all=[...document.querySelectorAll('details.sec')]; const open=!all.every(d=>d.open); all.forEach(d=>d.open=open); }
});



/* ---------- RÉSULTATS BIOLOGIQUES (lecture photo + interprétation par règles) ---------- */
let BIOS = store.get('bio', {type:'lcs', v:{}});
const saveBIO = ()=>store.set('bio', BIOS);
const BIOPH = {msg:'', thumbs:[]};
function viewBIO(){
 const B=window.BIO, T=B.T[BIOS.type]||B.T.lcs;
 const chips = Object.entries(B.T).map(([k,t])=>`<button type="button" class="chip ${k===BIOS.type?'on':''}" data-biot="${k}">${t.ico} ${esc(t.name)}</button>`).join('');
 const field = f => f.h==='choix' ? `<label class="span2"><span>${esc(f.l)}</span><select data-biov="${f.id}">${(B.CTX[BIOS.type]||[]).map(([k,l])=>`<option value="${k}" ${BIOS.v[f.id]===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`
   : `<label><span>${esc(f.l)}${f.u?` <small class="muted">(${esc(f.u)})</small>`:''}</span><input type="number" step="any" inputmode="decimal" data-biov="${f.id}" value="${esc(BIOS.v[f.id]??'')}"></label>`;
 const res = B.interp(BIOS.type, BIOS.v);
 const lv = {danger:'dangerbox', warn:'warnbox', ok:'okbox', info:'note'};
 return `<section class="card"><h2>Lecture de résultats biologiques</h2>
 <p class="muted small">Photographiez un compte rendu (LCS, liquide pleural, ascite, articulaire, NFS/biochimie, ECBU, prélèvement respiratoire) ou saisissez les valeurs : Claude se contente de <b>transcrire</b> les valeurs (à vérifier), l'<b>interprétation</b> est faite par des règles fixes issues des recommandations, avec renvoi vers la fiche dédiée.</p>
 <div class="photo">
   <button type="button" class="btn primary" data-photo="cam" data-target="bio">📷 Prendre une photo</button>
   <button type="button" class="btn" data-photo="lib" data-target="bio">🖼 Photothèque / fichiers</button>
   <span class="warn small">🔒 Cadrer uniquement les résultats : aucun nom, IPP ni date de naissance.</span>
   <div id="biothumbs" class="thumbs">${BIOPH.thumbs.map(u=>`<img src="${u}" alt="photo">`).join('')}</div>
   <span id="biomsg" class="muted">${BIOPH.msg||''}</span>
 </div>
 <h3>1. Type de prélèvement</h3><div class="chips">${chips}</div>
 <h3>2. Interprétation</h3>
 ${res.length? res.map(r=>`<div class="${lv[r.lvl]||'note'}">${r.txt}${r.link?` <a href="${r.link}">→ fiche dédiée</a>`:''}</div>`).join('') : '<p class="muted">Renseignez des valeurs (photo ou saisie ci-dessous) pour obtenir une interprétation.</p>'}
 <h3>3. Valeurs <small class="muted">(vérifier ; laisser vide si non disponible)</small></h3>
 <div class="biogrid">${T.fields.map(field).join('')}</div>
 <p><button type="button" class="btn ghost" id="bioclear">Effacer les valeurs</button></p>
 <p class="muted small">Aide à l'interprétation : ne remplace pas l'analyse clinique ni l'avis du biologiste.</p>
 <h3>Références</h3>${refList(T.refs)}</section>`;
}
function bindBIO(root){
 $$('[data-biot]',root).forEach(b=>b.onclick=()=>{ BIOS={type:b.dataset.biot, v:{}}; saveBIO(); render(); });
 $$('[data-biov]',root).forEach(i=>{ const ev = i.tagName==='SELECT'?'onchange':'onchange'; i[ev]=()=>{ BIOS.v[i.dataset.biov]= i.value; saveBIO(); keepScroll(render); }; });
 const c=$('#bioclear',root); if(c) c.onclick=()=>{ BIOS.v={}; BIOPH.msg=''; saveBIO(); render(); };
 $$('[data-biocreat]',root).forEach(l=>l.onclick=e=>{ e.preventDefault(); P.creat=+l.dataset.biocreat; saveP(); location.hash='#patient'; });
}
function bioMsg(h){ BIOPH.msg=h; const m=document.getElementById('biomsg'); if(m) m.innerHTML=h; }
async function readBio(files){
 if(!files.length) return;
 BIOPH.thumbs.forEach(u=>{ try{URL.revokeObjectURL(u);}catch(e){} });
 BIOPH.thumbs = files.map(f=>{ try{ return URL.createObjectURL(f); }catch(e){ return ''; } }).filter(Boolean);
 const th=document.getElementById('biothumbs'); if(th) th.innerHTML=BIOPH.thumbs.map(u=>`<img src="${u}" alt="photo">`).join('');
 if(!SAMPLE && window.claude && window.claude.use){ try{ SAMPLE = await window.claude.use('sample'); }catch(e){} }
 if(!SAMPLE) return readBioLocal(files);
 bioMsg('<span class="spin"></span> Lecture par Claude… (ne pas quitter la page)');
 try{
  const B=window.BIO; const spec = Object.entries(B.T).map(([k,t])=>`- ${k} (${t.name}) : ${t.fields.filter(f=>f.h!=='choix').map(f=>`${f.id} = ${f.l}${f.u?' en '+f.u:''}`).join(' ; ')}`).join('\n');
  const prompt = `Tu transcris un compte rendu de biologie médicale française photographié. Ne fais AUCUNE interprétation clinique.
Identifie le type de prélèvement parmi : lcs, pleural, ascite, artic, nfs, ecbu, resp. Puis renvoie UNIQUEMENT un objet JSON :
{"type":"...","ctx":"comm|noso|nosonde|sonde|at|lba|pdp|null","values":{"<id>":nombre,...},"notes":"remarques éventuelles"}
Champs attendus par type (identifiant = libellé, unité cible) :
${spec}
Règles : convertis dans l'unité cible (glucose g/L × 5,55 = mmol/L ; mg/dL × 0,0555 = mmol/L ; leucocytes en /mm³ = /µL ; G/L = 10⁹/L ; T/L = 10¹²/L ; UFC/mL en nombre, ex. 10^5 → 100000 ; pourcentages en nombre). Pour les champs oui/non, mets 1 si présent, sinon omets. N'invente aucune valeur absente ; omets les champs non trouvés. Pour lcs, ctx = "noso" si DVE/post-opératoire mentionné, sinon "comm". Pour ecbu, ctx = "sonde" si sonde mentionnée. Pour resp, ctx = at, lba ou pdp.`;
  const blobs = await Promise.all(files.map(shrink));
  let out; try{ out = await SAMPLE.json(prompt, {images:blobs, modelTier:'complex'}); }
  catch(e){ const r = await SAMPLE(prompt, {images:blobs, modelTier:'complex'}); const t=(r&&r.text)||''; out = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}')+1)); }
  if(!out || !B.T[out.type]) { bioMsg('Type de prélèvement non reconnu : choisissez-le et saisissez les valeurs.'); return; }
  const v={}; Object.entries(out.values||{}).forEach(([k,x])=>{ if(B.T[out.type].fields.some(f=>f.id===k) && x!=null && !isNaN(+x)) v[k]=String(+x); });
  if(out.ctx && (B.CTX[out.type]||[]).some(([k])=>k===out.ctx)) v.ctx=out.ctx;
  BIOS={type:out.type, v}; saveBIO();
  BIOPH.msg = `✅ ${Object.keys(v).length} valeur(s) transcrite(s) (${esc(B.T[out.type].name)}) — <b>vérifiez chaque valeur</b>.${out.notes?' <span class="muted">'+esc(out.notes)+'</span>':''}`;
  render();
 }catch(e){ return readBioLocal(files); }
}
async function readBioLocal(files){
 if(!window.OCR){ bioMsg('Module de lecture absent : saisir manuellement.'); return; }
 bioMsg('<span class="spin"></span> Lecture sur le téléphone (la photo ne quitte pas l\'appareil)…');
 try{
  const B=window.BIO;
  const res = await window.OCR.recognizeBio(files, m=>bioMsg('<span class="spin"></span> '+esc(m)), BIOS.type);
  const text = res.text, out = res.out;
  const v={}; Object.entries(out.values||{}).forEach(([k,x])=>{ if(B.T[out.type].fields.some(f=>f.id===k) && x!=null && !isNaN(+x)) v[k]=String(+x); });
  if(out.ctx && (B.CTX[out.type]||[]).some(([k])=>k===out.ctx)) v.ctx=out.ctx;
  const n=Object.keys(v).filter(k=>k!=='ctx').length;
  if(n){ BIOS={type:out.type, v}; saveBIO(); }
  BIOPH.msg = (n? `✅ Lecture sur l'appareil : ${n} valeur(s) (${esc(B.T[out.type].name)}). <b>Vérifiez le type de prélèvement, chaque valeur et son unité</b>, et complétez si besoin.`
    : 'Lecture sur l\'appareil : aucune valeur reconnue. Choisir le type de prélèvement et saisir les valeurs (ou reprendre une photo nette, à plat, cadrée sur les résultats).<br><span class="muted small">Photo d\'écran : téléphone bien parallèle à l\'écran, tableau remplissant la photo, sans reflet ; si des rayures (moiré) apparaissent, reculer un peu et zoomer. Un compte rendu papier ou un PDF ouvert sur le téléphone (capture d\'écran) se lit beaucoup mieux.</span>') + OCRTXT(text);
  render();
 }catch(e){ bioMsg('Échec de la lecture sur l\'appareil ('+esc(String((e&&e.message)||e))+'). Saisir les valeurs ci-dessous.'); }
}

/* ---------- ANTIBIOPROPHYLAXIE ---------- */
const norm = s => String(s||'').replace(/<[^>]+>/g,'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function viewABP(){
 const A=window.ABP||{gen:'',specs:[]};
 const NO = /^Pas d'antibioprophylaxie/;
 const row = r => `<div class="abprow${NO.test(r.a)?' none':''}" data-txt="${esc(norm(r.p+' '+r.a+' '+r.al))}">
   <div class="abpproc">${r.p}</div>
   <div class="abpline"><span class="k">💉</span><span>${NO.test(r.a)?`<span class="pill">${r.a.replace(/^Pas d'antibioprophylaxie/,"Pas d'antibioprophylaxie")}</span>`:`<b>${r.a}</b>`}</span></div>
   ${r.r&&r.r!=='—'?`<div class="abpline"><span class="k">↻</span><span>Réinjection : ${r.r}</span></div>`:''}
   ${r.al&&r.al!=='—'?`<div class="abpline"><span class="k">⚠</span><span>Allergie : ${r.al}</span></div>`:''}
   ${r.nar?`<div class="narfiff"><b>NAR</b> : ${r.nar}</div>`:''}
 </div>`;
 return `<section class="card"><h2>Antibioprophylaxie en chirurgie et médecine interventionnelle (adultes)</h2>
 <p class="muted small">RFE SFAR/SPILF 2024 (V2.0 du 22/05/2024) ; <b>neurochirurgie et radiologie interventionnelle : protocoles du service (NAR, v2 2026), prioritaires</b> — ${A.specs.reduce((n,s)=>n+s.rows.length,0)} situations. Tapez un geste (ex. « DVE », « craniotomie », « gastrostomie », « césarienne »).</p>
 <input id="abpq" class="search-in" type="search" placeholder="Rechercher un geste, une spécialité, une molécule…" autocomplete="off">
 <details class="sec" id="abp-gen"><summary><span class="ico">📘</span>Principes généraux, doses, obésité, BLSE, allergie</summary><div class="secbody">${fmt(A.gen)}</div></details>
 ${A.specs.map((s,i)=>`<details class="sec abpspec" id="abp-${i}"><summary><span class="ico">${s.nar?'🏥':'🔪'}</span>${esc(s.s)} ${s.nar?'<span class="tag tnar">NAR</span>':''} <span class="muted small" style="font-weight:400">(${s.rows.length})</span></summary><div class="secbody">${s.nar?`<div class="narbox">${s.nar}${refChips(['nar_abp26','sfar_abp24'])}</div>`:''}${s.rows.map(row).join('')}</div></details>`).join('')}
 <p id="abpnone" class="muted" hidden>Aucun geste trouvé — vérifier l'orthographe ou consulter la RFE.</p>
 <h3>Références</h3>${refList(['nar_abp26','sfar_abp24'])}</section>`;
}
function bindABP(root){
 const q=$('#abpq',root); if(!q) return;
 q.oninput=()=>{ const v=norm(q.value).trim(); let any=false;
  $$('.abpspec',root).forEach(d=>{ let n=0; $$('.abprow',d).forEach(r=>{ const ok=!v || r.dataset.txt.includes(v) || norm(d.querySelector('summary').textContent).includes(v); r.hidden=!ok; if(ok) n++; });
   d.hidden = v && !n; if(v) d.open = n>0 && n<40; else d.open=false; if(n) any=true; });
  $('#abpnone',root).hidden = any || !v; };
}

/* ---------- PATHOLOGIES ---------- */
/* Dépliants par organe : une pathologie peut figurer dans plusieurs organes */
const PORG=[
 ['snc','🧠','Système nerveux central',['mening','ventri','abces','enceph','tvc_sept','volet','tb_grave','cryptococcose','nocardiose']],
 ['tox','☠️','Maladies toxiniques (tétanos, botulisme)',['tetanos','botulisme']],
 ['rachis','🦴','Rachis, os, articulations et matériel',['idv','arthrite','volet','prothvasc','ecmo']],
 ['pulm','🫁','Poumon et voies aériennes',['pavm','pac','inhal','abces_pulm','empyeme','grippe','pneumocystose','aspergillose','nocardiose']],
 ['orl','👃','ORL, cou et face',['cervical','sinusite','thrombo','mucormycose']],
 ['thorax','🫀','Médiastin et plèvre',['mediastinite','empyeme']],
 ['sang','🩸','Sang, cathéters, cœur et vaisseaux',['bact_kt','thrombo','endoc','ecmo','prothvasc','cand','cauris']],
 ['uri','💧','Voies urinaires',['iu','iuas']],
 ['abdo','🫃','Abdomen et tube digestif',['iia','biliaire','pancreatite','isla','cdi']],
 ['peau','🩹','Peau et tissus mous',['dhbn','fournier','mucormycose']],
 ['sys','🚨','Sepsis sans point d\'appel, immunodéprimé',['choc','immunodep','herpes_rea']],
 ['imp','🌍','Infections importées, zoonoses, tuberculose, virus',['palu','lepto','tb_grave','herpes_rea']],
 ['fong','🍄','Infections fongiques (tous organes)',['cand','cauris','aspergillose','mucormycose','pneumocystose','cryptococcose','moisissures_rares']]
];
function viewPathos(){
 const by=Object.fromEntries(window.PATHO.map(p=>[p.id,p])), used=new Set();
 const tile=p=>`<a class="tile" href="#p-${p.id}"><b>${esc(p.name)}</b><span>${esc(String(p.duree).replace(/<[^>]+>/g,'').slice(0,90))}</span></a>`;
 const groups=PORG.map(([id,ico,t,ids])=>{ const ps=ids.map(i=>by[i]).filter(Boolean); ps.forEach(p=>used.add(p.id)); return [id,ico,t,ps]; });
 const rest=window.PATHO.filter(p=>!used.has(p.id)); if(rest.length) groups.push(['autres','📋','Autres',rest]);
 return `<section class="card"><h2>Pathologies</h2>
 <p class="muted small">Touchez un organe pour déplier ses pathologies (une même fiche peut apparaître dans plusieurs organes).</p>
 ${foldGroups('patho','po',groups.map(([id,ico,t,ps])=>[id,ico,t,`${ps.length} fiche${ps.length>1?'s':''}`,`<div class="tiles">${ps.map(tile).join('')}</div>`]))}</section>`;
}
function viewPatho(id){
 const p=window.PATHO.find(x=>x.id===id); if(!p) return '<p>Introuvable.</p>';
 return `<section class="card"><a class="back" href="#pathologies">← Pathologies</a><h2>${esc(p.name)}</h2>
 ${p.div && p.div!=='—'?`<button type="button" class="badge-div" data-jump="s-div">⚖ Concordance / divergences entre recommandations</button>`:''}
 ${secs([
  ...(((window.NARPATHO||{})[p.id])? [{id:'s-nar', ico:'🏥', t:'Protocole du service (NAR 2025) — prioritaire', raw:true, html:`<div class="narbox">${fmtText(window.NARPATHO[p.id].html)}${window.NARPATHO[p.id].diff?`<div class="narfiff"><b>Écart avec les recommandations</b> : ${window.NARPATHO[p.id].diff}${refChips(recoRefs(p.refs))}</div>`:''}</div>`, open:true}] : []),
  {id:'s-proba', ico:'💊', t:(window.NARPATHO||{})[p.id]?'Recommandations — traitement probabiliste':'Traitement probabiliste', html:p.proba, open:!((window.NARPATHO||{})[p.id])},
  {id:'s-doc', ico:'🎯', t:'Traitement documenté / adaptation', html:p.doc},
  {id:'s-duree', ico:'⏱', t:'Durée', html:p.duree, open:true},
  ...(p.id==='ventri'?[{id:'s-ivt', ico:'💉', t:'Antibiothérapie intraventriculaire', raw:true, html:'<p>Indications, doses (IDSA 2017, RCP colistiméthate), adaptation au débit de la DVE, technique et toxicité : <a href="#pharmaco-ivt">Pharmaco › Intraventriculaire</a>.</p>', open:true}]:[]),
  ...(['ventri','bact_kt','endoc'].includes(p.id)?[{id:'s-biof', ico:'🧫', t:'Matériel conservé : anti-biofilm', raw:true, html:'<p>Voir la fiche <a href="#pharmaco-bio">Antibiothérapie anti-biofilm</a> (rifampicine, fluoroquinolones, verrous antibiotiques, durées).</p>', open:false}]:[]),
  {id:'s-annexe', ico:'🧩', t:'Mesures associées (hors anti-infectieux)', raw:true, html:annexHTML(p.id), open:true},
  {id:'s-diag', ico:'🔬', t:'Diagnostic / examens', html:p.diag},
  {id:'s-semio', ico:'🩺', t:'Clinique / définitions', html:p.semio},
  {id:'s-epi', ico:'🦠', t:'Épidémiologie / germes', html:p.epi},
  {id:'s-fr', ico:'📊', t:'Germes en France (%)', raw:true, html:epiTable(((window.EPIFR||{}).patho||{})[p.id],'Micro-organisme')},
  {id:'s-div', ico:'⚖', t:'Recommandations : concordance / divergences', html:p.div}
 ])}
 ${p.site?`<p><button class="btn" data-site="${p.site}">➕ Sélectionner ce site dans l'antibiogramme</button></p>`:''}
 <h3>Références</h3>${refList([...new Set([...((window.NARPATHO||{})[p.id]?['nar25']:[]), ...p.refs.filter(x=>x!=='nar25'), ...((window.ANNEXE||{})[p.id]||[]).flatMap(b=>b.refs||[]), ...((((window.EPIFR||{}).patho||{})[p.id])||[]).map(b=>b.ref).filter(Boolean)])])}</section>`;
}

/* ---------- EXAMENS ---------- */
const EXICO={'Microbiologie':'🧫','Biomarqueurs':'📈','Mycologie':'🍄','LCS / neuro':'🧠','Pharmacologie':'💊'};
function viewExams(){
 const groups={}; window.EXAMS.forEach(e=>{(groups[e.cat]=groups[e.cat]||[]).push(e);});
 const g=Object.entries(groups).map(([c,es],i)=>['c'+i,EXICO[c]||'🔬',c,`${es.length} fiche${es.length>1?'s':''}`,`<div class="tiles">${es.map(e=>`<a class="tile" href="#e-${e.id}"><b>${esc(e.name)}</b><span>${esc(e.princ).slice(0,90)}…</span></a>`).join('')}</div>`]);
 return `<section class="card"><h2>Examens</h2>${foldGroups('exam','ex',g)}</section>`;
}
function viewExam(id){
 const e=window.EXAMS.find(x=>x.id===id); if(!e) return '<p>Introuvable.</p>';
 return `<section class="card"><a class="back" href="#examens">← Examens</a><h2>${esc(e.name)}</h2>
 ${secs([
  {id:'s-usage', ico:'🎯', t:'Utilisation pratique / indications', html:e.usage, open:true},
  {id:'s-perf', ico:'📊', t:'Performances (Se, Sp, VPP, VPN, seuils)', html:e.perf, open:true},
  {id:'s-princ', ico:'🔬', t:'Principe', html:e.princ},
  {id:'s-fp', ico:'➕', t:'Faux positifs', html:e.fp},
  {id:'s-fn', ico:'➖', t:'Faux négatifs', html:e.fn}
 ])}
 <h3>Références</h3>${refList(e.refs)}</section>`;
}

/* ---------- Diffusion tissulaire (Pharmaco > PK/PD) ---------- */
const DIF_BL='Partielle (≤ 1)', DIF_HI='Élevée (> 1)', DIF_OS='Bonne', DIF_INJ='Acceptable en IV (traitement 14 j)';
const DIFF_ROWS=[
 ['Pénicillines',[['peniG',DIF_BL,'Plus faible',''],['amox',DIF_BL,DIF_OS,''],['amoxclav',DIF_BL,'Bonne (amoxicilline)','Insuffisante : pas en relais oral'],['cloxa',DIF_BL,'Bonne (os) ; articulation : faible pour la flucloxacilline',''],['pipetazo',DIF_BL,DIF_OS,DIF_INJ]]],
 ['Céphalosporines',[['cefazoline',DIF_BL,DIF_OS,''],['cefotax',DIF_BL,DIF_OS,DIF_INJ],['ceftriax',DIF_BL,DIF_OS,DIF_INJ],['ceftaz',DIF_BL,DIF_OS,DIF_INJ],['cefepime',DIF_BL,DIF_OS,DIF_INJ],['ceftaroline',DIF_BL,'',''],['ceftolo',DIF_BL,'',''],['cazavi',DIF_BL,'',''],['cefiderocol',DIF_BL,'','']]],
 ['Carbapénèmes, monobactame',[['merope',DIF_BL,DIF_OS,DIF_INJ],['imipeneme',DIF_BL,DIF_OS,DIF_INJ],['ertapeneme',DIF_BL,DIF_OS,DIF_INJ],['aztreo',DIF_BL,DIF_OS,'']]],
 ['Aminosides',[['amika',DIF_BL,DIF_OS,''],['genta',DIF_BL,DIF_OS,''],['tobra',DIF_BL,DIF_OS,'']]],
 ['Anti-Gram positif',[['vanco',DIF_BL,DIF_OS,''],['teico',DIF_BL,'',''],['dapto','<b>Inactivée par le surfactant</b> : jamais pour une pneumonie',DIF_OS,''],['linez',DIF_HI,DIF_OS,'']]],
 ['Fluoroquinolones',[['cipro','',DIF_OS,'Bonne'],['levo',DIF_HI,DIF_OS,'Bonne'],['moxi',DIF_HI,DIF_OS,'']]],
 ['Autres',[['cotrimox','',DIF_OS,'Bonne'],['metro','','Plus faible (os) ; articulation : faible',''],['clinda','',DIF_OS,''],['rifam','',DIF_OS,''],['fosfo','',DIF_OS,''],['doxy','',DIF_OS,''],['tigec','','',''],['colistine','','',''],['azithro',DIF_HI,'','']]],
 ['Antifongiques',[['fluco','Tissu pulmonaire/plasma ≈ 1,1–2','Os ≈ 33 % du plasma ; liquide synovial/plasma 0,88–1,0','Prostate/plasma 0,3–2,0 ; liquide prostatique 0,6–0,9'],['vorico','ELF/plasma ≈ 6–11 ; macrophages alvéolaires ≈ 4–6,5 × plasma','Os médullaire ≈ 5 × plasma ; liquide synovial ≈ 1/3 (1 patient)','Pas de donnée'],['isavu','ELF/sérum ≈ 0,3–0,45 (greffés pulmonaires)','Pas de donnée chez l\'homme','Pas de donnée'],['posa','ELF ≈ plasma ; cellules alvéolaires > 30 × plasma','Pas de donnée','Pas de donnée'],['caspo','Pas de donnée tissulaire humaine ; macrophages alvéolaires > 5 × plasma (1 patient)','Pas de donnée','Pas de donnée'],['mica','ELF/plasma 0,1–1,5 à H3, 1,1–6,2 à H24 (greffés pulmonaires)','Pas de donnée','Pas de donnée'],['amphoL','Tissu/plasma 0,29 à H10, 2,5 à H25 (thoracotomie)','Liquide synovial/plasma ≈ 0,4 (désoxycholate)','Pas de donnée'],['5fc','Pas de donnée humaine','Os 30 % ; liquide synovial 41 % du plasma','Pas de donnée']]],
 ['Antiviraux',[['aciclo','','',''],['ganci','','',''],['foscarnet','','Dépôt osseux : jusqu\'à 20 % de la dose cumulée (variabilité des concentrations ; accumulation, pas une cible thérapeutique)','']]]
];
function diffInner(){
 const D={}; (window.DRUGS||[]).forEach(d=>D[d.id]=d);
 const cell=x=>x?x:'<span class="muted">—</span>';
 const URI_OV={moxi:'Faibles (élimination hépatique)',tigec:'Faibles (élimination biliaire)',caspo:'Faibles (< 2 % inchangé)',mica:'Faibles (< 2 % inchangé)',anidula:'Faibles (< 2 % inchangé)',fluco:'Élevées (≈ 80 % inchangé ; urines ≈ 10 × plasma)',vorico:'Faibles sous forme active (< 2 % inchangé, élimination sous forme de métabolites)','5fc':'Élevées (97 % inchangé)',colistine:''};
 const uri=d=>{ if(d.id in URI_OV) return URI_OV[d.id]; const m=(d.pkpd||'').match(/[ÉE]limination[^.;(]*/i); return m?m[0].trim():''; };
 const ICO=['🟢','🔵','🟣','🟠','🔴','🟡','⚪','🍄','🦠'];
 const groups=DIFF_ROWS.map(([fam,list],i)=>{ let rows=''; let n=0; list.forEach(([id,pu,os,pr])=>{ const d=D[id]; if(!d) return; n++; rows+=`<tr><td><a href="#m-${id}">${d.name}</a></td><td>${cell(d.lcr&&d.lcr!=='—'?d.lcr:'')}</td><td>${cell(pu)}</td><td>${cell(os)}</td><td>${cell(pr)}</td><td>${cell(uri(d))}</td></tr>`; });
  return ['df'+i,ICO[i]||'•',fam,n,`<div class="tblwrap"><table class="tbl tx"><tr><th>Molécule</th><th>LCR</th><th>Poumon (ELF)</th><th>Os</th><th>Prostate</th><th>Urines (élimination)</th></tr>${rows}</table></div>`]; });
 return `<h3 id="diffusion">7. Diffusion tissulaire par molécule</h3>
 <p class="small">Repères <b>qualitatifs</b>. La diffusion dépend de la dose, de l'inflammation (méninges), de la liaison protéique et de la méthode de mesure (poumon : liquide épithélial alvéolaire, ELF, par lavage). Une bonne diffusion ne garantit pas l'efficacité : raisonner avec la CMI et les cibles PK/PD (§ 1–2). « — » = non renseigné par les sources retenues, et non « mauvaise diffusion ».</p>
 <ul class="small">
  <li><b>LCR</b> : texte de chaque fiche molécule (méninges inflammatoires). Rapport LCR/sérum proche de 1 pour linézolide, métronidazole, fluconazole et certaines fluoroquinolones (Nau 2010).</li>
  <li><b>Poumon (ELF/plasma)</b> : &gt; 1 pour macrolides, fluoroquinolones récentes et oxazolidinones ; ≤ 1 pour β-lactamines, aminosides et glycopeptides (Rodvold 2011 ; mise à jour Drwiega 2022). Daptomycine inactivée par le surfactant.</li>
  <li><b>Os et articulations</b> : la plupart des antibiotiques atteignent des concentrations supérieures aux CMI des germes usuels ; exceptions : pénicilline G et métronidazole (os), métronidazole et flucloxacilline (articulation) (Thabit 2019).</li>
  <li><b>Urines</b> : colonne reprenant la voie d'élimination indiquée dans chaque fiche ; concentrations urinaires faibles pour la moxifloxacine et la tigécycline. Antifongiques : échinocandines peu présentes dans les urines, l'œil et le LCR → fluconazole préféré pour ces sites si la souche est sensible (IDSA 2016).</li>
  <li><b>Bile</b> : la pénétration biliaire n'est qu'un critère secondaire ; l'activité sur le germe prime, et le drainage reste le traitement principal de l'angiocholite (Tokyo Guidelines, Tanaka 2007).</li>
  <li><b>Antifongiques</b> : données surtout chez le volontaire sain, le greffé pulmonaire ou l'animal (revue Felton 2014 ; isavuconazole : Caballero-Bermejo 2023). Concentration élevée dans les macrophages alvéolaires ≠ concentration dans l'ELF. « Pas de donnée » = non retrouvé dans ces sources.</li>
  <li><b>Prostate</b> : fluoroquinolones et cotrimoxazole à privilégier pour leur diffusion ; β-lactamines injectables acceptables (14 j) ; pas de céphalosporine orale ni d'amoxicilline-acide clavulanique en relais (recommandations SPILF, via Vidal ; Revue du Praticien).</li>
 </ul>
 ${foldGroups('diff','diff',groups,{nav:false})}
 ${refChips(['nau10','rodvold11','drwiega22','thabit19','vidal_ium','revprat_ium','idsa_cand16','tg07_bil','felton14','caballero23','sjovall_fos'])}`;
}

/* ---------- Voie sous-cutanée (Pharmaco > PK/PD § 8) ---------- */
function scInner(){
 return `<h3 id="souscut">8. Voie sous-cutanée (SPILF/SFGG 2026)</h3>
 <p class="small">Pic abaissé, AUC conservée, temps au-dessus de la CMI parfois prolongé. Administration <b>hors AMM</b> : information et accord du patient (ou de son représentant) tracés ; à l'hôpital, protocole validé par le référent antibiotique et le pharmacien.</p>
 <div class="tblwrap"><table class="tbl tx"><tr><th>Rubrique</th><th>Recommandation (grade)</th></tr>
 <tr><td>Intérêt potentiel</td><td>Voie orale impossible (troubles de déglutition ou de vigilance, pas de molécule orale adaptée) ; voie IV impossible (capital veineux, agitation) ; voie IM impossible (anticoagulation curative) ; soins de confort ou retour à domicile ; traitement prolongé ou suppressif (C-1)</td></tr>
 <tr><td>Non indiquée</td><td>Antibiotiques concentration-dépendants (B-1) ; <b>sepsis ou choc septique</b> (C-1) ; dermatose étendue ou lymphœdème au site (C-1) ; voie IV nécessaire pour un autre traitement (C-1)</td></tr>
 <tr><td>Molécules</td><td>Ceftriaxone (A-1) ; benzathine benzylpénicilline, céfazoline, ertapénème, méropénème, pipéracilline-tazobactam, témocilline (B-1) ; téicoplanine (C-1). Sur avis spécialisé, sans alternative : amoxicilline, amoxicilline-acide clavulanique, céfépime, ceftazidime, daptomycine (B-1)</td></tr>
 <tr><td>Début</td><td>Directement en SC : céfazoline, ceftriaxone, ertapénème, méropénème, pipéracilline-tazobactam, témocilline (B-1). Téicoplanine : dose de charge IV sur 48 h, puis SC (B-1)</td></tr>
 <tr><td>Modalités</td><td>Posologie et dilution identiques à la voie IV (C-1) ; perfusion SC de 30–60 min par gravité, cathéter souple (C-1) ; cuisse, abdomen ou région scapulaire (C-1) ; bolus seulement si la perfusion est impossible (C-1)</td></tr>
 <tr><td>Surveillance</td><td>Point de ponction à chaque perfusion et au moins 1 fois/j ; cathéter ≤ 5 j au même site ; hématome si anticoagulant ou antiagrégant (C-2) ; téicoplanine : dosage de la résiduelle (B-1)</td></tr>
 </table></div>
 ${refChips(['spilf_sc26'])}`;
}
/* ---------- Biodisponibilité orale (Pharmaco > PK/PD § 9) ---------- */
function bioavInner(){
 const rx=/biodisponibilit[ée][^;)]*/i;
 const rows=(window.DRUGS||[]).map(d=>{ const m=(d.forms||'').match(rx)||(d.pkpd||'').match(rx); return m?`<tr><td><a href="#m-${d.id}">${esc(d.name)}</a></td><td>${esc(m[0].replace(/^biodisponibilit[ée]\s*/i,''))}</td></tr>`:''; }).filter(Boolean).join('');
 return `<h3 id="bioav">9. Biodisponibilité orale (relais oral)</h3>
 <p class="small">Valeurs reprises des fiches molécules (RCP / base de données publique des médicaments). Une biodisponibilité proche de 100 % permet un relais oral à dose identique si le tube digestif fonctionne. ⚠ Fluoroquinolones, cyclines : chélation par les cations et la nutrition entérale (espacer ≥ 2 h ou préférer l'IV).</p>
 <div class="tblwrap"><table class="tbl tx"><tr><th>Molécule</th><th>Biodisponibilité orale</th></tr>${rows}</table></div>
 ${refChips(['bdpm','gpr'])}`;
}
/* ---------- Allergies aux antibiotiques (Pharmaco) ---------- */
function viewALL(){
 return pharmaShell('all', `<h2>Allergie déclarée aux antibiotiques — évaluation et choix (ESCMID 2026)</h2>
 <div class="note">Seules 5 à 10 % des allergies déclarées correspondent à une vraie hypersensibilité immunologique. Une étiquette erronée conduit à des molécules moins efficaces, plus larges ou plus toxiques. <b>Réaction grave retardée</b> (SJS/NET, DRESS, atteinte d'organe) : éviter toute la classe en cause.</div>
 <h3 id="eval">1. Évaluer l'étiquette</h3>
 <ul>
  <li>Toute étiquette « allergie à la pénicilline » doit être évaluée ; prioriser selon le besoin si les ressources manquent (forte).</li>
  <li><b>Risque très faible</b> (molécule retolérée depuis, étiquette fondée sur un antécédent familial ou une crainte, symptômes non allergiques) : retirer l'étiquette sans test (forte, niveau modéré).</li>
  <li><b>Risque faible</b> (réaction cutanée non grave > 5 ans, éruption isolée, symptômes oubliés) : test de provocation avec la β-lactamine en cause (forte, faible). Patient hospitalisé avec réaction retardée non grave > 5 ans : la molécule peut être donnée sans test, avec suivi ; retirer l'étiquette si tolérée (faible, faible).</li>
  <li>Réaction immédiate non grave ≤ 5 ans, ou réaction immédiate grave quelle que soit l'ancienneté : bilan allergologique avant réexposition (forte, faible).</li>
  <li>Test de provocation par un non-allergologue possible chez le patient à faible risque, uniquement là où une anaphylaxie peut être traitée : consentement, surveillance, 1 prise ou paliers, 1 h d'observation, consignes écrites. Pas chez le patient instable, avec atteinte respiratoire ou cardiaque sévère, enceinte ou incapable de consentir — souvent le cas en réanimation (forte). Pas de provocation prolongée sur plusieurs jours après une provocation négative (forte).</li>
 </ul>
 <h3 id="choix">2. Que donner ? (allergie non grave ou immédiate hors anaphylaxie sévère)</h3>
 <div class="tblwrap"><table class="tbl tx"><tr><th>Allergie déclarée</th><th>Utilisable</th><th>Niveau</th></tr>
 <tr><td>Pénicilline, réaction immédiate ≤ 5 ans</td><td>Éviter toutes les pénicillines</td><td>Forte, faible</td></tr>
 <tr><td>Pénicilline, immédiate</td><td>Céphalosporines à <b>chaîne latérale R1 différente</b> ; <b>céfazoline</b> quelle que soit la gravité ou l'ancienneté</td><td>Forte, modéré</td></tr>
 <tr><td>Pénicilline, immédiate ou retardée non grave à faible risque</td><td><b>Carbapénèmes et aztréonam</b> sans test préalable</td><td>Forte, faible</td></tr>
 <tr><td>Pénicilline, retardée non grave</td><td>Céphalosporines à R1 différente, quelle que soit l'ancienneté ; autres pénicillines à l'hôpital si > 5 ans</td><td>Faible, faible</td></tr>
 <tr><td>Céphalosporine, immédiate</td><td>Céphalosporines à R1 différente (forte) ; carbapénèmes (faible) ; bilan allergologique à discuter</td><td>Modéré / faible</td></tr>
 <tr><td>Céphalosporine, retardée non grave</td><td>Céphalosporines à R1 différente (forte) ; <b>aztréonam, sauf si la molécule en cause est la ceftazidime ou le céfidérocol</b> (forte) ; carbapénèmes (faible)</td><td>Faible / très faible</td></tr>
 <tr><td>Non-β-lactamine</td><td>Réaction grave : éviter la molécule et sa classe ; non grave : réintroduction possible par test de provocation</td><td>Forte / faible</td></tr>
 </table></div>
 <p class="small muted">Anaphylaxie sévère : avis spécialisé avant toute β-lactamine, y compris céfazoline, carbapénème ou aztréonam (exception prévue par les recommandations).</p>
 ${refChips(['escmid_allergy26'])}
 <h3 id="r1">3. Chaînes latérales R1 partagées (réactivité croisée)</h3>
 <p class="small">La réactivité croisée entre pénicillines et céphalosporines repose surtout sur la chaîne latérale R1 (revue Chaudhry 2019). Groupes usuels :</p>
 <div class="tblwrap"><table class="tbl tx"><tr><th>Groupe R1</th><th>Molécules</th></tr>
 <tr><td>Aminobenzyle</td><td>Amoxicilline, ampicilline — céfalexine, céfadroxil, céfaclor</td></tr>
 <tr><td>Benzyle / thiényle</td><td>Pénicilline G — céfalotine, céfoxitine</td></tr>
 <tr><td>Méthoxy-imino aminothiazole</td><td>Céfotaxime, ceftriaxone, céfépime, cefpodoxime (céfuroxime : R1 voisine)</td></tr>
 <tr><td>Ceftazidime</td><td>Ceftazidime — aztréonam (R1 identique) ; céfidérocol (ESCMID 2026 : pas d'aztréonam si la réaction est due à l'une de ces deux molécules)</td></tr>
 <tr><td>Aucune R1 partagée</td><td>Céfazoline</td></tr>
 </table></div>
 ${refChips(['chaudhry19','escmid_allergy26'])}
 <h3 id="iu">4. Exemple : IU masculine fébrile et allergie à toutes les β-lactamines (SPILF 2026)</h3>
 <p class="small">Sans sepsis : FQ si pas de FQ depuis 6 mois, sinon amikacine en dose unique puis avis ; sepsis ou choc : amikacine + FQ, puis avis. Voir la fiche <a href="#p-iu">IU grave</a>.</p>
 ${refChips(['spilf_ium26'])}`);
}
/* ---------- PK/PD & STP ---------- */
function viewPKPD(){ return pharmaShell('pkpd', pkpdInner()); }
function pkpdInner(){
 const row=(a)=>`<tr>${a.map(x=>`<td>${x}</td>`).join('')}</tr>`;
 return `<h2>Principes PK/PD et suivi thérapeutique pharmacologique (STP) en réanimation</h2>
 <div class="note"><b>Message clé (SFAR/SFPT 2019)</b> : pour les β-lactamines chez le patient de réanimation, viser une <b>concentration libre ≥ 4 à 8 × la CMI pendant 100 % de l'intervalle</b> (fC<sub>min</sub> ou fC<sub>ss</sub> ≥ 4–8 × CMI), au moyen d'une <b>dose de charge</b>, de la <b>forte posologie</b>, d'une <b>perfusion prolongée ou continue</b> et d'un <b>STP</b>. Les tableaux CA-SFM/SPILF (« forte posologie ») visent seulement 100 % fT > CMI : en réanimation, l'app privilégie la cible SFAR et propose la forte posologie par défaut.</div>

 <h3>1. Pourquoi 4 à 8 × CMI ?</h3>
 <ul>
  <li>L'effet bactéricide des β-lactamines est maximal (plateau) pour des concentrations ≈ 4–5 × CMI ; au-delà, peu de gain, mais la toxicité augmente (neurotoxicité au-delà de ≈ 8–10 × CMI pour certaines molécules).</li>
  <li>Compenser la diffusion tissulaire incomplète (poumon, LCS, os) : la concentration plasmatique libre surestime la concentration au site.</li>
  <li>Limiter la sélection de mutants résistants (fenêtre de sélection) et l'effet inoculum.</li>
  <li>En réanimation, la variabilité PK est majeure (cf. §4) : une cible haute laisse une marge de sécurité contre le sous-dosage.</li>
 </ul>
 <p class="small muted">CMI à utiliser : la CMI mesurée de la souche si disponible ; à défaut (probabiliste), la concentration critique EUCAST/CA-SFM ou l'ECOFF du germe suspecté (approche « pire cas »).</p>

 <h3>2. Indices PK/PD et cibles par classe</h3>
 <table class="tbl"><tr><th>Classe</th><th>Indice prédictif</th><th>Cible d'efficacité</th><th>Prélèvement / toxicité</th></tr>
 ${row(['β-lactamines (pénicillines, céphalosporines, carbapénèmes, monobactames)','Temps-dépendant : %fT > CMI','Réanimation (SFAR/SFPT) : <b>fC ≥ 4–8 × CMI sur 100 % de l\'intervalle</b> (classiquement 40–70 % fT > CMI selon la classe)','Intermittent : C<sub>min</sub> (juste avant la dose suivante). Continu : C<sub>ss</sub> (à tout moment après l\'état d\'équilibre, ≈ 24 h ; plus tôt avec dose de charge). Toxicité indicative : céfépime C<sub>min</sub> > ≈ 20 mg/L ; pipéracilline > ≈ 150 mg/L ; méropénème C<sub>min</sub> > ≈ 45–60 mg/L.'])}
 ${row(['Aminosides','Concentration-dépendant : C<sub>max</sub>/CMI (et AUC/CMI)','C<sub>max</sub>/CMI ≥ 8–10 (amikacine 60–80 mg/L ; gentamicine/tobramycine 30–40 mg/L)','Pic 30 min après la fin d\'une perfusion de 30 min ; C<sub>min</sub> avant réinjection : amikacine < 2,5 mg/L, genta/tobra < 0,5 mg/L (ANSM 2011). Dosage du pic dès la 1re injection en réanimation.'])}
 ${row(['Vancomycine','AUC<sub>24</sub>/CMI','AUC 400–600 (CMI ≤ 1) ; continu : C<sub>ss</sub> 20–25 mg/L','C<sub>ss</sub> à H24 en continu ; AUC par 2 points (pic + résiduel) ou bayésien en intermittent ; néphrotoxicité si AUC > 600–700.'])}
 ${row(['Téicoplanine','AUC/CMI','C<sub>min</sub> 20–30 mg/L (30–40 pour endocardite/os)','C<sub>min</sub> à J3–J5 (demi-vie longue).'])}
 ${row(['Fluoroquinolones','AUC<sub>24</sub>/CMI et C<sub>max</sub>/CMI','AUC/CMI > 125 (BGN), > 30–50 (pneumocoque) ; C<sub>max</sub>/CMI > 8–12','Peu dosées en routine.'])}
 ${row(['Daptomycine','AUC/CMI, C<sub>max</sub>/CMI','AUC/CMI élevée (doses 8–12 mg/kg)','C<sub>min</sub> < 24,3 mg/L (toxicité musculaire).'])}
 ${row(['Linézolide','AUC/CMI (80–120) et %T > CMI (≥ 85 %)','C<sub>min</sub> 2–7 mg/L','Myélotoxicité si C<sub>min</sub> > 7–8 mg/L.'])}
 ${row(['Colistine','AUC/CMI (fAUC)','C<sub>ss</sub> moyenne ≈ 2 mg/L','Néphrotoxicité au-delà ; centres experts.'])}
 ${row(['Fluconazole','AUC/CMI','AUC/CMI > 100 (Candida)','Rarement dosé.'])}
 ${row(['Voriconazole / posaconazole / isavuconazole','AUC/CMI','Vorico C<sub>min</sub> 1–5,5 mg/L ; posa > 1 mg/L (traitement) ; isavu ≈ 2–4 mg/L','C<sub>min</sub> à J3–J5 (vorico) puis hebdomadaire ; à J5–J7 (posa/isavu).'])}
 ${row(['Échinocandines','C<sub>max</sub>/CMI, AUC/CMI','—','Non dosées en routine.'])}
 ${row(['Amphotéricine B','C<sub>max</sub>/CMI','—','Non dosée.'])}
 ${row(['Flucytosine','T > CMI','Pic 30–80 mg/L','Toxicité > 100 mg/L.'])}
 </table>

 <h3>3. Adapter la dose à partir d'un dosage</h3>
 <ul>
  <li><b>Pharmacocinétique linéaire (β-lactamines, vancomycine en continu)</b> : nouvelle dose ≈ dose actuelle × (cible / concentration mesurée). Ex. pipéracilline en continu 16 g/24 h, C<sub>ss</sub> 40 mg/L pour une cible 64 mg/L (4 × CMI 16) → ≈ 25 g/24 h (vérifier la dose maximale/tolérance, avis pharmacologue).</li>
  <li><b>Aminosides</b> : pic insuffisant → augmenter la dose unitaire ; C<sub>min</sub> trop élevée → espacer l'intervalle (ne pas diminuer la dose).</li>
  <li>Recontrôler 24–48 h après chaque modification et à chaque changement de fonction rénale/EER.</li>
  <li>Les logiciels bayésiens (centres) permettent d'estimer l'AUC et d'individualiser plus finement.</li>
 </ul>

 <h3>4. Sources de variabilité PK en réanimation</h3>
 <ul>
  <li><b>↑ Volume de distribution</b> (remplissage, fuite capillaire, œdèmes, ECMO, drainage) → la <b>dose de charge</b> dépend du Vd, <b>pas</b> de la fonction rénale : jamais réduite.</li>
  <li><b>Hyperclairance</b> (ClCr ≥ 130 mL/min) : fréquente chez le jeune cérébrolésé (HSA, TC), polytraumatisé, brûlé → sous-dosage des molécules à élimination rénale. Mesurer la ClCr urinaire.</li>
  <li><b>Hypoalbuminémie</b> : ↑ fraction libre et clairance des molécules très liées (ceftriaxone, ertapénème, cloxacilline, céfazoline, téicoplanine, daptomycine).</li>
  <li><b>IRA</b> : souvent transitoire → ne pas réduire les β-lactamines durant les 24 premières heures (SFAR/SFPT 2019).</li>
  <li><b>EER</b> : clairance extracorporelle dépendant du débit d'effluent, de la membrane (adsorption : ex. caspofungine/AN69), du coefficient de tamisage → STP.</li>
  <li><b>Obésité</b> : poids de dosage spécifique par molécule (onglet Patient ; abxbmi).</li>
 </ul>

 <h3>5. Modes d'administration</h3>
 <ul>
  <li><b>Perfusion prolongée (3–4 h) ou continue</b> des β-lactamines (après dose de charge en 30 min) : recommandée chez les patients les plus graves, en cas de CMI élevée et d'infection respiratoire basse (SFAR/SFPT 2019) ; vérifier la stabilité de chaque molécule (SPILF/SFPC 2025 : méropénème ≤ 8 h, amoxicilline ≤ 12 h en NaCl, imipénème et amox-clav non adaptés). SSC 2026 : perfusion prolongée en entretien après dose de charge = <b>recommandation forte</b> (relevée depuis 2021) chez l'adulte en sepsis ou choc septique.</li>
  <li><b>Aminosides</b> : dose unique journalière en 30 min.</li>
  <li><b>Vancomycine</b> : continu après dose de charge (atteinte plus rapide des cibles, moins de néphrotoxicité).</li>
 </ul>

 <h3>6. Quand demander un STP ?</h3>
 <p>Hyperclairance, EER/ECMO, obésité, CMI élevée ou BGN non fermentant, infection du SNC/endocardite/os, échec clinique, toxicité suspectée (neurologique : céfépime, pipéracilline, méropénème, imipénème), molécule à marge étroite (aminosides, vancomycine, linézolide, voriconazole).</p>
 ${refChips(['sfar_bl2019','doses26','spilf_perf25','ansm_amino11','vanco20','colis19','goutelle23','abxbmi'])}
 ${diffInner()}
 ${scInner()}
 ${bioavInner()}`;
}

/* ---------- PHARMACO : sous-onglets ---------- */
const PHARMA_SUB=[['pkpd','PK/PD & STP','#pharmaco'],['tox','Toxicités & surveillance','#pharmaco-tox'],['atx','Antitoxiniques','#pharmaco-atx'],['bio','Anti-biofilm','#pharmaco-bio'],['ivt','Intraventriculaire','#pharmaco-ivt'],['all','Allergies','#pharmaco-all']];
function pharmaShell(cur, inner){
 return `<section class="card"><div class="seg wrap subtabs">${PHARMA_SUB.map(([k,l,h])=>`<a class="${k===cur?'on':''}" href="${h}">${l}</a>`).join('')}</div>${inner}</section>`;
}
function viewTox(){
 const S=window.SURV||{};
 const idx=window.DRUGS.filter(d=>S[d.id]).map(d=>`<tr><td><a href="#m-${d.id}:s-surv">${esc(d.name)}</a></td><td>${S[d.id].map(x=>x.q.replace(/<[^>]+>/g,'')).join(' · ')}</td></tr>`).join('');
 return pharmaShell('tox', `<h2>Toxicités des anti-infectieux et surveillance</h2>
 <div class="transv"><b>Sommaire</b> : <a href="#pharmaco-tox:neurotox">1. Encéphalopathie β-lactamines</a> · <a href="#pharmaco-tox:nephro">2. Néphrotoxicité (vanco + pip-tazo ; cloxa vs céfazoline)</a> · <a href="#pharmaco-tox:lzdmyelo">3. Linézolide</a> · <a href="#pharmaco-tox:amino">4. Aminosides</a> · <a href="#pharmaco-tox:polymyx">5. Polymyxines</a> · <a href="#pharmaco-tox:interneuro">6. Interactions neuroréa</a> · <a href="#pharmaco-tox:seuils">7. Seuils</a> · <a href="#pharmaco-tox:survidx">8. Index surveillance</a> · <a href="#pharmaco-tox:fq">9. Fluoroquinolones</a></div>
 <h3 id="neurotox">1. Encéphalopathie (neurotoxicité) aux β-lactamines</h3>
 <div class="narbox"><b>Protocole NAR</b> : céfépime à dose méningée → <b>dosage systématique à 48 h ± EEG</b> ; PAVM tardive : céfépime possible « en faisant attention au risque d'encéphalopathie ».</div>
 <p><b>Mécanisme</b> : antagonisme GABA-A dépendant de la concentration (céfépime : passage de la barrière hémato-encéphalique).</p>
 <p><b>Présentation</b> (revue systématique des neurotoxicités du céfépime) :</p>
 <ul class="pts">
  <li>Toujours une altération de l'état mental : baisse de vigilance (47 %), myoclonies (42 %), confusion (42 %).</li>
  <li>EEG anormal chez tous les patients explorés : ondes triphasiques (40 %), pointes focales (39 %), <b>état de mal non convulsif (25 %)</b>, état de mal myoclonique (7 %).</li>
  <li>Début médian <b>4 jours</b> après l'introduction ; <b>résolution médiane en 2 jours</b> après l'intervention.</li>
  <li>48 % des patients étaient surdosés pour leur fonction rénale, mais <b>26 % ont fait une neurotoxicité malgré une posologie adaptée</b>.</li>
  <li>Diagnostic difficile en réanimation : symptômes variés et fréquents chez ces patients (a fortiori chez le cérébrolésé).</li>
 </ul>
 <p><b>Facteur de risque principal</b> : <b>insuffisance rénale</b>, surtout si la dose n'est pas réduite.</p>
 <p><b>Concentrations associées à la neurotoxicité</b> (résiduelles, études observationnelles) :</p>
 <table class="tbl"><tr><th>Molécule</th><th>Seuil associé</th><th>Source</th></tr>
 <tr><td>Céfépime</td><td>Cmin ≥ 22 mg/L : 50 % de probabilité de neurotoxicité</td><td>Lamoth 2010 (neutropéniques fébriles, IR légère)</td></tr>
 <tr><td>Céfépime</td><td>Cmin > 20 mg/L ; Css > 60 mg/L (perfusion continue)</td><td>Revue STP 2024</td></tr>
 <tr><td>Pipéracilline</td><td>Cmin > 361,4 mg/L : 50 % de risque</td><td>Imani 2017</td></tr>
 <tr><td>Méropénème</td><td>Cmin > 64,2 mg/L : 50 % de risque</td><td>Imani 2017</td></tr>
 <tr><td>Flucloxacilline (≈ cloxacilline)</td><td>Cmin > 125,1 mg/L : 50 % de risque</td><td>Imani 2017</td></tr></table>
 <p><b>Conduite à tenir</b> :</p>
 <ul class="pts">
  <li>Évoquer le diagnostic devant toute dégradation neurologique inexpliquée sous β-lactamine (vigilance, myoclonies, crises) : <b>dosage (STP) et EEG</b>.</li>
  <li>Interventions rapportées : <b>arrêt ou changement de molécule</b>, réduction de dose, <b>antiépileptique</b> (benzodiazépine) si état de mal, <b>hémodialyse</b> (céfépime) dans les formes graves avec insuffisance rénale.</li>
  <li>Prévention : adapter à la fonction rénale (y compris à la récupération d'une IRA), STP chez les patients à risque (SFAR/SFPT 2019 : STP en cas de toxicité suspectée).</li>
  <li>Imipénème : abaisse le seuil épileptogène (RCP) ; méropénème, céfépime, ceftazidime, pipéracilline et imipénème sont listés parmi les molécules justifiant un STP pour toxicité neurologique (sous-onglet PK/PD & STP, section 6).</li>
 </ul>
 ${refChips(['nar25','payne17','lamoth10','imani17','ckj_tdm24','sfar_bl2019'])}


 <h3 id="nephro">2. Néphrotoxicité</h3>
 <p><b>2a. Vancomycine + pipéracilline-tazobactam</b></p>
 <ul class="pts">
  <li><b>Méta-analyse (≈ 24 800 patients)</b> : IRA chez 22,2 % sous vancomycine + pip-tazo contre 12,9 % sous comparateurs (nombre de patients à traiter pour un effet néfaste : 11). OR 3,40 contre vancomycine seule ; OR 2,68 contre vancomycine + céfépime ou carbapénème.</li>
  <li><b>Chez les patients de réanimation</b> (sous-analyse, 968 patients) : pas de différence significative contre vancomycine + céfépime/carbapénème (OR 1,43 ; IC 95 % 0,83–2,47).</li>
  <li><b>Essai randomisé ACORN</b> (2 511 adultes, céfépime contre pip-tazo, 2023) : pas de différence sur l'IRA stade 3 ou le décès à J14, mais <b>plus de dysfonction neurologique sous céfépime</b> — argument à peser en neuroréanimation.</li>
  <li>Pratique : surveiller la créatinine et la vancocinémie (cibles du service), limiter la durée de l'association (désescalade à 48–72 h).</li>
 </ul>
 ${refChips(['luther18','acorn23','nar25'])}
 <p id="cfzclox"><b>2b. Cloxacilline contre céfazoline (bactériémie à SAMS)</b></p>
 <p class="muted">Chiffres présentés dans l'ordre <b>céfazoline contre pénicilline M</b> (cloxacilline ou flucloxacilline).</p>
 <table class="tbl"><tr><th></th><th>CloCeBa (France, Lancet 2025)</th><th>SNAP, volet SAMS (NEJM 2026)</th></tr>
 <tr><td>Schéma</td><td>Randomisé ouvert, non-infériorité, 21 centres, 292 patients</td><td>Plateforme adaptative internationale, 1 341 patients, arrêt anticipé (non-infériorité atteinte)</td></tr>
 <tr><td>Doses</td><td>Céfazoline 25–50 mg/kg/8 h (≤ 6 g/j) ; cloxacilline 25–50 mg/kg/4–6 h (8–12 g/j) ; molécule randomisée imposée les 7 premiers jours</td><td>Céfazoline 2 g/8 h (2 g/6 h si réanimation, endocardite ou SNC) ; flucloxacilline 2 g/6 h (2 g/4 h forte dose) ; cloxacilline 2 g/4 h</td></tr>
 <tr><td>Efficacité</td><td>Succès à J90 (composite) : <b>75 % contre 74 %</b> → non-infériorité</td><td>Mortalité J90 : <b>15,0 % contre 17,0 %</b> (ORa 0,81) → non-infériorité (probabilité 99,2 %), supériorité probable (89,8 %) mais non démontrée</td></tr>
 <tr><td>IRA</td><td><b>1/134 contre 15/128 à J7</b> ; 4/111 contre 19/99 en fin de traitement</td><td><b>13,9 % contre 19,6 % à J14</b> (ORa 0,67) ; stade 3 : 1,8 % contre 2,9 %</td></tr>
 <tr><td>Autres</td><td>Événements indésirables graves à J7 : 14 contre 30</td><td>Arrêt pour effet indésirable : <b>1,6 % contre 9,1 %</b> ; nouvelle EER à J90 : 2,5 % contre 4,1 % (non significatif)</td></tr>
 <tr><td>Exclusions / limites</td><td>Exclus : AVC < 1 mois, abcès cérébral, méningite ; implant endovasculaire ; matériel infecté. Peu de formes graves (Pitt médian 0)</td><td>Infections du SNC : 0,5 % des patients (aucune conclusion) ; réanimation à l'inclusion ≈ 11 % (pas d'analyse dédiée) ; dialysés exclus ; endocardites : 104 patients, effectif insuffisant</td></tr></table>
 <ul class="pts">
  <li><b>Recommandations</b> : endocardite à SAMS sur valve native, « céfazoline ou cloxacilline » 4–6 semaines (ESC 2023 ; SPILF/AEPEI 2025).</li>
  <li><b>En résumé</b> : efficacité comparable et <b>nettement moins d'IRA et d'arrêts pour intolérance sous céfazoline</b>.</li>
  <li><b>Mécanisme côté pénicilline M</b> : néphrite interstitielle immuno-allergique (RCP) ; effet dose (CloCeBa : 8–12 g/j).</li>
  <li><b>Effet inoculum (β-lactamase de type A)</b> : question non tranchée. Dans CloCeBa, échecs microbiologiques 10 % contre 5 % dans ce sous-groupe (non significatif) ; dans SNAP, analyses non encore publiées. Endocardites et foyers profonds restent peu représentés.</li>
  <li><b>Système nerveux central</b> : <b>pas de données</b> dans ces deux essais (exclus ou trop peu nombreux). La SPILF 2016 (rupture de pénicillines M) indiquait une diffusion faible dans le LCR et ne proposait pas la céfazoline pour le SNC. Données plus récentes : à forte dose en continu, concentrations libres dans le LCR au-dessus des CMI usuelles des SAMS (Grégoire 2019) ; série nantaise de méningites staphylococciques avec des concentrations LCR plus élevées sous céfazoline que sous cloxacilline (Le Turnier 2020) ; modèles PK en faveur de 8–12 g/j en continu (Onita 2025 ; Dubinsky 2026). Le <b>protocole NAR</b> prévoit 8–12 g/j IVSE (prioritaire). Pas d'essai randomisé.</li>
  <li><b>Pénicilline G (souche péni-S)</b> : dans SNAP (Lancet 2026), moins d'IRA qu'avec la (fluclo)xacilline (11 % contre 22 %), mortalité J90 14 % contre 21 % (non-infériorité).</li>
  <li><b>Pratique en neuroréa</b> (hors SNC) : la céfazoline est une option à privilégier chez le patient à risque rénal (IRA, néphrotoxiques associés : produits de contraste, aminosides, vancomycine) ; pour le SNC, cloxacilline ou céfazoline à forte dose en continu (protocole NAR). Surveillance de la céfazoline : TP hebdomadaire (NAR).</li>
 </ul>
 ${refChips(['cloceba25','snap_cfz26','snap_peni26','spilf_penim16','gregoire19','leturnier20','onita25','dubinsky26','esc_ei23','spilf_aepei25','nar25'])}
 <h3 id="lzdmyelo">3. Myélotoxicité du linézolide</h3>
 <ul class="pts">
  <li>Surveillance : <b>NFS 2 fois par semaine</b> (protocole NAR) ; RCP : 1 fois par semaine pour tous, plus étroite si cytopénie préexistante, insuffisance rénale sévère ou traitement > 10–14 jours.</li>
  <li><b>Concentrations</b> : une résiduelle > 7–8 mg/L est régulièrement associée à la thrombopénie ; cible de résiduelle proposée <b>2–8 mg/L</b>.</li>
  <li>Facteurs de risque indépendants dans une cohorte : <b>durée ≥ 10 jours</b> et <b>résiduelle > 8 mg/L</b>, les résiduelles élevées étant liées à l'insuffisance rénale.</li>
  <li>Au-delà de 28 jours : neuropathie optique et périphérique (surveillance de la vision, RCP).</li>
 </ul>
 ${refChips(['nar25','rcp_linez','crass19','lzd_front24'])}
 <h3 id="amino">4. Aminosides : néphro- et ototoxicité</h3>
 <ul class="pts">
  <li><b>Dose unique journalière</b> en perfusion de 30 min, durée <b>≤ 5 jours</b>, arrêt le plus souvent après 48–72 h (ANSM 2011).</li>
  <li>Les risques de toxicité rénale et auditive <b>augmentent fortement au-delà de 5–7 jours</b> (ANSM 2011).</li>
  <li>Résiduelle : si traitement > 5 jours (dosage après 48 h) ou insuffisance rénale (RCP gentamicine). Cibles du service : voir les fiches amikacine et gentamicine.</li>
  <li><b>Prédisposition génétique</b> : les variants mitochondriaux MT-RNR1 (m.1555A>G, m.1095T>C, m.1494C>T) exposent à une surdité après une seule dose. Recommandation CPIC 2022 : éviter les aminosides chez les porteurs connus, sauf si la gravité de l'infection l'emporte et en l'absence d'alternative. Rechercher un antécédent familial de surdité après aminoside.</li>
 </ul>
 ${refChips(['ansm_amino11','ansm_amino_ville11','rcp_genta','cpic_rnr1'])}
 <h3 id="polymyx">5. Polymyxines (colistine)</h3>
 <ul class="pts">
  <li>Néphrotoxicité dépendante de l'exposition : au-delà de la cible de concentration moyenne à l'équilibre (≈ 2 mg/L), <b>l'incidence et la sévérité de l'IRA augmentent</b> ; ces expositions sont considérées comme les maximales tolérables (consensus international 2019).</li>
  <li>La polymyxine B a une moindre néphrotoxicité potentielle (même consensus).</li>
  <li>Surveillance : fonction rénale au début puis régulièrement (RCP) ; neurotoxicité (paresthésies, blocage neuromusculaire, apnée).</li>
 </ul>
 ${refChips(['colis19','rcp_colis'])}
 <h3 id="interneuro">6. Interactions critiques en neuroréanimation</h3>
 <table class="tbl"><tr><th>Anti-infectieux</th><th>Interaction</th><th>Conséquence / conduite</th></tr>
 <tr><td>Carbapénèmes (méropénème, imipénème, ertapénème)</td><td>Acide valproïque</td><td>Chute rapide et durable de la valproatémie → crises : association déconseillée, changer d'antiépileptique ou d'antibiotique.</td></tr>
 <tr><td>Rifampicine</td><td>Nimodipine (contre-indiquée per os, déconseillée IV : ↓ concentrations par induction ; surveiller PA/doppler), antiépileptiques, AVK/AOD, voriconazole (contre-indiqué)</td><td>Inducteur puissant ; l'induction persiste ≈ 2 semaines après l'arrêt.</td></tr>
 <tr><td>Linézolide</td><td>ISRS, IRSNa, opioïdes sérotoninergiques</td><td>Syndrome sérotoninergique (effet IMAO faible) : surveillance étroite si l'association est inévitable.</td></tr>
 <tr><td>Imipénème, fluoroquinolones, céfépime</td><td>Lésion cérébrale, épilepsie</td><td>Abaissement du seuil épileptogène / neurotoxicité : préférer d'autres molécules si possible.</td></tr>
 <tr><td>Voriconazole, fluconazole, posaconazole</td><td>Substrats du CYP3A4 (nimodipine, midazolam, tacrolimus…)</td><td>Inhibition enzymatique : majoration des concentrations ; adapter et doser.</td></tr></table>
 ${refChips(['bdpm','rcp_linez'])}
 <h3 id="seuils">7. Seuils de concentration associés à une toxicité (autres classes)</h3>
 <table class="tbl"><tr><th>Molécule</th><th>Toxicité</th><th>Seuil rapporté</th></tr>
 <tr><td>Amikacine</td><td>Ototoxicité</td><td>Cmin > 5 mg/L</td></tr>
 <tr><td>Gentamicine, tobramycine</td><td>Ototoxicité</td><td>Cmin > 1 mg/L</td></tr>
 <tr><td>Linézolide</td><td>Neurotoxicité</td><td>Cmin > 2 mg/L et traitement > 4 semaines</td></tr>
 <tr><td>Colistine</td><td>Néphrotoxicité</td><td>Cmin > 2,4 mg/L</td></tr>
 <tr><td>Cotrimoxazole</td><td>Toxicité générale</td><td>Sulfaméthoxazole > 150 mg/L</td></tr></table>
 <p class="muted small">Seuils issus d'une revue (Clin Kidney J 2024, tableau 2). Pour les aminosides, le protocole NAR et l'ANSM retiennent des cibles de vallée plus basses avant réinjection (amikacine < 2,5 mg/L ; gentamicine < 0,5 mg/L) : voir les fiches molécules.</p>
 ${refChips(['ckj_tdm24','ansm_amino11'])}
 <h3 id="survidx">8. Surveillance par molécule (index)</h3>
 <p class="muted small">Détail (quand, pourquoi, source) dans la rubrique « Surveillance / particularités » de chaque fiche.</p>
 <table class="tbl"><tr><th>Molécule</th><th>À surveiller</th></tr>${idx}</table>
 <h3 id="fq">9. Fluoroquinolones : effets indésirables graves (SPILF/GPIP 2025)</h3>
 <p class="small">Effets parfois durables, invalidants ou irréversibles ; certains surviennent après l'arrêt (tendons). Arrêter la FQ dès les premiers signes de tendinite ou de neuropathie, ou si une infection à C. difficile est suspectée.</p>
 <div class="tblwrap"><table class="tbl tx"><tr><th>Terrain ou association</th><th>Risque</th></tr>
 <tr><td>Âge > 60 ans</td><td>Tendinopathie, convulsions, effets psychiatriques</td></tr>
 <tr><td>Insuffisance rénale, dose non adaptée, traitement long ou dose cumulée élevée</td><td>Tendinopathie, neuropathie</td></tr>
 <tr><td>Épilepsie</td><td>Lévofloxacine et ofloxacine contre-indiquées</td></tr>
 <tr><td>QT long, troubles électrolytiques, torsadogènes, hypokaliémiants, bradycardisants</td><td>Torsades de pointes (moxifloxacine contre-indiquée si QT long)</td></tr>
 <tr><td>Anévrisme ou dissection aortique</td><td>Atteinte aortique</td></tr>
 <tr><td>Corticoïdes systémiques, surtout prolongés</td><td>Tendinopathie (risque fortement majoré), atteinte aortique</td></tr>
 <tr><td>Diabète</td><td>Dysglycémies (hypoglycémies)</td></tr>
 <tr><td>Déficit en G6PD ; myasthénie</td><td>Hémolyse ; aggravation de la myasthénie</td></tr>
 <tr><td>AINS, médicaments abaissant le seuil épileptogène</td><td>Convulsions</td></tr>
 </table></div>
 ${refChips(['spilf_fq25'])}`);
}
function viewATX(){
 const A=window.ANTITOX; if(!A) return pharmaShell('atx','<p>—</p>');
 return pharmaShell('atx', `<h2>Antibiothérapie antitoxinique — puissance comparée</h2>
 <p class="muted small">Choc toxique, DHBN/fasciite nécrosante, pneumonie nécrosante à S. aureus PVL, gangrène gazeuse.</p>
 ${secs([
  {id:'a-ind', ico:'🎯', t:'Indications et principe', html:A.epi, open:true},
  {id:'a-tab', ico:'📊', t:'Puissance antitoxinique par molécule', html:A.diag, open:true},
  {id:'a-sch', ico:'💊', t:'Schémas', html:A.proba, open:true},
  {id:'a-arr', ico:'⏱', t:'Durée et arrêt', html:A.doc+'<br>'+A.duree, open:true}
 ])}
 <p>Fiches : <a href="#m-clinda">Clindamycine</a> · <a href="#m-linez">Linézolide</a> · <a href="#p-dhbn">DHBN</a> · <a href="#g-strepA">Streptocoque A</a> · <a href="#g-saureus">S. aureus</a></p>
 <h3>Références</h3>${refList(A.refs)}`);
}

function viewBIOF(){
 const A=window.ANTIBIOFILM; if(!A) return pharmaShell('bio','<p>—</p>');
 return pharmaShell('bio', `<h2>Antibiothérapie anti-biofilm — infections sur matériel</h2>
 <p class="muted small">DVE et dérivations, matériel rachidien ou crânien, cathéters, prothèses valvulaires et ostéo-articulaires.</p>
 ${secs([
  {id:'b-pri', ico:'🎯', t:'Principe et indications', raw:true, html:A.principe, open:true},
  {id:'b-tab', ico:'📊', t:'Rôle anti-biofilm par molécule', raw:true, html:A.tab, open:true},
  {id:'b-sit', ico:'🧠', t:'Conduite selon la situation', raw:true, html:A.situ, open:true},
  {id:'b-rif', ico:'💊', t:'Règles d\'utilisation de la rifampicine', raw:true, html:A.regles, open:true},
  {id:'b-dur', ico:'⏱', t:'Durées', raw:true, html:A.duree, open:true}
 ])}
 <p>Fiches : <a href="#m-rifam">Rifampicine</a> · <a href="#m-cipro">Ciprofloxacine</a> · <a href="#m-levo">Lévofloxacine</a> · <a href="#m-dapto">Daptomycine</a> · <a href="#p-ventri">Ventriculite</a> · <a href="#p-bact_kt">Bactériémie sur cathéter</a> · <a href="#p-endoc">Endocardite</a> · <a href="#g-saureus">S. aureus</a> · <a href="#g-scn">Staphylocoques à coagulase négative</a></p>
 <h3>Références</h3>${refList(A.refs)}`);
}

function viewIVT(){
 const A=window.IVTH; if(!A) return pharmaShell('ivt','<p>—</p>');
 return pharmaShell('ivt', `<h2>Antibiothérapie intrathécale et intraventriculaire</h2>
 <p class="muted small">Ventriculites et méningites associées aux soins (DVE, dérivation, réservoir d'Ommaya). Voie hors AMM sauf colistiméthate.</p>
 ${secs([
  {id:'i-ind', ico:'🎯', t:'Indications et principes', raw:true, html:A.indic, open:true},
  {id:'i-dos', ico:'💉', t:'Molécules et doses', raw:true, html:A.doses, open:true},
  {id:'i-adapt', ico:'📏', t:'Adapter au débit de la DVE et aux ventricules', raw:true, html:A.adapt, open:true},
  {id:'i-tech', ico:'🧪', t:'Préparation et administration', raw:true, html:A.tech, open:true},
  {id:'i-tox', ico:'⚠️', t:'Effets indésirables', raw:true, html:A.tox, open:true},
  {id:'i-dur', ico:'⏱', t:'Durée et surveillance', raw:true, html:A.duree, open:true},
  {id:'i-ev', ico:'📚', t:'Niveau de preuve', raw:true, html:A.preuves, open:false}
 ])}
 <p>Fiches : <a href="#p-ventri">Ventriculite</a> · <a href="#m-colis">Colistine</a> · <a href="#m-amika">Amikacine</a> · <a href="#m-genta">Gentamicine</a> · <a href="#m-vanco">Vancomycine</a> · <a href="#m-dapto">Daptomycine</a> · <a href="#pharmaco-bio">Anti-biofilm</a></p>
 <h3>Références</h3>${refList(A.refs)}`);
}

/* ---------- RÉFÉRENCES ---------- */
function viewRefs(){
 const by={FR:[],EU:[],US:[]}; Object.entries(R).forEach(([k,r])=>(by[r.lvl]||by.EU).push([k,r]));
 const sec=(t,a)=>`<ol class="reflist">${a.map(([k,r])=>`<li><a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)}</a> — <span class="muted">${esc(r.s)}</span></li>`).join('')}</ol>`;
 return `<section class="card"><h2>Références</h2>
 <div class="note">Hiérarchie appliquée : recommandations françaises en priorité (en cas de divergence, <b>SFAR/SRLF privilégiée</b> et divergence signalée), puis européennes, puis américaines. ePOPI (CMIT) et GPR servent de référentiels thérapeutiques complémentaires (abonnement). Posologies de base : annexe SPILF/SFPT/CA-SFM 2026 ; adaptation rénale : RCP/GPR ; obésité : abxbmi.</div>
 ${foldGroups('refs','rf',[['fr','🇫🇷','Françaises',by.FR.length,sec('',by.FR)],['eu','🇪🇺','Européennes / internationales',by.EU.length,sec('',by.EU)],['us','🇺🇸','Américaines',by.US.length,sec('',by.US)]])}</section>
 <section class="card noabbr"><details class="sec" id="glossaire"><summary><span class="ico">🔤</span>Glossaire des acronymes <span class="muted small" style="font-weight:500">· ${Object.keys(GL).length}</span></summary><div class="secbody"><p class="muted small">Dans toute l'application, les acronymes soulignés en pointillés affichent leur signification au survol ou au toucher.</p><dl class="gloss">${Object.keys(GL).sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'})).map(k=>`<dt>${esc(k)}</dt><dd>${esc(GL[k])}</dd>`).join('')}</dl></div></details></section>`;
}

/* ---------- ANTIBIOGRAMME ---------- */
const APP_VERSION='1.49';
let SAMPLE = null, sampleImages=false;
const PHOTO = {msg:'', thumbs:[]}; let PHOTO_TARGET='abg';
function photoMsg(h){ PHOTO.msg=h; const m=document.getElementById('photomsg'); if(m) m.innerHTML=h; }
function germOptions(sel){
 const groups={}; window.GERMS.forEach(g=>{(groups[g.cat]=groups[g.cat]||[]).push(g);});
 return '<option value="">— Choisir le germe —</option>'+Object.entries(groups).map(([c,gs])=>`<optgroup label="${esc(c)}">${gs.map(g=>`<option value="${g.id}" ${sel===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</optgroup>`).join('');
}
function phenoUI(iso, i){
 const g=G[iso.germ]; if(!g) return '';
 const ph=iso.ph||{};
 if(g.grp==='staph') return `<div class="pheno"><label class="chk"><input type="checkbox" data-ph="${i}:mr" ${ph.mr?'checked':''}> Méticillino-résistant (SARM / SCN méti-R)</label></div>`;
 if(['eb1','eb2','eb3'].includes(g.grp)) return `<div class="pheno">
   <label class="chk"><input type="checkbox" data-ph="${i}:blse" ${ph.blse?'checked':''}> BLSE</label>
   <label class="chk"><input type="checkbox" data-ph="${i}:ampc" ${ph.ampc?'checked':''}> Céphalosporinase hyperproduite</label>
   <label>Carbapénémase <select data-phs="${i}:carba"><option value="">Non</option>${['KPC','OXA48','MBL','NT'].map(x=>`<option value="${x}" ${ph.carba===x?'selected':''}>${({KPC:'KPC',OXA48:'OXA-48',MBL:'Métallo (NDM/VIM/IMP)',NT:'Non typée'})[x]}</option>`).join('')}</select></label></div>`;
 return '';
}
/* aide à la lecture interprétative (CA-SFM 2026, annexes 5 et 6) — suggestion, jamais automatique */
function phenoHint(iso,i){
 const g=G[iso.germ]; if(!g || !['eb1','eb2','eb3'].includes(g.grp)) return '';
 const a=iso.ast||{}, v=k=>a[k], nS=k=>a[k]==='SFP'||a[k]==='R', ph=iso.ph||{};
 const morg=['pmirabilis','pvulgaris','morganella'].includes(g.id);
 const carbaS = nS('ertapeneme') || nS('merope') || (!morg && nS('imipeneme'));
 let sug=null, why='', set=null;
 if(carbaS || v('temo')==='R'){
  if(v('cazavi')==='R' && v('aztavi')!=='R' && v('aztreo')==='S'){ sug='Métallo-β-lactamase (NDM, VIM, IMP)'; why='ceftazidime-avibactam R, aztréonam S'; set={carba:'MBL'}; }
  else if(v('cazavi')==='R' && v('aztreo')==='R'){ sug='Métallo-β-lactamase + BLSE'; why='ceftazidime-avibactam R, aztréonam R'+(v('aztavi')==='S'?', aztréonam-avibactam S':''); set={carba:'MBL',blse:true}; }
  else if(v('cazavi')==='S' && (v('merovabor')==='S'||v('imirele')==='S') && (nS('merope')||nS('imipeneme'))){ sug='KPC'; why='méropénème-vaborbactam ou imipénème-relebactam S alors que le carbapénème seul est SFP/R'; set={carba:'KPC'}; }
  else if(v('cazavi')==='S' && (v('ceftaz')==='R'||v('aztreo')==='R') && !v('merovabor') && !v('imirele') && v('temo')!=='R'){ sug='OXA-48-like + BLSE ou KPC'; why='carbapénème SFP/R, ceftazidime-avibactam S, ceftazidime ou aztréonam R ; méropénème-vaborbactam ou imipénème-relebactam (actifs sur KPC seulement) permettraient de trancher'; set={carba:'NT'}; }
  else if(v('cazavi')!=='R' && (v('temo')==='R' || carbaS)){ const bl = v('ceftaz')==='R'||v('aztreo')==='R'; sug='OXA-48-like'+(bl?' + BLSE':''); why=(v('temo')==='R'?'témocilline R':'carbapénème SFP/R')+(v('cazavi')==='S'?', ceftazidime-avibactam S':'')+(bl?' ; ceftazidime ou aztréonam R':', ceftazidime et aztréonam S'); set=bl?{carba:'OXA48',blse:true}:{carba:'OXA48'}; }
  if(!sug){ sug='Carbapénémase possible (non typable sur ces résultats)'; why='au moins un carbapénème SFP/R'+(v('temo')==='R'?' ou témocilline R':''); set={carba:'NT'}; }
 } else if(['cefotax','ceftriax','ceftaz'].some(nS)){
  if(nS('cefepime')){ sug='BLSE'; why='C3G R et céfépime SFP/R, carbapénèmes S'; set={blse:true}; }
  else if(v('cefepime')==='S'){ sug='Céphalosporinase hyperproduite'; why='C3G R, céfépime S'+(nS('pipetazo')?', pipéracilline-tazobactam R':''); set={ampc:true}; }
 }
 if(!sug) return '';
 const same = set && Object.keys(set).every(k=>ph[k]===set[k]);
 const rule = set.carba ? 'Rendre R aux carbapénèmes (ertapénème, imipénème, méropénème) même si « S » en brut.' : (set.blse ? 'BLSE : C3G, céfépime et aztréonam rendus R même si « S » en brut (CMI basses possibles).' : 'C3G et aztréonam rendus R même si SFP en brut ; céfépime utilisable si S.');
 return `<div class="note small cs-hint">🔎 <b>Profil évocateur : ${esc(sug)}</b> (${esc(why)}). ${esc(rule)} À confirmer par le laboratoire (test phénotypique, immunochromatographique ou moléculaire). <a href="#casfm:cs-lect">CA-SFM 2026, annexe 5</a>${same?'':` <button class="btn sm" data-phhint="${i}" data-set='${JSON.stringify(set)}'>Cocher ce phénotype</button>`}</div>`;
}
function astGrid(iso,i){
 const g=G[iso.germ]; if(!g) return '';
 const ids = Array.from(new Set([...(g.ast||[]), ...Object.keys(iso.ast||{})])).filter(x=>D[x]);
 if(!ids.length) return '<p class="muted">Pas d\'antibiogramme pertinent pour ce germe : propositions selon la sensibilité attendue.</p>';
 const nat = (window.ENGINE_INFO.NAT[g.grp]||[]).concat(window.ENGINE_INFO.NAT_GERM[g.id]||[]);
 return `<div class="astgrid">${ids.map(id=>{ const v=(iso.ast||{})[id]||''; const n=nat.includes(id);
   return `<div class="astrow ${n?'nat':''}"><span title="${esc(D[id].name)}">${esc(D[id].name)}${n?' <small>(R nat.)</small>':''}</span><div class="seg sm">${['S','SFP','R',''].map(x=>`<button class="${v===x?'on v'+(x||'0'):''}" data-ast="${i}:${id}:${x}">${x||'—'}</button>`).join('')}</div></div>`; }).join('')}</div>
   <div class="addab"><select data-addab="${i}"><option value="">+ ajouter une molécule testée…</option>${window.DRUGS.filter(d=>!ids.includes(d.id)).map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></div>`;
}
function viewABG(){
 const sites = window.SITES.map(s=>`<button class="chip ${AB.sites.includes(s.id)?'on':''}" data-tsite="${s.id}">${esc(s.l)}</button>`).join('');
 return `<section class="card">
 <h2>Antibiogramme → propositions thérapeutiques</h2>
 <div class="note small">Aide à la décision : propositions hiérarchisées selon les recommandations (FR > EU > US), à confronter au contexte clinique, aux protocoles locaux et à l'avis infectiologique/pharmacologique. Patient : ${patientSummary()} — <a href="#patient">modifier</a>.</div>
 <h3>1. Site(s) infecté(s) <small class="muted">(plusieurs possibles)</small></h3><div class="chips">${sites}</div>
 <h3>2. Antibiogramme(s)</h3>
 <div class="photo">
   <button type="button" class="btn primary" data-photo="cam">📷 Prendre une photo</button>
   <button type="button" class="btn" data-photo="lib">🖼 Photothèque / fichiers (plusieurs possibles)</button>
   <span class="warn small">🔒 Cadrer uniquement le tableau de l'antibiogramme : aucun nom, IPP ni date de naissance sur la photo.</span>
   <div id="thumbs" class="thumbs">${PHOTO.thumbs.map(u=>`<img src="${u}" alt="photo">`).join('')}</div>
   <span id="photomsg" class="muted">${PHOTO.msg || (SAMPLE? 'Lecture automatique par Claude — vérifiez toujours la transcription.' : 'Lecture automatique directement sur le téléphone (aucun compte, la photo ne quitte pas l\'appareil ; 1er usage : ≈ 5 Mo à télécharger). Vérifiez toujours la transcription.')}</span>
 </div>
 <div id="isos">${AB.isolates.map((iso,i)=>`<div class="iso"><div class="isohead"><b>Isolat ${i+1}</b>${iso.src?` <span class="muted small">${esc(({photo:'📷 lu par Claude',ocr:'📷 lu sur l\'appareil'})[iso.src]||iso.src)}</span>`:''}<select data-germ="${i}">${germOptions(iso.germ)}</select><button class="x" data-del="${i}" title="Supprimer">✕</button></div>${iso.raw?`<div class="muted small">Lu sur la photo : « ${esc(iso.raw)} »</div>`:''}${phenoUI(iso,i)}${phenoHint(iso,i)}${astGrid(iso,i)}</div>`).join('')}</div>
 <p><button class="btn" id="addiso">➕ Ajouter un isolat (saisie manuelle)</button> ${AB.isolates.length?'<button class="btn ghost" id="clearabg">Tout effacer</button>':''}</p>
 <h3>3. Propositions</h3>
 <div id="results">${renderResults()}</div>
 </section>`;
}
function optionCard(o, rank, sites, germ, iso){
 const names = o.c.d.map(x=>D[x].name).join(' + ');
 const statuses = o.st.map(s=>`<span class="pill s${s.s||'0'}">${esc(D[s.id].name)} : ${s.s==='E'?'non testé (attendu S)':s.s||'non testé'}${s.why&&s.s!=='E'?' — '+esc(s.why):''}</span>`).join(' ');
 const issues = o.siteIssues.filter(x=>x.v!=='ok').map(x=>`<span class="pill caution">${esc(D[x.x].name)} / ${esc(window.SITES.find(s=>s.id===x.s).l)} : ${x.v==='assoc'?'à associer (monothérapie réservée à l\'IU)':'diffusion/efficacité limitée'}</span>`).join(' ');
 const doses = o.c.d.map(x=>{ const d=D[x]; const st=(o.st.find(s=>s.id===x)||{}).s; const rk=window.regimenFor(d, st, sites, germ.grp, {grave:P.grave}); return `<div class="drugdose"><a href="#m-${x}"><b>${esc(d.name)}</b></a>${doseBlock(d, rk)}</div>`; }).join('');
 const refs = Array.from(new Set(o.c.d.flatMap(x=>D[x].refs.slice(0,3))));
 return `<details class="opt ${rank===1?'best':''}" ${rank<=2?'open':''}><summary><span class="rank">${rank}</span> <b>${esc(names)}</b>${o.c.salvage?' <span class="pill danger">sauvetage</span>':''}${o.c.broad?' <span class="pill caution">spectre large</span>':''}</summary>
  ${o.c.note?`<div class="rationale">${esc(o.c.note)}</div>`:''}
  <div>${statuses}</div>${issues?`<div>${issues}</div>`:''}
  ${o.warns.length?`<div class="warnbox">${o.warns.map(esc).join('<br>')}</div>`:''}
  ${doses}${refChips(refs)}</details>`;
}
function renderResults(){
 if(!AB.isolates.length) return '<p class="muted">Ajoutez un isolat (photo ou saisie).</p>';
 if(!AB.sites.length) return '<p class="warn">Sélectionnez au moins un site.</p>';
 const res = AB.isolates.map(iso=> iso.germ? window.evaluate(iso, AB.sites, P) : null);
 let html='';
 const globalNotes = [];
 globalNotes.push('Posologies : la forte posologie est proposée par défaut en réanimation (cible fC 4–8 × CMI, SFAR/SFPT 2019) ; la posologie standard n\'est proposée qu\'en désescalade si vous l\'autorisez dans l\'onglet Patient.');
 if(P.grave) globalNotes.push('Choc septique : 1re dose pleine sans adaptation rénale ; pas de réduction des β-lactamines pendant 24 h ; perfusion prolongée/continue après dose de charge (SFAR/SFPT 2019) ; aminoside 1–3 j associé pour les BGN (HAS 2019).');
 if(!band(P)) globalNotes.push('Fonction rénale non renseignée : posologies affichées pour fonction rénale normale.');
 if(AB.sites.some(s=>s==='snc'||s==='abces')) globalNotes.push('SNC : doses méningées, privilégier les molécules à bonne diffusion ; voie intraventriculaire possible en cas d\'échec/BGN multi-R (IDSA 2017) — cf. fiche « Ventriculite ».');
 if(AB.sites.includes('abdo')) globalNotes.push('Intra-abdominal (RFE SFAR 2026) : contrôle de la source prioritaire ; toujours associer le métronidazole aux molécules sans activité anti-anaérobie (céphalosporines, FQ, aztréonam) ; IIA associée aux soins en choc sous céfépime-métronidazole : ajouter linézolide, vancomycine ou teicoplanine (entérocoques) ; antifongique si levures à l\'examen direct ou ≥ 3 critères du Peritonitis score — cf. fiche « Infection intra-abdominale ».');
 if(globalNotes.length) html += `<div class="note">${globalNotes.map(esc).join('<br>')}</div>`;
 res.forEach((r,i)=>{
  const iso=AB.isolates[i];
  if(!r){ html+=`<div class="isores"><h4>Isolat ${i+1}</h4><p class="muted">Choisir le germe.</p></div>`; return; }
  if(r.error){ html+=`<div class="isores"><h4>Isolat ${i+1}</h4><p class="warn">${esc(r.error)}</p></div>`; return; }
  const durs = AB.sites.map(s=>`<li><b>${esc(window.SITES.find(x=>x.id===s).l)}</b> : ${esc(window.durationFor(s, r.germ, r.ctx))}</li>`).join('');
  const top = r.options.slice(0,4), more = r.options.slice(4);
  html += `<div class="isores"><h4>Isolat ${i+1} — ${esc(r.germ.name)}</h4>
   ${r.options.length? top.map((o,k)=>optionCard(o,k+1,AB.sites,r.germ,iso)).join('') : '<p class="warn">Aucune option satisfaisant tous les critères : avis infectiologique (voir options écartées).</p>'}
   ${more.length?`<details class="more"><summary>${more.length} autre(s) option(s)</summary>${more.map((o,k)=>optionCard(o,k+5,AB.sites,r.germ,iso)).join('')}</details>`:''}
   <div class="dur"><b>Durées indicatives</b> (retenir la plus longue si plusieurs sites) :<ul>${durs}</ul>${refChips(['spilf_durees21','sfar_pavm17','sfar_iia15','idsa_vent17','escmid_abces24'])}</div>
   ${r.excluded.length?`<details class="excl"><summary>Options écartées (${r.excluded.length})</summary><ul>${r.excluded.map(e=>`<li><b>${esc(e.c.d.map(x=>D[x].name).join(' + '))}</b> — ${esc(e.why)}</li>`).join('')}</ul></details>`:''}
   <p class="small"><a href="#g-${r.germ.id}">Fiche germe : ${esc(r.germ.name)}</a></p></div>`;
 });
 const comb = window.combineIsolates(res.filter(Boolean), AB.sites);
 if(comb){
  let box = `<div class="isores comb"><h4>🎯 Infection pluri-microbienne — schéma couvrant tous les isolats (à privilégier)</h4>`;
  const best = comb.common.filter(c=>!c.salv);
  if(best.length){
   const c0=best[0], ids=c0.k.split('+');
   box += `<div class="okbox"><b>${esc(ids.map(x=>D[x].name).join(' + '))}</b> — ${c0.nd===1?'<b>une seule molécule</b> active sur ':'active sur '}tous les isolats (${c0.opts.map((o,i)=>`isolat ${i+1} : ${o.st.map(s=>s.s==='E'?'attendu S':s.s).join('/')}`).join(' ; ')}).</div>`;
   box += ids.map(x=>{ const d=D[x]; const worst = c0.opts.some(o=>(o.st.find(s=>s.id===x)||{}).s==='SFP')?'SFP':'S'; const rk=window.regimenFor(d, worst, AB.sites, (res.find(Boolean)||{}).germ?.grp, {grave:P.grave}); return `<div class="drugdose"><a href="#m-${x}"><b>${esc(d.name)}</b></a>${doseBlock(d, rk)}</div>`; }).join('');
   if(best.length>1) box += `<p class="small">Autres schémas communs : ${best.slice(1,4).map(c=>esc(c.k.split('+').map(x=>D[x].name).join(' + '))).join(' ; ')}.</p>`;
  } else {
   box += `<p>Aucune molécule ne couvre efficacement tous les isolats : associer les 1res options — <b>${esc(comb.tops.map(o=>o.c.d.map(x=>D[x].name).join(' + ')).filter((v,i,a)=>a.indexOf(v)===i).join(' ⊕ '))}</b> (vérifier redondances et interactions).</p>`;
  }
  html = box + '</div>' + html;
 }
 return html;
}
function bindABG(root){
 $$('[data-tsite]',root).forEach(b=>b.onclick=()=>{ const s=b.dataset.tsite; AB.sites = AB.sites.includes(s)? AB.sites.filter(x=>x!==s) : [...AB.sites,s]; saveAB(); render(); });
 $('#addiso',root) && ($('#addiso',root).onclick=()=>{ AB.isolates.push({germ:'',ast:{},ph:{}}); saveAB(); render(); });
 $('#clearabg',root) && ($('#clearabg',root).onclick=()=>{ AB.isolates=[]; saveAB(); render(); });
 $$('[data-germ]',root).forEach(s=>s.onchange=()=>{ const i=+s.dataset.germ; AB.isolates[i].germ=s.value; saveAB(); render(); });
 $$('[data-del]',root).forEach(b=>b.onclick=()=>{ AB.isolates.splice(+b.dataset.del,1); saveAB(); render(); });
 $$('[data-phhint]',root).forEach(b=>b.onclick=()=>{ const iso=AB.isolates[+b.dataset.phhint]; iso.ph=Object.assign({},iso.ph||{},JSON.parse(b.dataset.set)); saveAB(); keepScroll(render); });
 $$('[data-ast]',root).forEach(b=>b.onclick=()=>{ const [i,id,v]=b.dataset.ast.split(':'); const a=AB.isolates[+i].ast||(AB.isolates[+i].ast={}); if(v) a[id]=v; else delete a[id]; if(id==='cloxa' && G[AB.isolates[+i].germ] && G[AB.isolates[+i].germ].grp==='staph'){ AB.isolates[+i].ph=AB.isolates[+i].ph||{}; AB.isolates[+i].ph.mr = (v==='R'); } saveAB(); keepScroll(render); });
 $$('[data-ph]',root).forEach(c=>c.onchange=()=>{ const [i,k]=c.dataset.ph.split(':'); (AB.isolates[+i].ph=AB.isolates[+i].ph||{})[k]=c.checked; saveAB(); keepScroll(render); });
 $$('[data-phs]',root).forEach(c=>c.onchange=()=>{ const [i,k]=c.dataset.phs.split(':'); (AB.isolates[+i].ph=AB.isolates[+i].ph||{})[k]=c.value||null; saveAB(); keepScroll(render); });
 $$('[data-addab]',root).forEach(s=>s.onchange=()=>{ if(!s.value) return; const i=+s.dataset.addab; (AB.isolates[i].ast=AB.isolates[i].ast||{})[s.value]='S'; saveAB(); keepScroll(render); });
}
function keepScroll(fn){ const y=window.scrollY; fn(); window.scrollTo(0,y); }

/* ---------- mise à jour (écran d'accueil iPhone : cache agressif) ---------- */
function hardReload(v){ const u=location.pathname+'?v='+(v||Date.now())+location.hash; location.replace(u); }
function checkUpdate(){
 if(location.protocol==='file:') { const f0=document.getElementById('forceupd'); if(f0) f0.onclick=e=>{e.preventDefault(); hardReload();}; return; }
 const f=document.getElementById('forceupd'); if(f) f.onclick=e=>{ e.preventDefault(); hardReload(); };
 try{ fetch('version.json?ts='+Date.now(), {cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{
   if(!j || !j.v || j.v===APP_VERSION) return;
   const b=document.createElement('div'); b.id='updbar'; b.innerHTML=`<span>Nouvelle version ${j.v} disponible</span><button type="button">Mettre à jour</button>`;
   b.querySelector('button').onclick=()=>hardReload(j.v); document.body.appendChild(b);
 }).catch(()=>{}); }catch(e){}
}
/* ---------- lecture photo via Claude ---------- */
function setupPhotoInputs(){
 // entrées <input type=file> permanentes, hors de la zone re-rendue : un re-rendu pendant que l'appareil photo est ouvert ne fait plus perdre la photo
 const mk=(id, cap, multi)=>{ let i=document.getElementById(id); if(i) return i; i=document.createElement('input'); i.type='file'; i.id=id; i.accept='image/*'; if(cap) i.setAttribute('capture','environment'); if(multi) i.multiple=true;
  i.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'; document.body.appendChild(i);
  i.addEventListener('change', ()=>{ const f=[...(i.files||[])]; if(f.length) (PHOTO_TARGET==='bio'?readBio:readPhotos)(f); i.value=''; }); return i; };
 const cam=mk('camIn',true,false), lib=mk('libIn',false,true);
 document.addEventListener('click', e=>{ const b=e.target.closest('[data-photo]'); if(!b) return; e.preventDefault(); PHOTO_TARGET=b.dataset.target||'abg'; (b.dataset.photo==='cam'?cam:lib).click(); });
}
async function shrink(file){
 try{ const img = await createImageBitmap(file); const max=1800; const s=Math.min(1, max/Math.max(img.width,img.height));
  const c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,'image/jpeg',0.85)); }catch(e){ return file; }
}
async function readPhotos(files){
 if(!files.length) return;
 PHOTO.thumbs.forEach(u=>{ try{URL.revokeObjectURL(u);}catch(e){} });
 PHOTO.thumbs = files.map(f=>{ try{ return URL.createObjectURL(f); }catch(e){ return ''; } }).filter(Boolean);
 const th=document.getElementById('thumbs'); if(th) th.innerHTML=PHOTO.thumbs.map(u=>`<img src="${u}" alt="photo">`).join('');
 photoMsg('✅ '+files.length+' photo(s) reçue(s).');
 if(!SAMPLE && window.claude && window.claude.use){ try{ SAMPLE = await window.claude.use('sample'); }catch(e){} }
 if(!SAMPLE) return readPhotosLocal(files);
 photoMsg('<span class="spin"></span> Lecture de '+files.length+' image(s) par Claude… (ne pas quitter la page)');
 try{
  const lim = SAMPLE.limits? await SAMPLE.limits() : {images:true};
  if(!lim || !lim.images) return readPhotosLocal(files);
  const blobs = await Promise.all(files.map(shrink));
  const drugList = window.DRUGS.map(d=>`${d.id}=${d.name}`).join('; ');
  const germList = window.GERMS.map(g=>`${g.id}=${g.name}`).join('; ');
  const prompt = `Tu es un assistant de microbiologie. Les images ci-jointes sont des photos d'un ou plusieurs antibiogrammes (ou antifongigrammes) de laboratoire français (CA-SFM/EUCAST). Transcris fidèlement CHAQUE isolat (une même photo peut contenir plusieurs germes).
Réponds UNIQUEMENT par un objet JSON valide de la forme :
{"isolates":[{"organism":"nom tel qu'écrit","germ_id":"id de la liste ou null","specimen":"prélèvement si indiqué","phenotype":{"mr":bool|null,"blse":bool|null,"ampc":bool|null,"carba":"KPC"|"OXA48"|"MBL"|"NT"|null},"results":[{"antibiotic":"nom tel qu'écrit","drug_id":"id de la liste ou null","sir":"S"|"SFP"|"R","mic":"valeur ou null"}],"comments":"commentaires du laboratoire"}]}
Règles : "I" ou "sensible à forte posologie/forte exposition" → "SFP". Oxacilline/céfoxitine R chez un staphylocoque → mr=true. Mentions BLSE, céphalosporinase hyperproduite, carbapénémase (KPC, OXA-48, NDM/VIM/IMP→MBL) → phenotype. "Gentamicine haut niveau" → drug_id "genta". C3G non précisée : utiliser "cefotax" pour céfotaxime et "ceftriax" pour ceftriaxone. N'invente aucune valeur absente ; si illisible, omets la ligne.
Liste des germes (id=nom) : ${germList}
Liste des molécules (id=nom) : ${drugList}`;
  let out;
  try{ out = await SAMPLE.json(prompt, {images:blobs, modelTier:'complex'}); }
  catch(e){ const r = await SAMPLE(prompt, {images:blobs, modelTier:'complex'}); const t=(r&&r.text)||''; out = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}')+1)); }
  const n = addIsolates((out && out.isolates)||[], 'photo');
  PHOTO.msg = n? `✅ ${n} isolat(s) transcrit(s) par Claude — <b>vérifiez chaque ligne avant d'utiliser les propositions</b>.` : 'Aucun isolat reconnu : réessayer avec une photo plus nette (bien à plat, sans reflet) ou saisir manuellement.';
  saveAB(); render();
 }catch(e){
  if(e && e.code==='not_granted'){ photoMsg('Autorisation Claude refusée : lecture sur l\'appareil à la place…'); }
  return readPhotosLocal(files);
 }
}
function addIsolates(isos, src){
 let n=0;
 isos.forEach(x=>{
  const gid = (x.germ_id && G[x.germ_id])? x.germ_id : window.matchGerm(x.organism||'');
  const ast={}; (x.results||[]).forEach(r=>{ const id=(r.drug_id && D[r.drug_id])? r.drug_id : window.matchDrug(r.antibiotic||''); if(id && ['S','SFP','R','I'].includes(r.sir)) ast[id] = r.sir==='I'?'SFP':r.sir; });
  const ph = x.phenotype||{}; if(ast.cloxa && ph.mr==null) ph.mr = ast.cloxa==='R';
  if(!gid && !Object.keys(ast).length) return;
  AB.isolates.push({germ:gid||'', ast, ph:{mr:!!ph.mr, blse:!!ph.blse, ampc:!!ph.ampc, carba:ph.carba||null}, raw:(x.organism||'')+(x.specimen?' — '+x.specimen:'')+(x.comments?' — '+x.comments:''), src});
  n++;
 });
 return n;
}
const OCRTXT = s => s? `<details class="ocrtxt"><summary>Texte lu sur la photo</summary><pre>${esc(s.slice(0,6000))}</pre></details>` : '';
async function readPhotosLocal(files){
 if(!window.OCR){ photoMsg('Module de lecture absent : saisir manuellement.'); return; }
 photoMsg('<span class="spin"></span> Lecture sur le téléphone (la photo ne quitte pas l\'appareil)…');
 try{
  let text = await window.OCR.recognize(files, m=>photoMsg('<span class="spin"></span> Passe 1 (standard) — '+esc(m)), '6', 0, 'g');
  let r = window.OCR.parseABG(text);
  // passes supplémentaires : fond normalisé (photo d'écran, moiré, reflets), mises en page atypiques, photo tournée — on garde la meilleure lecture
  const P2=[['6',0,'n','fond normalisé : écran, moiré, reflets'],['4',0,'n','colonnes'],['4',0,'g','colonnes'],['3',0,'g','mise en page automatique'],['6',90,'g','photo tournée'],['6',270,'g','photo tournée'],['11',0,'n','texte épars']];
  for(let i=0;i<P2.length;i++){ const [psm,rot,mode,lab]=P2[i];
   if((i>=1 && r.nres>=8) || (i>=3 && r.nres>=4)) break;
   const t2 = await window.OCR.recognize(files, m=>photoMsg(`<span class="spin"></span> Passe ${i+2} (${lab}) — `+esc(m)), psm, rot, mode);
   const r2 = window.OCR.parseABG(t2); if(r2.nres>r.nres || (r2.nres===r.nres && r2.isolates.length>r.isolates.length)){ r=r2; text=t2; }
  }
  const n = addIsolates(r.isolates, 'ocr');
  const nres = r.isolates.reduce((a,x)=>a+x.results.length,0);
  PHOTO.msg = (n? `✅ Lecture sur l'appareil : ${n} isolat(s), ${nres} résultat(s) reconnu(s)${r.ambig?` — ${r.ambig} ligne(s) non attribuée(s)`:''}. <b>Vérifiez chaque ligne et complétez</b> (germe, phénotype, molécules manquantes).`
    : 'Lecture sur l\'appareil : aucun résultat reconnu. Photo bien à plat, nette, cadrée sur le tableau, sans reflet — ou saisie manuelle ci-dessous.<br><span class="muted small">Photo d\'écran : téléphone bien parallèle à l\'écran, tableau remplissant la photo, sans reflet ; si des rayures (moiré) apparaissent, reculer un peu et zoomer. Un compte rendu papier ou un PDF ouvert sur le téléphone (capture d\'écran) se lit beaucoup mieux.</span>')
    + (n && nres<5 ? '<br><span class="muted small">Photo d\'écran : téléphone bien parallèle à l\'écran, tableau remplissant la photo, sans reflet ; si des rayures (moiré) apparaissent, reculer un peu et zoomer. Un compte rendu papier ou un PDF ouvert sur le téléphone (capture d\'écran) se lit beaucoup mieux.</span>' : '')
    + (n && !nres ? ' <b>Germe reconnu mais aucun résultat S/R lu</b> : ouvrir « Texte lu sur la photo » pour voir ce que le téléphone a lu (format de compte rendu non prévu ?).' : '') + OCRTXT(text);
  saveAB(); render();
 }catch(e){ photoMsg('Échec de la lecture sur l\'appareil ('+esc(String((e&&e.message)||e))+'). Saisie manuelle ci-dessous.'); }
}


/* ---------- RISQUE BMR PAR PAYS ---------- */
let PAYSX = 'hosp';
const LVCLS = ['muted','lv1','lv2','lv3','lv4'];
const lvBadge = (n) => `<span class="lvb ${LVCLS[n||0]}">${esc(window.PAYS.LV[n||0])}</span>`;
const SITU = [['hosp','Hospitalisé ≥ 24 h dans ce pays (12 derniers mois)'],['rapat','Rapatriement sanitaire / transfert direct d\'un hôpital de ce pays'],['sejour','Voyage ou séjour < 3 mois, sans hospitalisation'],['resid','Réside dans ce pays, sans hospitalisation']];
function paysRegles(){
 return `<details class="sec" open><summary><span class="ico">📘</span>Règles générales — valables pour tous les pays et toutes les situations</summary><div class="secbody">
 <h4>1. Qui dépister à l'admission ? (HCSP 2019)</h4>
 <table><tr><th>Situation</th><th>Conduite</th></tr>
 <tr><td>Hospitalisation ≥ 24 h à l'étranger dans les 12 derniers mois</td><td><b>Dépistage BHRe systématique, quel que soit le pays</b> + chambre seule et précautions complémentaires contact jusqu'aux résultats.</td></tr>
 <tr><td>Rapatriement sanitaire / transfert direct</td><td>Idem, avec <b>précautions spécifiques BHRe d'emblée</b> (organisation selon l'EOH).</td></tr>
 <tr><td>Séjour ou résidence à l'étranger dans les 3 derniers mois, sans hospitalisation</td><td><b>Analyse de risque</b> : pays (voir la fiche du pays), durée, antibiotiques, soins ou diarrhée sur place → dépistage si risque.</td></tr>
 <tr><td>Antécédent de portage BHRe ; contact d'un porteur</td><td>Dépistage et précautions selon la procédure EOH.</td></tr></table>
 <h4>2. Comment ?</h4>
 <ul class="fl"><li>Écouvillon <b>rectal</b> : EPC + ERG (culture ± PCR rapide des carbapénémases et de vanA/vanB).</li><li>SARM : écouvillon nasal (± périnée, plaies) selon la politique locale.</li><li>A. baumannii et <i>C. auris</i> : pas dans le dépistage BHRe standard ; à demander avec l'EOH si le pays est à risque (sites cutanés, gorge, aspiration trachéale ; aisselles + aines pour <i>C. auris</i>).</li><li>Prévenir l'EOH dès l'entrée ; levée des précautions après un dépistage négatif selon la procédure locale.</li></ul>
 <h4>3. Antibiothérapie probabiliste (sepsis grave / choc après séjour ou hospitalisation à l'étranger)</h4>
 <table><tr><th>Bactérie suspectée</th><th>Option</th></tr>
 <tr><td>Entérobactérie BLSE</td><td>Carbapénème</td></tr>
 <tr><td>EPC OXA-48</td><td>Ceftazidime-avibactam</td></tr>
 <tr><td>EPC KPC</td><td>Ceftazidime-avibactam, méropénème-vaborbactam, imipénème-relebactam</td></tr>
 <tr><td>EPC à métallo-β-lactamase (NDM, VIM, IMP)</td><td>Ceftazidime-avibactam + aztréonam (ou aztréonam-avibactam), céfidérocol</td></tr>
 <tr><td>A. baumannii résistant aux carbapénèmes</td><td>Ampicilline-sulbactam forte dose (référence SPILF/ePOPI) ; si grave, associé à colistine, tigécycline ou méropénème (CMI < 8) ; céfidérocol en dernier recours</td></tr>
 <tr><td>SARM</td><td>Linézolide (poumon), daptomycine ou vancomycine (bactériémie)</td></tr>
 <tr><td>ERG</td><td>Linézolide, daptomycine 10–12 mg/kg</td></tr>
 <tr><td><i>C. auris</i></td><td>Échinocandine</td></tr></table>
 <ul class="fl"><li>Couverture des EPC probabiliste : <b>seulement en cas de choc</b> avec hospitalisation récente en pays à risque, avec l'infectiologue, en attendant le dépistage (PCR rapide).</li><li>Après un simple voyage en zone tropicale, environ la moitié des voyageurs acquièrent une entérobactérie BLSE (≈ 70 % au retour d'Asie), portage le plus souvent < 3 mois (VOYAG-R).</li><li>Désescalade dès les résultats du dépistage et des prélèvements.</li></ul>
 <p class="muted">Le HCSP ne publie volontairement pas de liste de pays. Les niveaux par pays de cette application sont indicatifs (ECDC/OMS 2023–2024, OMS GLASS, Santé publique France, littérature).</p>
 </div></details>`;
}
function viewPaysList(){
 const P=window.PAYS; const q=(window.__paysQ||'');
 const list = q? P.find(q) : P.list;
 return `<section class="card"><h2>🌍 BMR / BHRe et séjour à l'étranger</h2>
 ${paysRegles()}
 <h3>Préconisations par pays</h3>
 <div class="toolbar"><input type="search" id="paysq" placeholder="Pays (ex. Maroc, Inde, Grèce…)" value="${esc(q)}"></div>
 <div class="tiles" id="paystiles">${paysTiles(list)}</div>
 ${refChips(['hcsp_bhre19','ecdc_who_amr23','ecdc_atlas','who_glass','spf_epc16','spf_bhre22','ruppe15','ecdc_cauris'])}</section>`;
}
function paysTiles(list){ const P=window.PAYS; return list.map(c=>`<a class="tile" href="#c-${c.id}"><b>${esc(c.name)}</b><span>EPC ${esc(P.LV[c.c])} · BLSE ${esc(P.LV[c.b])} · A. baumannii ${esc(P.LV[c.a])}</span></a>`).join('')||'<span class="muted">Aucun pays trouvé.</span>'; }
function epcRegimen(ct){
 const t=(ct||'').toUpperCase();
 if(/NDM|VIM|IMP/.test(t)) return 'ceftazidime-avibactam + aztréonam (ou aztréonam-avibactam), ou céfidérocol : seules options actives sur les NDM/VIM, fréquentes ici'+(/OXA|KPC/.test(t)?', et actives aussi sur OXA-48/KPC':'');
 if(/KPC/.test(t)) return 'ceftazidime-avibactam (ou méropénème-vaborbactam, imipénème-relebactam)';
 if(/OXA/.test(t)) return 'ceftazidime-avibactam';
 return 'selon l\'enzyme (PCR rapide)';
}
function paysCAT(c){
 const x=PAYSX, dom=!!c.dom, hosp = x==='hosp'||x==='rapat';
 const D=[], PR=[], T=[]; // dépistage, précautions, traitement
 const G = '<span class="tagg">règle générale</span>', S = '<span class="tags">propre à ce pays</span>';
 if(dom){
  D.push(`Territoire français : pas de dépistage au titre de l'étranger ; politique de l'établissement${c.b>=3?' (BLSE fréquentes : dépistage BMR souvent pratiqué)':''}. ${S}`);
 } else if(hosp){
  D.push(`<b>OUI, dépistage BHRe systématique</b> (écouvillon rectal : EPC + ERG). ${G}`);
  if(c.a>=3) D.push(`<b>Ajouter la recherche d'A. baumannii</b> résistant aux carbapénèmes (cutané, gorge, aspiration trachéale) — risque ${lvBadge(c.a)} ici. ${S}`);
  if(c.k>=2) D.push(`<b>Ajouter le dépistage de <i>C. auris</i></b> (aisselles + aines) — circule dans ce pays. ${S}`);
  if(c.m>=3) D.push(`Dépistage SARM (nez) conseillé — risque ${lvBadge(c.m)} ici. ${S}`);
  PR.push(`<b>Chambre seule + précautions complémentaires contact dès l'entrée</b>, jusqu'aux résultats ; prévenir l'EOH. ${G}`);
  if(x==='rapat') PR.push(`Rapatriement / transfert direct : <b>précautions spécifiques BHRe d'emblée</b>. ${G}`);
 } else {
  if(c.c>=3) { D.push(`<b>Dépistage BHRe conseillé</b> (écouvillon rectal) : risque EPC ${lvBadge(c.c)} dans ce pays, a fortiori si antibiotiques, soins ou diarrhée sur place, ou séjour long. ${S}`); PR.push(`Précautions contact jusqu'au résultat, selon l'EOH. ${G}`); }
  else D.push(`<b>Pas de dépistage BHRe systématique</b> : risque EPC ${lvBadge(c.c)} dans ce pays ; à discuter seulement si antibiotiques ou soins sur place. ${S}`);
  if(c.b>=4) D.push(`Portage digestif de BLSE probable dans les 3 mois suivant le séjour (BLSE ${lvBadge(c.b)} ici). ${S}`);
  if(!PR.length) PR.push(`Précautions standard. ${G}`);
 }
 // traitement probabiliste individualisé
 if(c.b>=3) T.push(`<b>Couvrir les BLSE</b> (carbapénème) si sepsis grave ou choc — BLSE ${lvBadge(c.b)} ici. ${S}`);
 if(c.c>=3 && (hosp || x==='resid')) T.push(`<b>Si choc septique</b> : discuter avec l'infectiologue une couverture des EPC en attendant le dépistage — enzymes dominantes ici : <b>${esc(c.ct)}</b> → ${epcRegimen(c.ct)}. ${S}`);
 if(c.a>=4 && hosp) T.push(`Pneumonie / bactériémie nosocomiale chez un patient ventilé, brûlé ou blessé : penser à <b>A. baumannii</b> résistant aux carbapénèmes → ampicilline-sulbactam forte dose + colistine ou tigécycline (SPILF/ePOPI), avis spécialisé. <a href="#g-abaum">→ fiche</a> ${S}`);
 if(c.m>=3) T.push(`<b>Ajouter un anti-SARM</b> si pneumonie nécrosante ou bactériémie à cocci Gram + : linézolide (poumon), daptomycine/vancomycine (bactériémie). <a href="#g-saureus">→ fiche</a> ${S}`);
 if(c.v>=3 && hosp) T.push(`Infection grave à entérocoque : penser à l'<b>ERG</b> → linézolide ou daptomycine 10–12 mg/kg. <a href="#g-efaecium">→ fiche</a> ${S}`);
 if(c.k>=2 && hosp) T.push(`Candidémie : <b>échinocandine</b> (C. auris souvent résistant au fluconazole). <a href="#g-cauris">→ fiche</a> ${S}`);
 if(!T.length) T.push(`Pas de modification liée à ce pays : écologie locale et facteurs de risque individuels. ${S}`);
 return {D,PR,T};
}
function viewPays(id){
 const P=window.PAYS, c=P.byId(id); if(!c) return '<p>Pays introuvable.</p>';
 const ov=P.overall(c), {D,PR,T}=paysCAT(c);
 const row=(l,n,extra)=>`<tr><td>${l}${extra?`<br><span class="muted">${extra}</span>`:''}</td><td>${lvBadge(n)}</td></tr>`;
 const ul=a=>'<ul class="fl">'+a.map(x=>`<li>${x}</li>`).join('')+'</ul>';
 const sl=(SITU.find(s=>s[0]===PAYSX)||SITU[0])[1];
 return `<section class="card"><a href="#pays" class="muted">← Règles générales et autres pays</a>
 <h2>🌍 ${esc(c.name)} ${lvBadge(ov)}</h2>
 ${c.n?`<div class="dangerbox">${esc(c.n)}</div>`:''}${c.lim?'<div class="note">Données de surveillance limitées : niveaux estimés à partir de la région et des cas importés.</div>':''}
 <details class="sec"><summary><span class="ico">📊</span>Niveaux de résistance dans ce pays</summary><div class="secbody"><table><tr><th>Bactérie</th><th>Niveau</th></tr>
 ${row('Entérobactéries productrices de carbapénémases (EPC)',c.c,esc(c.ct||''))}
 ${row('Entérobactéries BLSE / C3G-R',c.b)}
 ${row('<i>A. baumannii</i> résistant aux carbapénèmes',c.a)}
 ${row('SARM',c.m)}
 ${row('<i>E. faecium</i> résistant aux glycopeptides (ERG)',c.v)}
 ${row('<i>Candida auris</i>',c.k,['','cas sporadiques','épidémies','transmission étendue'][c.k||0])}
 </table></div></details>
 <h3>1. Votre patient</h3>
 <div class="seg wrap">${SITU.map(([k,l])=>`<button class="${PAYSX===k?'on':''}" data-paysx="${k}">${l}</button>`).join('')}</div>
 <div class="okbox cat-pays"><b>2. Conduite à tenir — ${esc(c.name)}, ${esc(sl.toLowerCase())}</b>
 <h4>Dépistage</h4>${ul(D)}
 <h4>Précautions d'hygiène</h4>${ul(PR)}
 <h4>Antibiothérapie probabiliste (sepsis grave / choc)</h4>${ul(T)}
 <p class="muted" style="margin:6px 0 0">Désescalade dès les résultats du dépistage et des prélèvements. Avis EOH / infectiologue.</p></div>
 <p><a href="#pays">📘 Toutes les règles générales (tous pays, toutes situations) →</a></p>
 ${refChips(['hcsp_bhre19','ecdc_who_amr23','ecdc_atlas','who_glass','spf_epc16','ruppe15','ecdc_cauris'])}</section>`;
}


/* ---------- HYGIÈNE & SIGNALEMENT ---------- */
let MSOQ='';
function msoRows(q){
 const n=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/<[^>]+>/g,'');
 const L=window.HYG.mso.filter(r=>!q || n(r[0]+' '+r[3]).includes(n(q)));
 return L.map(([m,u,rea,act])=>`<div class="abprow${rea?' msorea':''}"><div class="abp-p">${m} ${u?'<span class="lvb lv4">intervention urgente</span>':'<span class="lvb muted">surveillance seule</span>'}${rea?' <span class="lvb lv2">fréquent en réa</span>':''}</div>${act?`<div class="abp-a">${act}</div>`:''}</div>`).join('') || '<p class="muted">Aucune maladie trouvée.</p>';
}
function viewHygiene(){
 const H=window.HYG;
 const tbl = `<table class="tbl stack"><tr><th>Micro-organisme / situation</th><th>Précautions</th><th>Levée / durée</th><th>Remarques</th></tr>${H.table.map(r=> r[1]===''? `<tr class="grprow"><td colspan="4">${r[0]}</td></tr>` : `<tr><td data-l="Micro-organisme">${r[0]}</td><td data-l="Précautions">${r[1]}</td><td data-l="Levée">${r[2]}</td><td data-l="Remarques">${r[3]||''}</td></tr>`).join('')}</table>`;
 return `<section class="card"><h2>🧼 Hygiène & signalement</h2>
 ${secs([
  {id:'h-iso', ico:'🚪', t:'Isolements : niveaux de précautions', html:H.niveaux, open:true},
  {id:'h-tab', ico:'📋', t:'Isolement selon le micro-organisme', raw:true, html:`<div class="tblwrap">${tbl}</div>`, open:true},
  {id:'h-bhre', ico:'🌍', t:'BMR / BHRe, dépistage et séjour à l\'étranger', raw:true, html:`<p>Règles générales (HCSP 2019 : dépistage BHRe de tout patient hospitalisé ≥ 24 h à l'étranger dans l'année, précautions jusqu'aux résultats) et préconisations par pays et par situation :</p><p><a class="btn" href="#pays">🌍 BMR/BHRe par pays</a> <a class="btn" href="#e-depistage">🧪 Dépistage BMR/BHRe</a></p>`},
  {id:'fdr', ico:'⚑', t:'Facteurs de risque de BMR / BHRe (et autres germes à couvrir)', raw:true, html:`<p class="muted small">Les mêmes listes s\'affichent en touchant SARM, BLSE, P. aeruginosa, BHRe, candidose, « <span class="noabbr">FdR</span> » ou un score (Peritonitis score, Candida score), repérés par ⚑ dans les fiches.</p>${['bhre','bmr','blse','sarm','pyo','enteroR','candida','flucoR','listeria','periscore','candscore'].map(k=>fdrHTML(k,false)+((window.FDR[k]||{}).germ?`<p class="small"><a href="#g-${window.FDR[k].germ}">Fiche germe →</a></p>`:'')).join('')}`, open:true},
  {id:'h-mso', ico:'📣', t:'Maladies à signalement obligatoire (MSO, ex-MDO)', raw:true, html:`<div class="narbox">${fmtText(H.msoHow)}</div><div class="toolbar"><input type="search" id="msoq" placeholder="Filtrer (ex. méningocoque, légionellose…)" value="${esc(MSOQ)}"></div><div id="msolist">${msoRows(MSOQ)}</div>`, open:true},
  {id:'h-ias', ico:'🏥', t:'Signalement des infections associées aux soins (e-SIN), cas groupés, AES', html:H.ias}
 ])}
 <h3>Références</h3>${refList(['sf2h_ps17','sf2h_pcc09','sf2h_resp24','sf2h_resp_faq25','hcsp_bhre19','nar25','spf_mso26','ars_na_mdo','dgs_iim18','corruss_iim25','spilf_recos','sfar_pavm17','spilf_pac25','has_carba19'])}</section>`;
}
/* ---------- VACCINS ---------- */
function viewVaccins(){
 return `<section class="card"><h2>💉 Vaccins utiles en réanimation</h2>
 <p class="muted">Situations fréquentes en (neuro)réanimation. Vérifier les antécédents vaccinaux (carnet, Mon espace santé) et le calendrier en vigueur ; les vaccins inertes ne sont pas contre-indiqués par l'hospitalisation en réanimation.</p>
 ${secs(window.VAC.map(v=>({id:v.id, ico:v.ico, t:v.t, html:v.html, raw:true, open:!!v.open})))}
 <h3>Références</h3>${refList(['calvac26','hcsp_immuno14','has_vih25','sfar_abp24','corruss_iim25'])}</section>`;
}

/* ---------- CA-SFM ---------- */
let CSQ='';
function casfmBP(G,q){
 const sup=n=>n?`<sup>${esc(n)}</sup>`:'';
 const v=(x,n)=>{ if(!x) return '<span class="muted">–</span>'; if(x==='0,001') return '<span class="eu-nos" title="Pas de catégorie S : souche sauvage = sensible à forte posologie">—</span>'+sup(n); return esc(x)+sup(n); };
 const nq=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
 const Q=nq(q||''); let hit=0;
 const body=G.classes.map(C=>{
  const rows=C.rows.filter(r=>!Q||nq(r.a).includes(Q)); hit+=rows.length; if(Q&&!rows.length) return '';
  const disk=C.rows.some(r=>r.disk||r.dS);
  return `<h4>${esc(C.c)}</h4>${!Q&&C.rules.length?C.rules.map(x=>`<p class="note small">${esc(x)}</p>`).join(''):''}
  <div class="tblwrap"><table class="tbl nostack cs-bpt"><thead><tr><th rowspan="2">Molécule</th><th colspan="3">CMI (mg/L)</th>${disk?'<th rowspan="2">Disque (µg)</th><th colspan="3">Diamètre (mm)</th>':''}</tr><tr><th>S ≤</th><th>R ></th><th>ZIT</th>${disk?'<th>S ≥</th><th>R <</th><th>ZIT</th>':''}</tr></thead><tbody>
  ${rows.map(r=>`<tr><td><b>${esc(r.a)}</b>${sup(r.an)}</td><td>${v(r.S,r.Sn)}</td><td>${v(r.R,r.Rn)}</td><td>${r.Z?esc(r.Z):''}</td>${disk?`<td>${esc(r.disk||'')}</td><td>${v(r.dS,r.dSn)}</td><td>${v(r.dR,r.dRn)}</td><td>${r.dZ?esc(r.dZ):''}</td>`:''}</tr>`).join('')}</tbody></table></div>
  ${C.notes&&!Q?`<p class="small muted cs-n">${esc(C.notes)}</p>`:''}`;}).join('');
 return {hit, html:body};
}
function casfmGroups(q){
 const S=window.CASFM; let out='';
 S.bp.forEach((G,i)=>{ const r=casfmBP(G,q); if(q&&!r.hit) return;
  out+=`<details class="sec eu-g" id="cs-g${i}"${q?' open':''}><summary><span class="ico">🧫</span>${esc(G.t)} <span class="muted small">(${G.classes.reduce((a,c)=>a+c.rows.length,0)} · p. ${G.p})</span></summary><div class="secbody">${r.html}<p class="small muted">Source : CA-SFM/EUCAST 2026 V1.0, chapitre 5, à partir de la p. ${G.p}.</p></div></details>`; });
 return out||'<p class="muted">Aucune molécule trouvée.</p>';
}
function casfmAnnexes(S){
 const cc=x=>({S:'cs-s',SFP:'cs-sfp',R:'cs-rr','S/R':'cs-sr'})[x]||'';
 const a5=S.a5? `<p class="small">Exemples de résultats bruts (catégorie et CMI en mg/L) et de ce que le laboratoire doit rendre (« interprétation ») pour chaque mécanisme. Utile pour reconnaître un mécanisme sur un antibiogramme et comprendre pourquoi une molécule « S » en brut est rendue R ou masquée.</p>`+
  S.a5.b.map(B=>`<h3>${esc(B.t)}</h3><div class="tblwrap"><table class="tbl nostack cs-a5"><thead><tr><th></th>${S.a5.mol.map(m=>`<th class="eu-vh"><span>${esc(m)}</span></th>`).join('')}</tr></thead><tbody>
  ${B.ph.map(p=>`<tr class="cs-a5h"><th colspan="${S.a5.mol.length+1}">${p.f?'Phénotype le plus fréquent':'Phénotype rare'}</th></tr>
   <tr><th>Résultat brut</th>${p.c.map((x,i)=>`<td class="${cc(x)}">${esc(x)}<br><small>${esc(p.m[i])}</small></td>`).join('')}</tr>
   <tr><th>Rendu</th>${p.i.map(x=>`<td class="${cc(x)}">${x==='x'?'<span class="muted" title="Non rendu au clinicien">masqué</span>':esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')+
  `<ul class="pts small">${S.a5.n.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'';
 const a7=S.a7? `<h3>Ce que signifient les mentions du compte rendu</h3><div class="tblwrap"><table class="tbl"><tr><th>Situation</th><th>« S »</th><th>« I » (SFP)</th><th>« R »</th></tr>${S.a7.t2.map(r=>`<tr><td><b>${esc(r[0])}</b></td>${r[0]==='ZIT'?`<td colspan="3">${esc(r[1])}</td>`:r.slice(1).map(x=>`<td>${x?esc(x):'<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</table></div>
  <h3>Couples antibiotique/bactérie à formulation particulière</h3>${S.a7.t1.map(([t,rows])=>`<h4>${esc(t)}</h4><div class="tblwrap"><table class="tbl"><tr><th>Bactéries</th><th>Antibiotique</th><th>Remarque</th></tr>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td class="small">${esc(r[2])}</td></tr>`).join('')}</table></div>`).join('')}
  <ul class="pts small">${S.a7.n.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'';
 const a3=S.a3? `<ul class="pts">${S.a3.txt.map(n=>`<li>${esc(n)}</li>`).join('')}</ul><div class="tblwrap"><table class="tbl"><tr><th>Bactérie</th><th>Molécules d’intérêt à tester</th></tr>${S.a3.g.map(r=>`<tr><td><i>${esc(r.g)}</i></td><td>${esc(r.mol.join(', '))}</td></tr>`).join('')}</table></div><p class="small muted">Les nombres entre parenthèses renvoient aux remarques ci-dessus (Burkholderia, gentamicine). Source : CA-SFM 2026, annexe 3, tableau 1.</p>`:'';
 const a6=S.a6? `<table class="tbl">${S.a6.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`).join('')}</table><h3>Antibiogramme direct sur hémoculture positive (annexe 4)</h3><ul class="pts">${S.a4.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'';
 const mnt=S.mnt? `<p class="small">Mycobactéries non tuberculeuses uniquement (le CA-SFM ne traite pas M. tuberculosis). Posologie d’amikacine particulière pour les MNT : voir l’onglet Posologies (annexe 9). Un résultat « résistant » n’est communiqué qu’après confirmation (répétition, test génotypique, CNR).</p>`+
  S.mnt.map(g=>`<details class="sec eu-g"><summary><span class="ico">🧫</span><i>${esc(g.t)}</i> <span class="muted small">(p. ${g.p})</span></summary><div class="secbody">
   <p><b>Quand faire l’antibiogramme :</b> ${esc(g.ind)}</p>
   <p><b>Liste standard :</b> ${esc(g.std)}${g.comp?` · <b>Liste complémentaire</b>${g.compt&&g.compt!=='Liste complémentaire'?' '+esc(g.compt.replace(/^Liste complémentaire\s*/,'')):''} : ${esc(g.comp)}`:''}</p>
   ${g.nat?`<p class="note small">${esc(g.nat)}</p>`:''}
   <table class="tbl nostack cs-bpt"><thead><tr><th>Molécule</th><th>S ≤</th><th>R ></th><th>ZIT</th></tr></thead><tbody>${g.rows.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table>
   ${g.notes?`<p class="small muted">${esc(g.notes)}</p>`:''}
   ${g.concl&&g.concl.length?`<h4>Conclusions proposées au laboratoire</h4><table class="tbl small">${g.concl.map(c=>`<tr><td><b>${esc(c[0])}</b></td><td>${esc(c[1])}</td></tr>`).join('')}</table>`:''}
  </div></details>`).join(''):'';
 return {a5,a7,a3,a6,mnt};
}
function viewCASFM(){
 const S=window.CASFM; if(!S) return '<section class="card"><p>Données CA-SFM indisponibles.</p></section>';
 const docs=`<table class="tbl"><tr><th>Document</th><th>Version</th><th>Date</th><th>Dans l’appli</th></tr>${S.docs.map(d=>`<tr><td><a href="${esc(d[4])}" target="_blank" rel="noopener">${esc(d[0])}</a></td><td>${esc(d[1])}</td><td>${esc(d[2])}</td><td>${esc(d[3])}</td></tr>`).join('')}</table>
 <p class="small muted">Le CA-SFM est l’adaptation française de l’EUCAST et la référence des laboratoires français. Il suit l’EUCAST mais peut s’en écarter pour s’aligner sur les recommandations SPILF/HAS ou sur les données des CNR : voir l’onglet Divergences.</p>`;
 const erp=S.erp.map(T=>`<h3>${esc(T.t)}</h3><p class="small">${esc(T.gen)}</p>
  <div class="eu-mx"><table class="tbl nostack eu-erp cs-erp"><thead><tr><th class="eu-corner">Espèce</th>${T.cols.map(c=>`<th class="eu-vh"><span>${esc(c)}</span></th>`).join('')}</tr></thead><tbody>
  ${T.rows.map(r=>`<tr><th scope="row">${esc(r[1])}</th>${r[2].map((c,i)=>c?`<td class="eu-r${c[0]==='r'?' cs-low':''}" title="${esc(T.cols[i])}">${esc(c)}</td>`:'<td></td>').join('')}</tr>`).join('')}</tbody></table></div>
  ${T.notes.length?`<ul class="pts small">${T.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}`).join('');
 const legend=`<div class="note small"><b>Lecture.</b> S ≤ x : sensible à posologie standard ; R > y : résistant ; entre les deux : <b>sensible à forte posologie (SFP)</b>. <b>—</b> : pas de catégorie S (souche sauvage = SFP, forte posologie obligatoire). <b>ZIT</b> : zone d’incertitude technique (contrôler, CMI si nécessaire). <b>Note</b>, <b>NA</b>, <b>EP</b> : voir les notes du tableau (catégorisation déduite d’un autre test, non applicable, en préparation). Les exposants renvoient aux notes sous chaque tableau (chiffres : CMI ; lettres : diamètres).</div>
 <div class="toolbar"><input type="search" id="csq" placeholder="Chercher une molécule (ex. céfépime, colistine)…" value="${esc(CSQ)}"></div><div id="cslist">${casfmGroups(CSQ)}</div>`;
 const pk=S.pk.map(C=>`<h3>${esc(C.c)}</h3><table class="tbl nostack cs-pk"><tr><th>Molécule</th><th>S ≤</th><th>R ></th></tr>${C.rows.map(r=>`<tr><td><b>${esc(r.a)}</b></td><td>${esc(r.S)}${r.Sn?`<sup>${esc(r.Sn)}</sup>`:''}</td><td>${esc(r.R)}${r.Rn?`<sup>${esc(r.Rn)}</sup>`:''}</td></tr>`).join('')}</table>${C.notes?`<p class="small muted">${esc(C.notes)}</p>`:''}`).join('');
 const dos=S.dos.map(C=>`<h3>${esc(C.c)}</h3><div class="tblwrap"><table class="tbl"><tr><th>Molécule</th><th>Posologie standard</th><th>Forte posologie</th><th>Situations particulières & commentaires</th></tr>${C.rows.map(r=>`<tr><td><b>${esc(r[0])}</b></td>${r.slice(1).map(x=>`<td>${x?esc(x).replace(/ ; (Administration)/g,'<br>$1'):'<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</table></div>`).join('');
 const divt=`<div class="tblwrap"><table class="tbl cs-div"><tr><th>Domaine</th><th>Sujet</th><th>CA-SFM 2026</th><th>EUCAST v16.1</th><th>Commentaire</th></tr>${S.div.map(d=>`<tr><td>${esc(d[0])}</td><td><b>${esc(d[1])}</b></td><td>${esc(d[2])}</td><td>${esc(d[3])}</td><td class="small">${esc(d[4])}${d[5]==='s'?' <span class="muted">(document SFM des différences)</span>':''}</td></tr>`).join('')}</table></div>
 <p class="small muted">Comparaison des tables CA-SFM 2026 et EUCAST v16.1 (lignes sans mention), complétée par le document SFM « Différences principales entre le CA-SFM et l’EUCAST » (version 2025). Liste des écarts cliniquement utiles, non exhaustive. En cas de discordance, le CA-SFM fait foi en France.</p>
 <h3>Et la SPILF ?</h3><p>${esc(S.ext.spilf)}</p><h3>Et l’IDSA ?</h3><p>${esc(S.ext.idsa)}</p>`;
 const v=x=>x==null?'<span class="muted">–</span>':(x==='0,001'?'<span class="eu-nos">—</span>':esc(x));
 const afst=S.afst.map(G=>`<h3>${esc(G.t)}</h3>${G.n?`<p class="small">${esc(G.n)}</p>`:''}<table class="tbl nostack eu-bpt"><tr><th>Molécule</th><th>S ≤</th><th>R ></th><th>Précision</th></tr>${G.rows.map(r=>`<tr><td><b>${esc(r.a)}</b></td><td>${v(r.S)}</td><td>${v(r.R)}</td><td class="small">${esc([r.q,r.sp].filter(Boolean).join(' — '))}</td></tr>`).join('')}</table><p class="small muted">Source : EUCAST ${esc(G.src)}.</p>`).join('');
 const AX=casfmAnnexes(S);
 return `<section class="card"><h2>🇫🇷 CA-SFM 2026 : résistances naturelles, concentrations critiques, posologies</h2>
 <p class="muted">Communiqué CA-SFM/EUCAST 2026 V1.0 (septembre 2026), en tableaux. Outil d’aide à la lecture : le compte rendu du laboratoire fait foi.</p>
 ${secs([
  {id:'cs-docs', ico:'📚', t:'Documents pris en compte', html:docs, raw:true, open:true},
  {id:'cs-div', ico:'⚖️', t:'Divergences CA-SFM / EUCAST / SPILF / IDSA', html:divt, raw:true},
  {id:'cs-erp', ico:'🧬', t:'Résistances naturelles (chapitre 2)', html:`<p class="small muted">Chaque tableau défile dans son cadre : la ligne des antibiotiques reste affichée en haut et la colonne des espèces à gauche.</p><p class="small"><b>R</b> : résistance naturelle (antibiogramme inutile ; un résultat « sensible » doit faire vérifier l’identification ou le test). <b>r</b> : résistance naturelle de bas niveau.</p>${erp}`, raw:true},
  {id:'cs-bp', ico:'🎯', t:'Concentrations et diamètres critiques par espèce (chapitre 5)', html:legend, raw:true},
  {id:'cs-lect', ico:'🔎', t:'Lecture interprétative des Enterobacterales : BLSE, céphalosporinase, carbapénémases (annexe 5)', html:AX.a5, raw:true},
  {id:'cs-form', ico:'📝', t:'Formulation des résultats du compte rendu (annexe 7)', html:AX.a7, raw:true},
  {id:'cs-pk', ico:'📈', t:'Concentrations critiques PK/PD non liées à une espèce (chapitre 4)', html:`<p class="small">À utiliser seulement en l’absence de valeur spécifique de l’espèce (chapitre 5). CMI en mg/L.</p>${pk}`, raw:true},
  {id:'cs-dos', ico:'💊', t:'Posologies standard et fortes posologies (annexe 9, SPILF/SFPT/CA-SFM)', html:`<p class="small">Adulte de poids normal, sans insuffisance rénale ni hépatique. Posologie standard pour les souches « S », forte posologie pour les souches « SFP ». En cas de choc septique, neutropénie, endocardite, infection du SNC ou ostéo-articulaire ou sur matériel, les fortes posologies sont une base à ajuster (suivi thérapeutique pharmacologique).</p>${dos}`, raw:true},
  {id:'cs-nocc', ico:'❔', t:'Antibiogramme en l’absence de concentration critique : germes rares (annexe 3)', html:AX.a3, raw:true},
  {id:'cs-epc', ico:'🟣', t:'Criblage des carbapénémases (annexe 6) et antibiogramme direct sur hémoculture (annexe 4)', html:AX.a6, raw:true},
  {id:'cs-mnt', ico:'🦠', t:'Mycobactéries non tuberculeuses : antibiogramme et conclusions', html:AX.mnt, raw:true},
  {id:'cs-afst', ico:'🍄', t:'Antifongiques (EUCAST, non couverts par le CA-SFM)', html:afst, raw:true}
 ])}
 <h3>Références</h3>${refList(['casfm26','casfm_eucast25','eucast26','eucast_afst26','spilf_perf25','idsa_amr26'])}</section>`;
}

/* ---------- recherche globale ---------- */
function searchAll(q){
 q = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); if(q.length<2) return '';
 const m = s => (s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q);
 const r=[];
 const KW=[['paludisme grave acces palustre artesunate plasmodium falciparum','#p-palu','🌍 Paludisme grave'],
  ['tuberculose meningite tuberculeuse miliaire rhze quadritherapie','#p-tb_grave','🌍 Tuberculose grave (méningite, miliaire)'],
  ['leptospirose maladie de weil rongeurs','#p-lepto','🌍 Leptospirose grave'],
  ['reactivation hsv cmv herpes reanimation aciclovir ganciclovir vzv zona dissemine varicelle','#p-herpes_rea','🦠 Réactivations HSV/CMV, VZV disséminé'],
  ['ecmo assistance circulatoire canule infection de canule oxygenation extracorporelle','#p-ecmo','🩸 Infections sous ECMO'],
  ['prothese vasculaire endoprothese aortique pontage infection magic fistule aorto-digestive','#p-prothvasc','🩸 Infection de prothèse vasculaire'],
  ['arthrite septique articulation native genou hanche ponction articulaire','#p-arthrite','🦴 Arthrite septique'],
  ['pleuresie purulente empyeme pleural drain pleural fibrinolyse intrapleurale alteplase dornase','#p-empyeme','🫁 Pleurésie purulente / empyème'],
  ['angiocholite cholecystite alithiasique voies biliaires cpre drainage biliaire','#p-biliaire','🫃 Infections biliaires'],
  ['pancreatite necrosante infectee necrose pancreatique step-up necrosectomie','#p-pancreatite','🫃 Pancréatite nécrosante infectée'],
  ['infection liquide ascite isla peritonite bacterienne spontanee cirrhose albumine','#p-isla','🫃 Infection du liquide d\'ascite'],
  ['spondylodiscite infection disco vertebrale discite epidurite abces epidural rachis infection site operatoire arthrodese osteosynthese','#p-idv','🦴 Infections disco-vertébrales et rachidiennes'],
  ['osteite du volet volet cranien cranioplastie craniectomie infection site operatoire craniotomie','#p-volet','🧠 Ostéite du volet et infection de cranioplastie'],
  ['thrombophlebite cerebrale septique thrombose sinus caverneux sinus lateral otogene mastoidite','#p-tvc_sept','🧠 Thrombophlébites cérébrales septiques'],
  ['tetanos tetanospasmine trismus immunoglobulines antitetaniques','#p-tetanos','☠️ Tétanos'],
  ['botulisme toxine botulique antitoxine e-saturne','#p-botulisme','☠️ Botulisme'],
  ['mediastinite sternite sternotomie chirurgie cardiaque cervicomediastinite descendante boerhaave perforation oesophage fistule anastomotique','#p-mediastinite','🫀 Médiastinites (post-sternotomie, descendante, œsophagienne)'],
  ['abces orl abces peri amygdalien phlegmon peri-amygdalien retropharynge parapharynge cellulite cervicale ludwig trismus torticolis','#p-cervical','👃 Infections cervicales profondes (abcès ORL)'],
  ['isolement precautions contact gouttelettes air respiratoire ffp2 masque hygiene eoh','#hygiene','🧼 Hygiène : isolements et précautions'],
  ['mdo mso declaration signalement obligatoire ars point focal cerfa','#hygiene','📣 Maladies à signalement obligatoire (MSO/MDO) — ARS Nouvelle-Aquitaine'],
  ['esin e-sin ias cas groupes aes accident exposition','#hygiene','🏥 Signalement des IAS (e-SIN), AES'],
  ['cloxacilline céfazoline cefazoline cloceba snap néphrotoxicité sams','#pharmaco-tox:cfzclox','⚖️ Cloxacilline vs céfazoline (CloCeBa, SNAP)'],
  ['antibioprophylaxie radiologie interventionnelle gastrostomie néphrostomie jj stent cimentoplastie vissage rachis craniotomie','#antibioprophylaxie','🏥 Antibioprophylaxie — protocoles NAR neurochirurgie et radiologie interventionnelle'],
  ['groupes entérobactéries groupe heck yes heck-yes ampc spice citrobacter koseri','#germes:ebgrp','🧬 Entérobactéries : groupes 0 → 6 et HECK-Yes'],
  ['intrathécal intrathecal intraventriculaire ivt ith dve ommaya colistine intraventriculaire','#pharmaco-ivt','💉 Antibiothérapie intrathécale / intraventriculaire (Pharmaco)'],
  ['biofilm anti-biofilm antibiofilm matériel dve dérivation verrou lock rifampicine prothèse','#pharmaco-bio','🧫 Antibiothérapie anti-biofilm (Pharmaco)'],
  ['antitoxinique antitoxine toxine pvl choc toxique clindamycine','#pharmaco-atx','🧪 Antibiothérapie antitoxinique (Pharmaco)'],
  ['encephalopathie neurotoxicite toxicite convulsion myoclonie cefepime surveillance','#pharmaco-tox','⚠️ Toxicités & surveillance des anti-infectieux (Pharmaco)'],
  ['pkpd pharmacocinetique stp dosage cible cmi','#pharmaco','📈 PK/PD & STP (Pharmaco)'],
  ['allergie allergique penicilline céphalosporine cephalosporine chaine laterale r1 delabellisation test provocation','#pharmaco-all','🚫 Allergies aux antibiotiques (Pharmaco)'],
  ['sous-cutanée sous cutanee sc voie hypodermoclyse','#pharmaco:souscut','💉 Voie sous-cutanée (Pharmaco)'],
  ['biodisponibilite relais oral per os','#pharmaco:bioav','💊 Biodisponibilité orale (Pharmaco)'],
  ['fluoroquinolone tendinopathie aorte qt effets indesirables','#pharmaco-tox:fq','⚠️ Fluoroquinolones : effets indésirables graves (Pharmaco)'],
  ['diffusion tissulaire lcr lcs poumon elf os prostate penetration','#pharmaco:diffusion','🧭 Diffusion tissulaire des anti-infectieux (Pharmaco)'],
  ['vaccin vaccination splenectomie asplenie breche implant cochleaire tetanos rage zona shingrix prevenar pneumocoque meningocoque eculizumab ravulizumab anti-complement','#vaccins','💉 Vaccins utiles en réanimation']];
 const nq=q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 KW.forEach(([k,h,l])=>{ if(nq.length>=3 && k.split(' ').some(w=>w.startsWith(nq)||nq.startsWith(w)&&w.length>=4)) r.push(`<a href="${h}">${l}</a>`); });
 if(window.PAYS) window.PAYS.find(q).slice(0,4).forEach(c=>r.push(`<a href="#c-${c.id}">🌍 <b>${esc(c.name)}</b> — risque BMR/BHRe : ${esc(window.PAYS.LV[window.PAYS.overall(c)])}${c.c>=3?' (EPC '+esc(c.ct)+')':''}</a>`));
 window.DRUGS.forEach(d=>{ if(m(d.name)||m(d.cls)||(d.alias||[]).some(m)) r.push(`<a href="#m-${d.id}">💊 ${esc(d.name)}</a>`); });
 window.GERMS.forEach(g=>{ if(m(g.name)||(g.alias||[]).some(m)) r.push(`<a href="#g-${g.id}">🦠 ${esc(g.name)}</a>`); });
 window.PATHO.forEach(p=>{ if(m(p.name)||m(p.cat)) r.push(`<a href="#p-${p.id}">🩺 ${esc(p.name)}</a>`); });
 window.EXAMS.forEach(e=>{ if(m(e.name)) r.push(`<a href="#e-${e.id}">🔬 ${esc(e.name)}</a>`); });
 (window.ABP?window.ABP.specs:[]).forEach(s=>s.rows.forEach(x=>{ if(m(x.p.replace(/<[^>]+>/g,''))) r.push(`<a href="#antibioprophylaxie">🛡 ABP — ${esc(x.p.replace(/<[^>]+>/g,''))}</a>`); }));
 const GLMAP={CRAB:'g-abaum',ABRI:'g-abaum',ABRC:'g-abaum',SARM:'g-saureus',MRSA:'g-saureus',SAMS:'g-saureus',ERV:'g-efaecium',ERG:'g-efaecium',VRE:'g-efaecium',EPC:'g-kpneu',CPE:'g-kpneu',KPC:'g-kpneu',NDM:'g-kpneu',MBL:'g-kpneu','OXA-48':'g-kpneu',BHRe:'pays',BMR:'pays',DTR:'g-paeru','DTR-PA':'g-paeru',CRE:'g-kpneu',PARC:'g-paeru',ICD:'g-cdiff',PCP:'g-pcp',PVL:'g-saureus'};
 Object.keys(GL).forEach(k=>{ if(m(k)||m(GL[k])){ const t=GLMAP[k]; r.push(t? `<a href="#${t}">🦠 <b>${esc(k)}</b> — ${esc(GL[k])} → fiche</a>` : `<a href="#references">🔤 <b>${esc(k)}</b> — ${esc(GL[k])}</a>`); } });
 return r.slice(0,16).join('') || '<span class="muted">Aucun résultat</span>';
}

/* ---------- routage ---------- */
const TABS = [['antibiogramme','Antibiogramme'],['molecules','Anti-infectieux'],['pharmaco','Pharmaco'],['germes','Germes'],['pathologies','Pathologies'],['examens','Examens'],['bio','Résultats bio 📷'],['antibioprophylaxie','Antibioprophylaxie'],['hygiene','Hygiène & signalement'],['vaccins','Vaccins'],['casfm','CA-SFM'],['patient','Patient'],['references','Références']];
function route(){ return (location.hash||'#antibiogramme').slice(1); }
function render(){
 let r = route(); const main=$('#main'); let anchor=''; if(r.includes(':')){ [r,anchor]=r.split(':'); }
 if(r==='pkpd') r='pharmaco'; if(r==='p-antitox') r='pharmaco-atx';
 let html='', tab=r;
 if(r.startsWith('m-')){ html=viewMolecule(r.slice(2)); tab='molecules'; }
 else if(r.startsWith('g-')){ html=viewGerm(r.slice(2)); tab='germes'; }
 else if(r.startsWith('p-')){ html=viewPatho(r.slice(2)); tab='pathologies'; }
 else if(r.startsWith('e-')){ html=viewExam(r.slice(2)); tab='examens'; }
 else if(r.startsWith('c-')){ html=viewPays(r.slice(2)); tab='hygiene'; }
 else if(r==='pays'){ html=viewPaysList(); tab='hygiene'; }
 else if(r==='hygiene'){ html=viewHygiene(); }
 else if(r==='vaccins'){ html=viewVaccins(); }
 else if(r==='pharmaco'){ html=viewPKPD(); }
 else if(r==='pharmaco-tox'){ html=viewTox(); tab='pharmaco'; }
 else if(r==='pharmaco-atx'){ html=viewATX(); tab='pharmaco'; }
 else if(r==='pharmaco-bio'){ html=viewBIOF(); tab='pharmaco'; }
 else if(r==='pharmaco-ivt'){ html=viewIVT(); tab='pharmaco'; }
 else if(r==='pharmaco-all'){ html=viewALL(); tab='pharmaco'; }
 else html = ({antibiogramme:viewABG, molecules:viewMolecules, pkpd:viewPKPD, germes:viewGerms, pathologies:viewPathos, examens:viewExams, antibioprophylaxie:viewABP, bio:viewBIO, patient:viewPatient, references:viewRefs, casfm:viewCASFM}[r]||viewABG)();
 $$('#tabs a').forEach(a=>a.classList.toggle('on', a.getAttribute('href')==='#'+tab));
 main.innerHTML = html; { const gp=$('#gpop'); if(gp) gp.hidden=true; }
 main.querySelectorAll('table').forEach(t=>{
   if(!t.parentElement.classList.contains('tblwrap') && !t.parentElement.classList.contains('eu-mx')){ const w=document.createElement('div'); w.className='tblwrap'; t.parentNode.insertBefore(w,t); w.appendChild(t); }
   const rows=[...t.rows]; if(!rows.length) return; const head=[...rows[0].cells];
   if(head.length>=3 && head.every(c=>c.tagName==='TH') && !t.classList.contains('nostack')){ t.classList.add('stack'); rows.slice(1).forEach(r=>[...r.cells].forEach((c,i)=>{ if(i>0 && head[i]) c.setAttribute('data-label', head[i].textContent.trim()); })); }
 });
 linkRecos(main); annotate(main);
 bindPatient(main); bindABG(main); bindABP(main); bindBIO(main);
 $$('[data-molt]',main).forEach(b=>b.onclick=()=>{ molFilter.type=b.dataset.molt; render(); });
 $$('[data-paysx]',main).forEach(b=>b.onclick=()=>{ PAYSX=b.dataset.paysx; render(); });
 { const cq=$('#csq'); if(cq) cq.oninput=()=>{ CSQ=cq.value; const l=$('#cslist'); if(l) l.innerHTML=casfmGroups(CSQ); }; }
 { const mq=$('#msoq'); if(mq) mq.oninput=()=>{ MSOQ=mq.value; const l=$('#msolist'); if(l) l.innerHTML=msoRows(MSOQ); }; }
 { const pq=$('#paysq'); if(pq) pq.oninput=()=>{ window.__paysQ=pq.value; const t=$('#paystiles'); if(t) t.innerHTML=paysTiles(pq.value? window.PAYS.find(pq.value) : window.PAYS.list); }; }
 const mq=$('#molq',main); if(mq){ mq.oninput=()=>{ molFilter.q=mq.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); const pos=mq.selectionStart; render(); const n=$('#molq'); n.focus(); n.setSelectionRange(pos,pos); }; }
 const gq=$('#germq',main); if(gq){ gq.oninput=()=>{ germQ=gq.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); const pos=gq.selectionStart; render(); const n=$('#germq'); n.focus(); n.setSelectionRange(pos,pos); }; }
 $$('[data-newiso]',main).forEach(b=>b.onclick=()=>{ AB.isolates.push({germ:b.dataset.newiso, ast:{}, ph:{}}); saveAB(); location.hash='#antibiogramme'; });
 $$('[data-site]',main).forEach(b=>b.onclick=()=>{ const s=b.dataset.site; if(!AB.sites.includes(s)) AB.sites.push(s); saveAB(); location.hash='#antibiogramme'; });
 renderPatientChip();
 if(anchor){ const el=document.getElementById(anchor); if(el){ if(el.tagName==='DETAILS') el.open=true; let pd=el.parentElement&&el.parentElement.closest('details'); while(pd){ pd.open=true; pd=pd.parentElement&&pd.parentElement.closest('details'); } setTimeout(()=>el.scrollIntoView({block:'start'}),30); } }
}
function init(){
 $('#tabs').innerHTML = TABS.map(([k,l])=>`<a href="#${k}">${l}</a>`).join('');
 const q=$('#q'), res=$('#qres');
 q.oninput=()=>{ res.innerHTML=searchAll(q.value); res.hidden=!q.value; };
 res.onclick=()=>{ res.hidden=true; q.value=''; };
 q.onkeydown=e=>{ if(e.key==='Enter'){ const a=res.querySelector('a'); if(a){ e.preventDefault(); location.hash=a.getAttribute('href'); res.hidden=true; q.value=''; q.blur(); } } };
 document.addEventListener('click',e=>{ if(!e.target.closest('.search')) res.hidden=true; });
 $('#patchip').onclick=()=>location.hash='#patient';
 document.addEventListener('click', gpop);
 window.addEventListener('hashchange', ()=>{ render(); window.scrollTo(0,0); });
 render();
 setupPhotoInputs();
 checkUpdate();
 try{ if(window.claude && window.claude.use){ window.claude.use('sample').then(s=>{ SAMPLE=s; if(s && s.limits) s.limits().then(l=>{sampleImages=!!(l&&l.images);}).catch(()=>{}); if(route()==='antibiogramme') keepScroll(render); }).catch(()=>{}); } }catch(e){}
}
document.addEventListener('DOMContentLoaded', init);
})();
