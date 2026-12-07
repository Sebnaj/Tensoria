/* Tensoria Web 0.51b — Metric Studio, editable custom metric replacements; mathematical parser and validation remain unchanged. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),expression=$('metricExpression'),coords=$('metricCoords');
 if(!expression||!coords)return;
 const oldLabel=expression.closest('label');
 const studio=document.createElement('section');studio.className='metric-studio-050b';
 studio.innerHTML=`<div class="metric-studio-top"><strong>Component editor</strong><label>Representation <select id="metricMatrixMode050b"><option value="diagonal">Diagonal</option><option value="matrix">Full symmetric</option></select></label></div><p class="studio-help">Edit components in g<sub>ij</sub>. Off-diagonal entries are mirrored automatically. Saving a changed custom metric replaces its definition and invalidates previous calculations. Built-in metrics cannot be overwritten.</p><div id="metricMatrixGrid050b" class="metric-matrix-grid"></div><div id="metricStudioPreview050b" class="metric-studio-preview" aria-live="polite"></div>`;
 oldLabel.after(studio);
 const mode=$('metricMatrixMode050b'),grid=$('metricMatrixGrid050b'),preview=$('metricStudioPreview050b');
 const equationPreview=document.createElement('div');equationPreview.className='metric-equation-preview';$('metricAssociated').closest('label').after(equationPreview);
 function split(text){
  let depth=0,parens=0,start=0,items=[];
  for(let i=0;i<text.length;i++){
   const c=text[i];if(c==='[')depth++;else if(c===']')depth--;else if(c==='(')parens++;else if(c===')')parens--;
   if(depth<0||parens<0)throw Error('Unbalanced expression');
   if(c===','&&depth===0&&parens===0){items.push(text.slice(start,i).trim());start=i+1;}
  }
  if(depth||parens)throw Error('Unbalanced expression');
  items.push(text.slice(start).trim());if(items.some(x=>!x))throw Error('Empty component');return items;
 }
 function list(text){const clean=String(text||'').trim();if(!clean.startsWith('[')||!clean.endsWith(']'))throw Error('Use a bracketed metric array');return split(clean.slice(1,-1));}
 function parse(raw,n){
  const items=list(raw);if(items.length!==n)throw Error('Metric dimension does not match coordinates');
  const full=items.every(x=>x.startsWith('[')&&x.endsWith(']'));
  if(items.some(x=>x.startsWith('['))&&!full)throw Error('Mixed metric representations');
  const matrix=Array.from({length:n},()=>Array(n).fill('0'));
  if(full){for(let i=0;i<n;i++){const row=list(items[i]);if(row.length!==n)throw Error('Metric matrix must be square');for(let j=0;j<n;j++)matrix[i][j]=row[j];}}
  else for(let i=0;i<n;i++)matrix[i][i]=items[i];
  return {matrix,mode:full?'matrix':'diagonal'};
 }
 function asText(data,kind){return kind==='diagonal'?'['+data.map((row,i)=>row[i]).join(',')+']':'['+data.map(row=>'['+row.join(',')+']').join(',')+']';}
 function dimension(){const parts=coords.value.split(',').map(x=>x.trim());if(parts.length<2||parts.length>4||parts.some(x=>!/^([A-Za-z][A-Za-z0-9_]*)$/.test(x))||new Set(parts).size!==parts.length)throw Error('Use 2–4 different coordinates');return parts;}
 function showEquations(){
  const text=$('metricAssociated').value.trim();equationPreview.replaceChildren();
  if(!text)return;
  const h=document.createElement('strong');h.textContent='Associated definitions (not automatically evaluated on save)';equationPreview.append(h);
  for(const line of text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){const entry=document.createElement('code');entry.textContent=line;equationPreview.append(entry);}
 }
 function redraw(){
  grid.replaceChildren();preview.replaceChildren();showEquations();
  let axes,parsed;try{axes=dimension();parsed=parse(expression.value,axes.length);}catch(e){preview.textContent='Matrix preview unavailable: '+e.message;return;}
  mode.value=parsed.mode;
  const table=document.createElement('table');table.className='metric-matrix-table';
  const head=document.createElement('tr');head.append(document.createElement('th'));
  for(const axis of axes){const th=document.createElement('th');th.textContent=axis;head.append(th);}table.append(head);
  for(let i=0;i<axes.length;i++){
   const tr=document.createElement('tr'),th=document.createElement('th');th.textContent=axes[i];tr.append(th);
   for(let j=0;j<axes.length;j++){
    const td=document.createElement('td'),input=document.createElement('input');
    input.className='metric-component';input.value=parsed.matrix[i][j];input.setAttribute('aria-label',`g(${axes[i]},${axes[j]})`);
    input.disabled=parsed.mode==='diagonal'&&i!==j || (parsed.mode==='matrix'&&i>j);
    input.dataset.i=String(i);input.dataset.j=String(j);
    input.addEventListener('change',()=>{
      const newer=parse(expression.value,axes.length);
      newer.matrix[i][j]=input.value.trim()||'0';
      if(i!==j)newer.matrix[j][i]=newer.matrix[i][j];
      expression.value=asText(newer.matrix,mode.value);
      expression.dispatchEvent(new Event('input',{bubbles:true}));
    });td.append(input);tr.append(td);
   }
   table.append(tr);
  }
  grid.append(table);
  const title=document.createElement('strong');title.textContent='Line element (source coefficients)';preview.append(title);
  const lines=[];
  for(let i=0;i<axes.length;i++)for(let j=i;j<axes.length;j++){
   const coeff=parsed.matrix[i][j];if(coeff.trim()==='0')continue;
   const factor=i===j?`d${axes[i]}²`:`d${axes[i]} d${axes[j]}`;
   lines.push((i===j?'':'2·')+'('+coeff+')·'+factor);
  }
  const p=document.createElement('code');p.textContent='ds² = '+(lines.join(' + ')||'0');preview.append(p);
  if(parsed.mode==='matrix'){
   const warn=[];for(let i=0;i<axes.length;i++)for(let j=i+1;j<axes.length;j++){
    if(parsed.matrix[i][j].replace(/\s/g,'')!==parsed.matrix[j][i].replace(/\s/g,''))warn.push(`g(${axes[i]},${axes[j]}) ≠ g(${axes[j]},${axes[i]})`);
   }
   if(warn.length){const small=document.createElement('p');small.className='metric-warning';small.textContent='Check symmetry: '+warn.join('; ')+' (source is not automatically changed).';preview.append(small);}
  }
 }
 function changeMode(){
  let parsed,axes;try{axes=dimension();parsed=parse(expression.value,axes.length);}catch(e){preview.textContent=e.message;return;}
  const requested=mode.value;
  if(requested==='diagonal'&&parsed.matrix.some((row,i)=>row.some((value,j)=>i!==j&&value.trim()!=='0'))){
   mode.value='matrix';preview.textContent='Cannot discard nonzero off-diagonal components. Set them to 0 before changing to diagonal.';return;
  }
  expression.value=asText(parsed.matrix,requested);redraw();
 }
 let pending=false;function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;redraw();});}
 mode.addEventListener('change',changeMode);
 expression.addEventListener('input',schedule);coords.addEventListener('input',schedule);
 $('metricAssociated').addEventListener('input',showEquations);
 $('metricPresets').addEventListener('click',schedule);
 $('metricDialog').addEventListener('close',()=>{grid.replaceChildren();preview.replaceChildren();});
 $('metricDialog').addEventListener('click',e=>{if(e.target.id==='newMetric')schedule();});
 $('metricsNav').addEventListener('click',schedule);
 $('cloneMetric050b').addEventListener('click',()=>{
  const name=expression.value&&$('metricName').value.trim()||'mymetric';const names=new Set([...DefaultMetrics,...customMetrics].map(x=>x.name.toLowerCase()));
  let next=name+'_custom',num=2;while(names.has(next.toLowerCase()))next=name+'_custom'+(num++);
  $('metricName').value=next;$('metricName').dataset.studioSource='';
  $('metricLabel').value=($('metricLabel').value||name)+' (custom)';
  $('metricError').textContent='Editing a new custom copy; original metric is unchanged.';
  redraw();
 });
 redraw();
})();
