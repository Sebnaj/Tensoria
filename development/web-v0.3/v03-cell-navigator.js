/* Checkpoint 02: read-only navigator */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document)api.mount(root.document,root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const norm=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().trim();
 const index=cells=>Array.from(cells||[]).slice(0,2000).map((c,i)=>({i,number:i+1,label:String(c.label||'Calculation'),source:String(c.source||'')}));
 const find=(entries,q)=>entries.filter(x=>!norm(q)||norm(x.number+' '+x.label+' '+x.source).includes(norm(q))).slice(0,50);
 function mount(doc,root){
  const bar=doc.querySelector('.v03-actions'),cells=doc.getElementById('cells');
  if(!bar||!cells||doc.getElementById('v03-navigator'))return;
  const el=(tag,cls,text)=>{const a=doc.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  const button=el('button','v03-cell-button');button.type='button';
  const dlg=el('dialog','v03-palette v03-cell-dialog');dlg.id='v03-navigator';
  const top=el('div','v03-cell-top'),heading=el('h2'),close=el('button','','×');
  close.type='button';close.setAttribute('aria-label','Close');top.append(heading,close);
  const input=el('input','v03-cell-search');input.type='search';input.autocomplete='off';
  const results=el('div','v03-results'),footer=el('p','v03-palette-foot');
  dlg.append(top,input,results,footer);bar.append(button);doc.body.append(dlg);
  const spanish=()=>{let lang=doc.getElementById('uiLanguage')?.value||'auto';if(lang==='auto')lang=(root.navigator?.language||'en').slice(0,2);return lang==='es';};
  const t=()=>spanish()?{button:'Celdas',heading:'Ir a una celda',search:'Buscar número, nombre o código…',empty:'Sin coincidencias'}:{button:'Cells',heading:'Go to cell',search:'Search number, title or code…',empty:'No matches'};
  let entries=[];
  const draw=()=>{
   results.replaceChildren();const found=find(entries,input.value);
   for(const entry of found){
    const row=el('button','v03-result v03-cell-hit');
    row.type='button';
    row.append(el('strong','',String(entry.number).padStart(2,'0')+' · '+entry.label),el('code','',entry.source.replace(/\s+/g,' ').slice(0,100)));
    row.onclick=()=>{dlg.close();const field=cells.children[entry.i]?.querySelector('textarea');if(field){field.scrollIntoView({block:'center',behavior:'smooth'});field.focus({preventScroll:true});}};
    results.append(row);
   }
   if(!found.length)results.append(el('p','v03-empty',t().empty));
   footer.textContent=found.length+' / '+entries.length;
  };
  button.onclick=()=>{
   entries=index([...cells.children].filter(x=>x.matches('.cell')).map(c=>({label:c.querySelector('.cell-label')?.textContent,source:c.querySelector('textarea')?.value})));
   heading.textContent=t().heading;input.placeholder=t().search;input.setAttribute('aria-label',t().search);input.value='';
   draw();dlg.showModal();input.focus();
  };
  close.onclick=()=>dlg.close();input.oninput=draw;
  input.onkeydown=e=>{const first=results.querySelector('.v03-cell-hit');if(first&&e.key==='Enter'){e.preventDefault();first.click();}if(first&&e.key==='ArrowDown'){e.preventDefault();first.focus();}};
  results.onkeydown=e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;const a=[...results.querySelectorAll('.v03-cell-hit')],i=a.indexOf(doc.activeElement);if(i>=0){e.preventDefault();a[(i+(e.key==='ArrowDown'?1:-1)+a.length)%a.length].focus();}};
  const translate=()=>button.textContent='▤ '+t().button;doc.getElementById('uiLanguage')?.addEventListener('change',translate);translate();
 }
 return {norm,index,find,mount};
});