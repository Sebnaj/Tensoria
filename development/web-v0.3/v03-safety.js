/* Checkpoint 05: read-only storage diagnostics with explicit existing backup/recovery actions.
 * No storage writes or silent recovery; browser save semantics remain baseline v0.2. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document)api.mount(root.document,root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function assess(input){
  const data=input||{};
  const count=Math.max(0,Number(data.cells)||0);
  const stale=Math.max(0,Number(data.stale)||0),errors=Math.max(0,Number(data.errors)||0);
  const pending=Math.max(0,Number(data.pending)||0);
  const warnings=[];
  if(data.busy)warnings.push('busy');
  if(stale)warnings.push('stale');
  if(errors)warnings.push('errors');
  if(pending)warnings.push('pending');
  if(data.storageAvailable===false)warnings.push('storage');
  if(!data.draftPresent)warnings.push('draft');
  return {cells:count,stale,errors,pending,localDraft:!!data.draftPresent,saveLabel:String(data.saveLabel||''),warnings};
 }
 function mount(doc,root){
  const toolbar=doc.querySelector('.v03-actions'),cells=doc.getElementById('cells');
  if(!toolbar||!cells||doc.getElementById('v03-recovery-center'))return;
  const el=(tag,cls,value)=>{const x=doc.createElement(tag);if(cls)x.className=cls;if(value!==undefined)x.textContent=value;return x;};
  const button=el('button','v03-safety-button'),dialog=el('dialog','v03-palette v03-safety');
  button.type='button';dialog.id='v03-recovery-center';
  const top=el('div','v03-cell-top'),heading=el('h2'),close=el('button','','×');close.type='button';close.setAttribute('aria-label','Close');top.append(heading,close);
  const report=el('div','v03-safety-report'),buttons=el('div','v03-safety-actions'),note=el('p','v03-palette-foot');
  dialog.append(top,report,buttons,note);toolbar.append(button);doc.body.append(dialog);
  const spanish=()=>{let v=doc.getElementById('uiLanguage')?.value||'auto';if(v==='auto')v=(root.navigator?.language||'en').slice(0,2);return v==='es';};
  const words=()=>spanish()?{
   button:'Respaldos',title:'Centro de respaldo y recuperación',cells:'Celdas',stale:'Resultados desactualizados',
   errors:'Celdas con error',pending:'Sin evaluar',local:'Borrador local',yes:'Detectado',no:'No detectado',
   save:'Guardar sesión',json:'Exportar JSON',tw:'Exportar .tw',duplicate:'Duplicar hoja',restore:'Recuperar versión anterior',
   confirm:'Se abrirá una copia del último respaldo local, si existe. ¿Quieres continuar?',
   note:'El guardado local no sustituye un respaldo descargable. Exporta JSON o .tw antes de cambios importantes.',
   busy:'No es posible operar mientras el motor está ocupado.',localWarning:'El borrador local puede faltar aunque la sesión esté guardada en IndexedDB.',
   exportWarning:'Exportar JSON no vuelve a ejecutar cálculos; verifica resultados desactualizados antes de reutilizarlos.',
   saveStatus:'Estado comunicado por la aplicación'
  }:{
   button:'Backups',title:'Backup and recovery center',cells:'Cells',stale:'Outdated outputs',
   errors:'Cells with errors',pending:'Not evaluated',local:'Local draft',yes:'Detected',no:'Not detected',
   save:'Save session',json:'Export JSON',tw:'Export .tw',duplicate:'Duplicate worksheet',restore:'Recover previous save',
   confirm:'This opens a copy of the previous local save, if one exists. Continue?',
   note:'Local storage is not a downloadable backup. Export JSON or .tw before major changes.',
   busy:'Engine busy; actions are currently unavailable.',localWarning:'A missing source draft does not imply a missing IndexedDB session.',
   exportWarning:'JSON export does not rerun calculations. Verify stale results before reusing them.',
   saveStatus:'Application-reported state'
  };
  function inspect(){
   const blocks=[...cells.children].filter(c=>c.matches('.cell'));
   let draft=false,storageAvailable=true;
   try{
    const raw=root.localStorage?.getItem('tensor-active-worksheet');
    if(raw)draft=!!root.localStorage.getItem('tensor-draft-'+raw);
    else draft=!!root.localStorage?.getItem('tensor-worksheet-v1');
   }catch{storageAvailable=false;}
   return assess({
    cells:blocks.length,stale:blocks.filter(c=>c.querySelector('.output.stale')).length,
    errors:blocks.filter(c=>c.querySelector('.output.error')).length,
    pending:blocks.filter(c=>c.querySelector('.output.empty')).length,
    draftPresent:draft,storageAvailable,busy:doc.getElementById('stop')?.hidden===false,
    saveLabel:doc.getElementById('saved')?.textContent
   });
  }
  function draw(){
   const t=words(),audit=inspect();heading.textContent=t.title;report.replaceChildren();buttons.replaceChildren();
   for(const [name,value] of [[t.cells,audit.cells],[t.stale,audit.stale],[t.errors,audit.errors],
    [t.pending,audit.pending],[t.local,audit.localDraft?t.yes:t.no],[t.saveStatus,audit.saveLabel]]){
    const row=el('div','v03-safety-row');row.append(el('strong','',name),el('span','',String(value)));report.append(row);
   }
   if(!audit.localDraft)report.append(el('p','v03-safety-warning',t.localWarning));
   const commands=[[t.save,'saveWorksheet'],[t.json,'export'],[t.tw,'exportTW'],
    [t.duplicate,'duplicateWorksheet'],[t.restore,'recover']];
   for(const [name,id] of commands){
    const native=doc.getElementById(id),action=el('button','',name);action.type='button';
    action.disabled=!native||!!native.disabled||audit.warnings.includes('busy');
    action.onclick=()=>{
     if(id==='recover'&&!root.confirm(t.confirm))return;
     if(!native||native.disabled)return;
     dialog.close();native.click();
    };
    buttons.append(action);
   }
   note.textContent=audit.warnings.includes('busy')?t.busy:t.note+' '+t.exportWarning;
  }
  button.onclick=()=>{draw();dialog.showModal();};
  close.onclick=()=>dialog.close();
  doc.getElementById('uiLanguage')?.addEventListener('change',()=>{button.textContent='▣ '+words().button;if(dialog.open)draw();});
  button.textContent='▣ '+words().button;
 }
 return {assess,mount};
});