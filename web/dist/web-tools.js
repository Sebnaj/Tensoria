/* Browser-specific scientific tool panels, searchable Help 2.0 and provisional localization.
 * Mathematical commands and state live in the unchanged native v0.50 engine modules. */
(function(){
'use strict';
const byId=id=>document.getElementById(id);
const lang=byId('uiLanguage'),level=byId('symbolicLevel');
lang.value=localStorage.getItem('tensoria-ui-language')||'auto';
level.value=localStorage.getItem('tensoria-simplification')||'basic';
const labels={
 en:{run:'▶   Run all',affected:'Run affected',newWorksheet:'New',saveWorksheet:'Save worksheet',import:'Import',export:'Export ↓',helpNav:'⌘   Command reference',metricsNav:'g   Metric Studio',toolsNav:'∑   Scientific tools',settingsNav:'⚙   Settings'},
 es:{run:'▶   Ejecutar todo',affected:'Ejecutar dependientes',newWorksheet:'Nuevo',saveWorksheet:'Guardar worksheet',import:'Importar',export:'Exportar ↓',helpNav:'⌘   Referencia de comandos',metricsNav:'g   Metric Studio',toolsNav:'∑   Herramientas científicas',settingsNav:'⚙   Preferencias'},
 fr:{run:'▶   Tout exécuter',affected:'Exécuter les dépendances',newWorksheet:'Nouveau',saveWorksheet:'Enregistrer la feuille',import:'Importer',export:'Exporter ↓',helpNav:'⌘   Référence des commandes',metricsNav:'g   Studio des métriques',toolsNav:'∑   Outils scientifiques',settingsNav:'⚙   Paramètres'},
 hi:{run:'▶   सब चलाएँ',affected:'निर्भर गणनाएँ चलाएँ',newWorksheet:'नया',saveWorksheet:'वर्कशीट सहेजें',import:'आयात करें',export:'निर्यात करें ↓',helpNav:'⌘   कमांड संदर्भ',metricsNav:'g   मेट्रिक स्टूडियो',toolsNav:'∑   वैज्ञानिक उपकरण',settingsNav:'⚙   सेटिंग्स'}
};
function translate(){const chosen=lang.value,language=chosen==='auto'?(navigator.language||'en').slice(0,2):chosen,words=labels[language]||labels.en;document.documentElement.lang=language;for(const [id,text] of Object.entries(words))if(byId(id))byId(id).textContent=text;}
lang.onchange=()=>{localStorage.setItem('tensoria-ui-language',lang.value);translate()};level.onchange=()=>localStorage.setItem('tensoria-simplification',level.value);translate();
byId('settingsNav').onclick=()=>byId('webSettings').showModal();byId('closeSettings').onclick=()=>byId('webSettings').close();
byId('toolsNav').onclick=()=>{byId('scientificDialog').showModal();buildTrail();doInspection()};byId('closeScientific').onclick=()=>byId('scientificDialog').close();
const htmlEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function request(type,fields,callback){if(!ready||busy){callback({type:'unavailable',message:'Engine is not ready or is busy.'});return;}const w=worker;const reply=e=>{if(!['inspection','verification','verification-error'].includes(e.data.type))return;w.removeEventListener('message',reply);callback(e.data)};w.addEventListener('message',reply);w.postMessage({type,...fields})}
function doInspection(){request('inspect',{},d=>{if(!d.inspection){byId('scienceInspector').textContent=d.message||'Inspector unavailable.';return}const i=d.inspection,sections=[];sections.push(`<strong>Frame</strong>: ${htmlEscape(i.dimension||'not defined')} dimensional; ${htmlEscape((i.coordinates||[]).join(', '))}`);sections.push(`<strong>Symbol definitions</strong>: ${i.symbols.length}; <strong>tensors</strong>: ${i.tensors.length}; <strong>completed cells</strong>: ${i.performance.evaluatedCells}`);for(const t of i.tensors)sections.push(`<div><code>${htmlEscape(t.name)}</code> · rank ${t.rank} · ${t.lazy?'lazy':'eager'} (${t.cached} cached)</div>`);byId('scienceInspector').innerHTML=sections.join('<div class="science-line">')+'</div>';})}
byId('inspectNow').onclick=doInspection;
function buildTrail(){const target=byId('webTrail');target.replaceChildren();let number=0;doc.cells.forEach((c,i)=>{const v=outputs.get(c.id);if(!v||!v.results?.length)return;for(const r of v.results){number++;const wrap=document.createElement('div');wrap.className='trail-row';const title=document.createElement('div');title.textContent=`Cell ${i+1} · ${c.label} · ${r.ms.toFixed(1)} ms`;const source=document.createElement('code');source.textContent=c.source;const result=document.createElement('pre');result.textContent=r.value;const actions=document.createElement('div');const buttons=[['Copy result',()=>navigator.clipboard.writeText(r.value)],['Send result to cell',()=>{byId('scientificDialog').close();insertCell(i+1,r.value)}],['Send input to cell',()=>{byId('scientificDialog').close();insertCell(i+1,c.source)}]];buttons.forEach(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;actions.append(b)});wrap.append(title,source,result,actions);target.append(wrap)}});if(!number)target.textContent='No completed results in this worksheet.';}
byId('trailNow').onclick=buildTrail;
byId('verifyNow').onclick=()=>{const left=byId('verifyLeft').value,right=byId('verifyRight').value;byId('verifyResult').textContent='Checking…';request('verify',{left,right},d=>{byId('verifyResult').textContent=d.verification?(d.verification.verified?'Verified':'Not verified')+` · ${d.verification.tested} components tested`+(d.verification.failures?.length?' · Residual: '+JSON.stringify(d.verification.failures):''):d.message||'Verification unavailable.'})};
// Help navigation categories with a persistent search field. Do not assume a command not present in engine.
const commandRows=[...byId('commands').querySelectorAll('.command')];
const categories=[
 ['Getting started',/metric\(|loadmetric|restart|dim:=|coord:=/i],
 ['Algebra & assumptions',/factor|expand|simplify|collect|assume|normal|cancel|part\(|subs|solve|isolate|algebralimits|simplification/i],
 ['Functions & differentiation',/diff\(|difalias|D\(/],
 ['Tensors & indices',/T\{|u\{|g\{|Riemann\{|Weyl\{|Ricci\{|Einstein\{|tensor|components\(/i],
 ['Curvature & geometry',/kretschmann|riccisquared|weylsquared|checkgeometry|checkcontractedbianchi|christoffel|ricci\(|einstein\(|scalar\(/i],
 ['Geodesics & symmetries',/geodesics|liederivative|killing|paralleltransport|geodesicdeviation|covariantlaplacian|dalembertian|laplacian|divergence/i],
 ['Cells & history',/output|%|f :=/i]
];
const sections=byId('helpSections'),search=byId('helpSearch');
let category='All';
function updateHelp(){const q=search.value.trim().toLowerCase();let shown=0;for(const row of commandRows){const content=row.textContent.toLowerCase();const inCategory=category==='All'||categories.find(x=>x[0]===category)?.[1].test(row.querySelector('code')?.textContent||'');const visible=inCategory&&content.includes(q);row.hidden=!visible;if(visible)shown++;}byId('commands').dataset.count=shown;}
for(const title of ['All',...categories.map(x=>x[0])]){const b=document.createElement('button');b.textContent=title;b.className=title==='All'?'active':'';b.onclick=()=>{category=title;sections.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));updateHelp();byId('commands').scrollIntoView({block:'start',behavior:'smooth'})};sections.append(b)}
search.oninput=updateHelp;updateHelp();
})();
