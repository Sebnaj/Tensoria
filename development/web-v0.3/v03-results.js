/* Web v0.3 checkpoint 03: read-only searchable result explorer.
 * Delegates copying/insertion to the EXISTING Web v0.2 result buttons. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document)api.mount(root.document,root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().trim();
 function indexResults(cells){
  const rows=[];
  for(let i=0;i<Math.min((cells||[]).length,2000);i++){
   const cell=cells[i]||{},res=Array.isArray(cell.results)?cell.results:[];
   for(let j=0;j<Math.min(res.length,100);j++){
    const r=res[j]||{};
    rows.push({cell:i+1,index:i,result:j,label:String(cell.label||'Calculation').slice(0,160),
      text:String(r.text||'').slice(0,1200),stale:!!cell.stale,expression:String(cell.source||'').slice(0,500)});
    if(rows.length>=5000)return rows;
   }
  }
  return rows;
 }
 const queryResults=(rows,query,limit=50)=>{
  const q=normalize(query);
  return rows.filter(x=>!q||normalize(x.cell+' '+x.label+' '+x.text+' '+x.expression).includes(q))
   .slice(0,Math.max(0,Math.min(200,Number.isFinite(limit)?limit:50)));
 };
 function mount(doc,root){
  const actions=doc.querySelector('.v03-actions'),cells=doc.getElementById('cells');
  if(!actions||!cells||doc.getElementById('v03-result-explorer'))return;
  const el=(name,cls,text)=>{
   const node=doc.createElement(name);if(cls)node.className=cls;
   if(text!==undefined)node.textContent=text;
   return node;
  };
  const open=el('button','v03-result-browser-button');open.type='button';
  const dialog=el('dialog','v03-palette v03-explorer');dialog.id='v03-result-explorer';
  const top=el('div','v03-cell-top'),heading=el('h2'),close=el('button','','×');close.type='button';close.setAttribute('aria-label','Close');top.append(heading,close);
  const search=el('input','v03-cell-search');search.type='search';search.autocomplete='off';
  const list=el('div','v03-results'),foot=el('p','v03-palette-foot');
  dialog.append(top,search,list,foot);actions.append(open);doc.body.append(dialog);
  const spanish=()=>{let x=doc.getElementById('uiLanguage')?.value||'auto';if(x==='auto')x=(root.navigator?.language||'en').slice(0,2);return x==='es';};
  const words=()=>spanish()?{
   button:'Resultados',title:'Explorar resultados',placeholder:'Buscar fórmula, celda o expresión…',none:'No hay resultados calculados coincidentes',
   cell:'Celda',stale:'Desactualizado: ejecuta de nuevo antes de reutilizar',show:'Ir a celda',copy:'Copiar resultado',latex:'Copiar LaTeX',
   reuse:'Enviar a nueva celda',unavailable:'Operación no disponible',count:'resultados',busy:'Cálculo en curso: espera a que termine'
  }:{
   button:'Results',title:'Explore results',placeholder:'Search formula, cell or expression…',none:'No matching evaluated results',
   cell:'Cell',stale:'Outdated: rerun before reusing',show:'Go to cell',copy:'Copy result',latex:'Copy LaTeX',
   reuse:'Send to new cell',unavailable:'Action unavailable',count:'results',busy:'Calculation in progress: wait until it finishes'
  };
  let rows=[];
  const live=(entry)=>{
   const c=cells.children[entry.index];
   const r=c?.querySelectorAll('.output .result')[entry.result];
   return {cell:c,result:r,output:c?.querySelector('.output')};
  };
  const actionButton=(title,onClick,disabled=false)=>{
   const b=el('button','v03-explorer-action',title);b.type='button';b.disabled=disabled;b.onclick=onClick;return b;
  };
  function draw(){
   const found=queryResults(rows,search.value);list.replaceChildren();
   for(const item of found){
    const card=el('section','v03-explorer-result');
    const header=el('div','v03-explorer-result-header');
    header.append(el('strong','',words().cell+' '+item.cell+' · '+item.label));
    if(item.stale)header.append(el('span','v03-explorer-stale',words().stale));
    const expression=el('code','v03-explorer-expression',item.text||item.expression);
    const options=el('div','v03-explorer-buttons');
    const locate=()=>{const node=live(item).cell;dialog.close();if(node){node.scrollIntoView({block:'center',behavior:'smooth'});node.querySelector('textarea')?.focus({preventScroll:true});}};
    const delegate=(name)=>{
     const found=live(item);
     if(!found.result||found.output?.classList.contains('stale'))return;
     const buttons=[...found.result.querySelectorAll('.copy-actions button')];
     const target=buttons.find(b=>b.textContent.trim()===name);
     if(target&&!target.disabled){dialog.close();target.click();}
    };
    const controls=live(item);
    const buttons=[...controls.result?.querySelectorAll('.copy-actions button')||[]];
    const supports=name=>buttons.some(b=>b.textContent.trim()===name&&!b.disabled);
    const available=!!controls.result&&!item.stale&&!controls.output?.classList.contains('stale');
    options.append(
     actionButton(words().show,locate),
     actionButton(words().copy,()=>delegate('Copy output'),!available||!supports('Copy output')),
     actionButton(words().latex,()=>delegate('Copy LaTeX'),!available||!supports('Copy LaTeX')),
     actionButton(words().reuse,()=>delegate('Send to new cell'),!available||!supports('Send to new cell'))
    );
    card.append(header,expression,options);list.append(card);
   }
   if(!found.length)list.append(el('p','v03-empty',words().none));
   foot.textContent=found.length+' / '+rows.length+' '+words().count;
  }
  function scan(){
   const current=[...cells.children].filter(c=>c.matches('.cell')).map(c=>{
    const output=c.querySelector('.output');
    return {
     label:c.querySelector('.cell-label')?.textContent||'Calculation',
     source:c.querySelector('textarea')?.value||'',
     stale:output?.classList.contains('stale')||false,
     results:[...output?.querySelectorAll('.result')||[]].map(r=>({
      text:r.querySelector('.math')?.textContent?.trim()||r.querySelector('.result-meta')?.textContent?.trim()||''
     }))
    };
   });
   rows=indexResults(current);
  }
  function present(){
   // Existing app disables 'Run all' while busy/loading. Don't open a stale snapshot during calculation.
   if(doc.getElementById('stop')?.hidden===false)return;
   scan();heading.textContent=words().title;search.placeholder=words().placeholder;
   search.setAttribute('aria-label',words().placeholder);search.value='';draw();dialog.showModal();search.focus();
  }
  open.onclick=present;close.onclick=()=>dialog.close();search.oninput=draw;
  search.onkeydown=e=>{if(e.key==='Enter'){const b=list.querySelector('.v03-explorer-action:not(:disabled)');if(b){e.preventDefault();b.click();}}};
  const language=()=>{open.textContent='∑ '+words().button;if(dialog.open){heading.textContent=words().title;search.placeholder=words().placeholder;draw();}};
  doc.getElementById('uiLanguage')?.addEventListener('change',language);
  language();
 }
 return {normalize,indexResults,queryResults,mount};
});