/* Tensoria Web 0.50b — read-only session panels (no mathematical-engine changes). */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const inspector=document.querySelector('aside.inspector');if(!inspector)return;
const tabs=document.createElement('nav');tabs.className='inspector-tabs-050b';tabs.setAttribute('aria-label','Session panels');
const panel={};let active='objects',cachedInspection=null,cachedDocument=null,runBegan=null,lastWallMs=null;
for(const [key,label] of [['objects','Objects'],['history','History'],['performance','Performance']]){
 const button=document.createElement('button');button.textContent=label;button.type='button';button.dataset.panel=key;button.setAttribute('aria-pressed',String(key===active));
 button.onclick=()=>{active=key;update();if(key!=='history')requestInspection();};tabs.append(button);
 const slot=document.createElement('div');slot.className='inspector-section-050b';slot.dataset.panel=key;slot.hidden=key!==active;panel[key]=slot;
}
const existing=document.createElement('div');existing.className='inspector-objects-050b';
while(inspector.firstChild)existing.append(inspector.firstChild);
panel.objects.append(existing);
const tensorList=document.createElement('div');tensorList.className='panel-tensors-050b';panel.objects.append(tensorList);
inspector.append(tabs,panel.objects,panel.history,panel.performance);
function add(parent,tag,content,className){const x=document.createElement(tag);x.textContent=content;if(className)x.className=className;parent.append(x);return x;}
function addButton(parent,label,fn){const b=add(parent,'button',label,'panel-action-050b');b.type='button';b.onclick=fn;return b;}
function current(){return typeof doc==='object'&&doc&&Array.isArray(doc.cells)?doc:null;}
function listHistory(){
 const target=panel.history;target.replaceChildren();const d=current();if(!d)return;
 let count=0;
 for(const [i,cell] of d.cells.entries()){
  const value=outputs.get(cell.id);if(!value||!Array.isArray(value.results))continue;
  for(const [j,r] of value.results.entries()){
   count++;
   const wrap=add(target,'section','','panel-history-entry-050b');
   add(wrap,'strong','Cell '+(i+1)+' · result '+(j+1)+(value.stale?' · outdated':''));
   add(wrap,'code',cell.source.slice(0,260),'panel-history-code-050b');
   add(wrap,'pre',String(r.value||''));
   add(wrap,'small',Number.isFinite(Number(r.ms))?Number(r.ms).toFixed(1)+' ms':'Time unavailable');
   const tools=add(wrap,'div','','panel-history-actions-050b');
   addButton(tools,'Copy',()=>navigator.clipboard?.writeText(String(r.value||'')).catch(()=>{}));
   addButton(tools,'Send to cell',()=>insertCell(i+1,String(r.value||'')));
  }
 }
 if(!count)add(target,'p','No completed results in this worksheet.');
}
function refreshObjects(){
 tensorList.replaceChildren();const d=current();if(!d)return;
 const info=cachedInspection;
 if(info){
  add(tensorList,'strong','Tensor objects ('+(info.tensors||[]).length+')');
  if(!info.tensors?.length)add(tensorList,'p','No user-defined tensor objects.');
  for(const t of info.tensors||[]){
   const wrap=add(tensorList,'div','','object-row-050b');
   add(wrap,'code',t.name+'  '+t.variance);
   add(wrap,'small','Rank '+t.rank+' · '+(t.lazy?'lazy · '+t.cached+' cached components':'eager'));
  }
 } else add(tensorList,'p','Select Refresh to inspect the active symbolic session.');
 addButton(tensorList,'Refresh objects',requestInspection);
}
function refreshPerformance(){
 const target=panel.performance;target.replaceChildren();const d=current();if(!d)return;
 const results=[];
 for(const c of d.cells)for(const r of outputs.get(c.id)?.results||[])results.push(r);
 const times=results.map(r=>Number(r.ms)).filter(x=>Number.isFinite(x)&&x>=0);
 const total=times.reduce((a,b)=>a+b,0),maximum=times.length?Math.max(...times):0;
 const perf=cachedInspection?.performance;
 const table=add(target,'div','','performance-stats-050b');
 for(const [label,value] of [
  ['Completed results',String(results.length)],
  ['Evaluated cells',perf?String(perf.evaluatedCells):'Not inspected'],
  ['Recorded calculation times',times.length?total.toFixed(1)+' ms':'Not recorded'],
  ['Longest recorded result',times.length?maximum.toFixed(1)+' ms':'Not recorded'],
  ['Last Run wall time',lastWallMs===null?'Not measured':lastWallMs.toFixed(0)+' ms'],
  ['Cached tensor components',perf?String(perf.cachedTensorComponents):'Not inspected'],
  ['RAM use','Unavailable in standard browsers']
 ]){
  const row=add(table,'div','','performance-row-050b');add(row,'span',label);add(row,'strong',value);
 }
 add(target,'p','Recorded result times are summed per output. Wall time also includes browser rendering and message overhead. Neither measurement is a full memory or CPU benchmark.','panel-footnote-050b');
 addButton(target,'Refresh performance',requestInspection);
}
function update(){
 const d=current();if(d?.id!==cachedDocument){cachedDocument=d?.id;cachedInspection=null;lastWallMs=null;}
 for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.panel===active));
 for(const [name,element] of Object.entries(panel))element.hidden=name!==active;
 if(active==='history')listHistory();else if(active==='objects')refreshObjects();else refreshPerformance();
}
function requestInspection(){
 if(typeof ready==='undefined'||!ready||busy||!worker)return;
 worker.postMessage({type:'inspect'});
}
// Capture the same inspection response used by Scientific Tools; never evaluate math here.
function onWorkerMessage(event){
 if(event.data?.type==='inspection'&&event.data.inspection){cachedInspection=event.data.inspection;update();}
 else if(event.data?.type==='done'||event.data?.type==='restored'||event.data?.type==='result'){
  if(active==='history'||active==='performance')update();
 }
}
function observeWorker(){if(typeof worker!=='undefined'&&worker&&worker!==observeWorker.last){observeWorker.last=worker;worker.addEventListener('message',onWorkerMessage);}}
const engineNode=$('engineState');
if(engineNode)new MutationObserver(()=>{
 const text=engineNode.textContent||'';
 if(text.includes('Calculating')){runBegan=performance.now();lastWallMs=null;}
 else if(runBegan!==null && !text.includes('Loading')&& !text.includes('Calculating')){lastWallMs=performance.now()-runBegan;runBegan=null;}
 observeWorker();if(active==='performance')update();
}).observe(engineNode,{childList:true,characterData:true,subtree:true});
const notice=$('notice');if(notice)new MutationObserver(()=>{observeWorker();if(active==='history'||active==='performance')update();}).observe(notice,{childList:true,characterData:true,subtree:true});
observeWorker();update();
window.TensoriaPanels050b={refresh:update,inspect:requestInspection};
})();
