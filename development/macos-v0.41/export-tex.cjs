'use strict';
/* Export a worksheet snapshot to a self-contained LaTeX document.
 * Input is a JSON file containing cells with source and optional results.
 * Text is escaped; expressions are not falsely advertised as TeX.
 */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
function escapeTex(s){return String(s).replace(/\\/g,'\\textbackslash{}').replace(/([{}%$&#_^~])/g,'\\$1');}
function exportTex(cells){
 if(!Array.isArray(cells)||cells.length>10000)throw Error('Invalid worksheet cell list');
 const lines=['\\documentclass[11pt]{article}','\\usepackage[utf8]{inputenc}','\\usepackage[T1]{fontenc}','\\usepackage{geometry}','\\usepackage{fancyvrb}','\\geometry{margin=2.5cm}','\\begin{document}','\\section*{Tensoria worksheet}'];
 for(let i=0;i<cells.length;i++){
  const c=cells[i];if(!c||typeof c.source!=='string')throw Error('Invalid cell '+i);
  lines.push('\\subsection*{Cell '+(i+1)+'}');
  if(c.kind==='text')lines.push(escapeTex(c.source));
  else{
   lines.push('\\begin{Verbatim}',c.source.replace(/\\end\{Verbatim\}/g,'[escaped end marker]'),'\\end{Verbatim}');
   for(const result of c.results||[]){
    if(result&&typeof result.latex==='string'&&result.latex.length<120000)lines.push('\\[',result.latex,'\\]');
    else if(result&&result.value!==undefined)lines.push('\\begin{Verbatim}',String(result.value).replace(/\\end\{Verbatim\}/g,'[escaped end marker]'),'\\end{Verbatim}');
   }
  }
 }
 lines.push('\\end{document}');return lines.join('\n')+'\n';
}
if(require.main===module){
 const [input,output,flag]=process.argv.slice(2);
 if(!input||!output||!output.endsWith('.tex'))throw Error('Usage: node export-tex.cjs input.json output.tex [--pdf]');
 const data=JSON.parse(fs.readFileSync(input,'utf8'));
 const cells=Array.isArray(data)?data:data.cells;
 const tex=exportTex(cells);
 fs.writeFileSync(output,tex,{flag:'w'});
 if(flag==='--pdf'){
  const result=cp.spawnSync('pdflatex',['-interaction=nonstopmode','-halt-on-error','-output-directory',path.dirname(path.resolve(output)),path.resolve(output)],{timeout:120000,encoding:'utf8'});
  if(result.error||result.status!==0)throw Error('PDF export failed: '+(result.stderr||result.stdout||result.error));
 }
}
module.exports={exportTex,escapeTex};
