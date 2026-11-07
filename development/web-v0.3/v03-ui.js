/* Tensoria Web v0.3 — UI-only experimental overlay.
 * Never touches the calculation engine, sessions, worksheet source, or saved results. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const sidebar=document.querySelector('.sidebar');
 const inspector=document.querySelector('.inspector');
 const header=document.querySelector('.header-actions');
 if(!sidebar||!inspector||!header)return;
 const TXT={
  en:{menu:'Navigation',inspector:'Inspector',quick:'Quick actions',search:'Search actions…',empty:'No matching action',close:'Close navigation',hint:'Shortcut: Ctrl/⌘ + Shift + P',navigation:'Navigation',worksheets:'Worksheet',commands:'Command reference',shortcuts:'Keyboard shortcuts',metrics:'Popular metrics',tools:'Scientific tools',settings:'Settings',run:'Run all',affected:'Run affected',save:'Save worksheet',new:'New worksheet',add:'Add calculation cell',text:'Add text cell',import:'Import',export:'Export JSON',exportTW:'Export .tw',theme:'Workspace theme',ready:'Quick actions'},
  es:{menu:'Navegación',inspector:'Inspector',quick:'Acciones rápidas',search:'Buscar acciones…',empty:'No hay coincidencias',close:'Cerrar navegación',hint:'Atajo: Ctrl/⌘ + Mayús + P',navigation:'Navegación',worksheets:'Hoja de trabajo',commands:'Referencia de comandos',shortcuts:'Atajos de teclado',metrics:'Métricas populares',tools:'Herramientas científicas',settings:'Preferencias',run:'Ejecutar todo',affected:'Ejecutar dependientes',save:'Guardar hoja',new:'Nueva hoja',add:'Añadir celda',text:'Añadir texto',import:'Importar',export:'Exportar JSON',exportTW:'Exportar .tw',theme:'Fondo del espacio',ready:'Acciones rápidas'}
 };
 let language='en';
 function currentLanguage(){
  let chosen=$('uiLanguage')?.value||'auto';
  if(chosen==='auto')chosen=(navigator.language||'en').slice(0,2);
  return chosen==='es'?'es':'en';
 }
 function words(){return TXT[language];}
 const controls=document.createElement('div');controls.className='v03-actions';
 function makeButton(className){const b=document.createElement('button');b.type='button';b.className=className;return b;}
 const menu=makeButton('v03-menu'),inspect=makeButton('v03-inspector'),quick=makeButton('v03-quick');
 menu.setAttribute('aria-controls','v03-sidebar');menu.setAttribute('aria-expanded','false');
 sidebar.id='v03-sidebar';
 inspect.setAttribute('aria-controls','v03-inspector');inspect.setAttribute('aria-expanded','true');
 inspector.id='v03-inspector';
 controls.append(menu,inspect,quick);header.prepend(controls);
 const backdrop=makeButton('v03-backdrop');backdrop.setAttribute('aria-label','Close navigation');document.body.append(backdrop);
 function closeMenu(){document.body.classList.remove('v03-menu-open');menu.setAttribute('aria-expanded','false');}
 function toggleMenu(){const opened=document.body.classList.toggle('v03-menu-open');menu.setAttribute('aria-expanded',String(opened));}
 menu.onclick=toggleMenu;backdrop.onclick=closeMenu;
 inspect.onclick=()=>{const hidden=document.body.classList.toggle('v03-inspector-hidden');inspect.setAttribute('aria-expanded',String(!hidden));};
 sidebar.addEventListener('click',e=>{if(e.target.closest('button,a'))closeMenu();});
 const dialog=document.createElement('dialog');dialog.id='v03-command-palette';dialog.className='v03-palette';dialog.setAttribute('aria-label','Quick actions');
 const top=document.createElement('div');top.className='v03-palette-top';
 const search=document.createElement('input');search.type='search';search.autocomplete='off';search.spellcheck=false;search.setAttribute('aria-label','Search actions');
 const close=makeButton('v03-palette-close');close.textContent='×';close.setAttribute('aria-label','Close');
 top.append(search,close);
 const results=document.createElement('div');results.className='v03-results';
 const foot=document.createElement('p');foot.className='v03-palette-foot';
 dialog.append(top,results,foot);document.body.append(dialog);
 const actions=[
  ['worksheets','worksheetNav'],['commands','helpNav'],['shortcuts','shortcutNav'],['metrics','metricsNav'],['tools','toolsNav'],['settings','settingsNav'],
  ['run','run'],['affected','affected'],['save','saveWorksheet'],['new','newWorksheet'],['add','add'],['text','addText'],['import','import'],['export','export'],['exportTW','exportTW']
 ];
 function activate(id){const el=$(id);if(!el||el.disabled||el.hidden)return;dialog.close();closeMenu();el.click();}
 function draw(){
  const q=search.value.trim().toLocaleLowerCase();
  results.replaceChildren();
  for(const [key,id] of actions){
   const target=$(id);if(!target||target.hidden)continue;
   const title=words()[key],label=title.toLocaleLowerCase();
   if(!label.includes(q)&&!key.toLowerCase().includes(q))continue;
   const row=makeButton('v03-result');row.textContent=title;row.disabled=!!target.disabled;
   row.dataset.target=id;row.onclick=()=>activate(id);results.append(row);
  }
  if(!results.children.length){const empty=document.createElement('p');empty.className='v03-empty';empty.textContent=words().empty;results.append(empty);}
 }
 function openPalette(){if(dialog.open)return;search.value='';draw();dialog.showModal();search.focus();}
 quick.onclick=openPalette;close.onclick=()=>dialog.close();search.addEventListener('input',draw);
 search.addEventListener('keydown',e=>{
  const rows=[...results.querySelectorAll('.v03-result:not(:disabled)')];
  if(e.key==='ArrowDown'&&rows.length){e.preventDefault();rows[0].focus();}
  if(e.key==='Enter'&&rows.length){e.preventDefault();rows[0].click();}
 });
 results.addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  const rows=[...results.querySelectorAll('.v03-result:not(:disabled)')],i=rows.indexOf(document.activeElement);
  if(i<0||!rows.length)return;
  e.preventDefault();rows[(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('v03-menu-open'))closeMenu();
  if((e.metaKey||e.ctrlKey)&&e.shiftKey&&e.key.toLowerCase()==='p'&&!e.altKey){e.preventDefault();openPalette();}
 });
 const title=document.createElement('span');title.className='v03-preview-label';title.textContent='v0.3 · UI preview';
 document.querySelector('.breadcrumb')?.append(title);
 function translate(){
  language=currentLanguage();
  menu.textContent='☰ '+words().menu;
  inspect.textContent='▣ '+words().inspector;
  quick.textContent='⌕ '+words().quick;
  search.placeholder=words().search;
  foot.textContent=words().hint;
  backdrop.setAttribute('aria-label',words().close);
  dialog.setAttribute('aria-label',words().quick);
  draw();
 }
 $('uiLanguage')?.addEventListener('change',translate);
 translate();
 // The overlay updates its action-disabled state on each open, without observing application internals.
})();
