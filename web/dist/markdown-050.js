/* Tensoria Web 0.50: safe Markdown with inline/display KaTeX. */
(function(root){
'use strict';
function inline(raw,node){
 const re=/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\*\*[^*\n]+\*\*)/g;let at=0,m;
 while((m=re.exec(raw))){
  if(m.index>at)node.append(document.createTextNode(raw.slice(at,m.index)));
  const token=m[0];
  if(token.startsWith('$')){
   const block=token.startsWith('$$');
   const el=document.createElement(block?'div':'span');
   el.className=block?'markdown-math-block':'markdown-math-inline';
   try{katex.render(token.slice(block?2:1,block?-2:-1),el,{displayMode:block,throwOnError:false,trust:false});}
   catch{el.textContent=token;}
   node.append(el);
  }else{const strong=document.createElement('strong');strong.textContent=token.slice(2,-2);node.append(strong);}
  at=re.lastIndex;
 }
 if(at<raw.length)node.append(document.createTextNode(raw.slice(at)));
}
function render(source,target){
 target.replaceChildren();
 for(const line of String(source||'').split(/\r?\n/)){
  if(!line.trim()){const blank=document.createElement('div');blank.className='markdown-blank-line';target.append(blank);continue;}
  const title=/^(#{1,3})\s+(.*)$/.exec(line);const bullet=/^\s*[-*]\s+(.*)$/.exec(line);
  const el=document.createElement(title?'h'+title[1].length:'p');
  if(bullet)el.className='markdown-list-item';
  inline(title?title[2]:bullet?bullet[1]:line,el);target.append(el);
 }
 return target;
}
root.TensoriaMarkdown050={render,inline};
})(globalThis);
