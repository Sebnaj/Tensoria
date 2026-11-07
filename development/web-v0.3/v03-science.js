/* Checkpoint 04. Bridge to the current scientific tools and safe diagnostic templates.
 * No symbolic operations are executed from this overlay. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document)api.mount(root.document,root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const templates=Object.freeze([
  {key:'geometry',command:'checkgeometry();',en:'Geometry consistency',es:'Consistencia geométrica'},
  {key:'compatibility',command:'checkmetriccompatibility();',en:'Metric compatibility',es:'Compatibilidad métrica'},
  {key:'ricci',command:'checkriccisymmetry();',en:'Ricci symmetry',es:'Simetría de Ricci'},
  {key:'bianchi',command:'checkcontractedbianchi();',en:'Contracted Bianchi identity',es:'Identidad de Bianchi contraída'},
  {key:'riccisq',command:'riccisquared();',en:'Ricci squared',es:'Ricci al cuadrado'},
  {key:'weylsq',command:'weylsquared();',en:'Weyl squared (3D/4D)',es:'Weyl al cuadrado (3D/4D)'},
  {key:'geodesics',command:'geodesics();',en:'Geodesic equations',es:'Ecuaciones geodésicas'}
 ]);
 function snapshot(coords,variables,dependencies){
  return {coordinates:Array.from(coords||[]).map(x=>String(x.textContent||'').trim()).filter(Boolean).slice(0,4),
   variables:Array.from(variables||[]).length,dependencies:Array.from(dependencies||[]).length};
 }
 function mount(doc,root){
  const actions=doc.querySelector('.v03-actions'),cells=doc.getElementById('cells');
  if(!actions||!cells||doc.getElementById('v03-science-workbench'))return;
  const mk=(tag,cls,txt)=>{const x=doc.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x;};
  const button=mk('button','v03-science-button'),dialog=mk('dialog','v03-palette v03-science-dialog');
  button.type='button';dialog.id='v03-science-workbench';
  const top=mk('div','v03-cell-top'),heading=mk('h2'),close=mk('button','','×');
  close.type='button';close.setAttribute('aria-label','Close');top.append(heading,close);
  const status=mk('div','v03-science-status'),links=mk('div','v03-science-links'),list=mk('div','v03-science-templates'),foot=mk('p','v03-palette-foot');
  dialog.append(top,status,links,list,foot);actions.append(button);doc.body.append(dialog);
  const es=()=>{let x=doc.getElementById('uiLanguage')?.value||'auto';if(x==='auto')x=(root.navigator?.language||'en').slice(0,2);return x==='es';};
  const words=()=>es()?{
   button:'Geometría',title:'Banco de herramientas geométricas',frame:'Coordenadas',unknown:'Sin métrica activa',
   defs:'definiciones',deps:'dependencias',tools:'Inspector y Algebra Trail',metrics:'Biblioteca de métricas',help:'Referencia de comandos',
   insert:'Insertar celda (sin ejecutar)',note:'Estas instrucciones requieren una métrica cargada. Insertar no ejecuta el cálculo.',
   disabled:'No se puede añadir una celda durante el cálculo.'
  }:{
   button:'Geometry',title:'Geometry workbench',frame:'Coordinates',unknown:'No active metric',
   defs:'definitions',deps:'dependencies',tools:'Inspector and Algebra Trail',metrics:'Metric library',help:'Command reference',
   insert:'Insert cell (do not run)',note:'These commands require an active metric. Insertion never executes them.',
   disabled:'Cannot insert a cell while calculating.'
  };
  const invoke=id=>{const target=doc.getElementById(id);if(!target||target.disabled||target.hidden)return false;dialog.close();target.click();return true;};
  function insertCommand(command){
   const add=doc.getElementById('add');
   if(!add||add.disabled||doc.getElementById('stop')?.hidden===false)return false;
   const previous=cells.children.length;
   add.click();
   if(cells.children.length!==previous+1)return false;
   // The v0.2 add action appends a blank cell. Use its real input handler to update the worksheet model.
   const field=cells.lastElementChild?.querySelector('textarea');
   if(!field)return false;
   field.value=command;
   field.dispatchEvent(new root.Event('input',{bubbles:true}));
   field.scrollIntoView({block:'center',behavior:'smooth'});
   field.focus({preventScroll:true});
   return true;
  }
  function draw(){
   const txt=words();heading.textContent=txt.title;status.replaceChildren();links.replaceChildren();list.replaceChildren();
   const s=snapshot(doc.querySelectorAll('#coordinates .coord'),doc.querySelectorAll('#variables .variable'),doc.querySelectorAll('#dependencies .variable'));
   status.append(mk('strong','',txt.frame+': '),mk('span','',s.coordinates.join(', ')||txt.unknown),
    mk('p','',s.variables+' '+txt.defs+' · '+s.dependencies+' '+txt.deps));
   for(const [label,id] of [[txt.tools,'toolsNav'],[txt.metrics,'metricsNav'],[txt.help,'helpNav']]){
    const b=mk('button','',label);b.type='button';b.onclick=()=>invoke(id);links.append(b);
   }
   for(const t of templates){
    const row=mk('div','v03-science-template'),text=mk('div');
    text.append(mk('strong','',es()?t.es:t.en),mk('code','',t.command));
    const action=mk('button','',txt.insert);action.type='button';action.disabled=!!doc.getElementById('add')?.disabled;
    action.onclick=()=>{if(insertCommand(t.command))dialog.close();else foot.textContent=txt.disabled;};
    row.append(text,action);list.append(row);
   }
   foot.textContent=txt.note;
  }
  button.onclick=()=>{draw();dialog.showModal();};
  close.onclick=()=>dialog.close();
  doc.getElementById('uiLanguage')?.addEventListener('change',()=>{button.textContent='∇ '+words().button;if(dialog.open)draw();});
  button.textContent='∇ '+words().button;
 }
 return {templates,snapshot,mount};
});
