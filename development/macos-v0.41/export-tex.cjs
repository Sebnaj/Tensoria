'use strict';
/* Offline, bounded worksheet .tex exporter; PDF requires local pdflatex.
 * JSON input accepts a worksheet document {title,cells} or cells array.
 * Never mutate the original .tw worksheet or execute input as shell commands.
 */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const reserved={'\\':'\\textbackslash{}','{':'\\{','}':'\\}','%':'\\%','$':'\\$','&':'\\&','#':'\\#','_':'\\_','^':'\\textasciicircum{}','~':'\\textasciitilde{}'};
function escapeTex(value){return [...String(value)].map(c=>reserved[c]??c).join('');}
function verbatim(value){return String(value).replace(/\\end\{Verbatim\}/g,'[end of verbatim removed]');}
function safeMath(value){
 if(typeof value!=='string'||!value||value.length>120000)return false;
 return !/\\(?:input|include|write|openout|catcode|usepackage|newcommand|begin\s*\{\s*document\s*\}|end\s*\{\s*document\s*\})\b/i.test(value);
}
function exportTex(cells,title='Tensoria worksheet'){
 if(!Array.isArray(cells)||cells.length>10000)throw Error('Invalid worksheet cell list');
 const lines=['\\documentclass[11pt]{article}','\\usepackage[utf8]{inputenc}','\\usepackage[T1]{fontenc}','\\usepackage[margin=2cm]{geometry}','\\usepackage{amsmath,amssymb,fancyvrb}','\\allowdisplaybreaks','\\begin{document}','\\section*{'+escapeTex(title)+'}'];
 for(let i=0;i<cells.length;i++){
  const c=cells[i];
  if(!c||typeof c.source!=='string'||c.source.length>120000)throw Error('Invalid cell '+i);
  lines.push('\\subsection*{Cell '+(i+1)+'}');
  if(c.kind==='text'){lines.push(escapeTex(c.source).replace(/\n/g,'\n\n'));continue;}
  lines.push('\\begin{Verbatim}[fontsize=\\small]',verbatim(c.source),'\\end{Verbatim}');
  if(c.stale)lines.push('\\textit{Saved result (not recomputed).}');
  if(!Array.isArray(c.results||[]))throw Error('Invalid results in cell '+i);
  for(const result of c.results||[]){
   if(!result||typeof result!=='object')throw Error('Invalid result in cell '+i);
   if(safeMath(result.latex))lines.push('\\[',result.latex,'\\]');
   else lines.push('\\begin{Verbatim}[fontsize=\\small]',verbatim(result.value??''),'\\end{Verbatim}');
   if(Array.isArray(result.conditions)&&result.conditions.length)lines.push('\\textit{Conditions:} '+escapeTex(result.conditions.join(', ')));
  }
  if(c.error)lines.push('\\textbf{Error:} '+escapeTex(c.error));
 }
 lines.push('\\end{document}');
 return lines.join('\n')+'\n';
}
function pdfFromTex(tex,outputPdf){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tensoria041-pdf-'));
 try{
  const source=path.join(dir,'worksheet.tex');
  fs.writeFileSync(source,tex,'utf8');
  const run=cp.spawnSync('pdflatex',['-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-output-directory',dir,source],{cwd:dir,timeout:60000,encoding:'utf8',maxBuffer:2*1024*1024});
  if(run.error||run.status!==0)throw Error('PDF export failed: '+(run.error?.message||run.stderr||run.stdout).slice(-2500));
  const pdf=fs.readFileSync(path.join(dir,'worksheet.pdf'));
  const temp=path.join(path.dirname(outputPdf),'.'+path.basename(outputPdf)+'.'+process.pid+'.tmp');
  try{fs.writeFileSync(temp,pdf);fs.renameSync(temp,outputPdf);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module){
 try{
  const [input,output,flag]=process.argv.slice(2);
  if(!input||!output||path.extname(output)!=='.tex'||(flag&&flag!=='--pdf'))throw Error('Usage: node export-tex.cjs input.json output.tex [--pdf]');
  const data=JSON.parse(fs.readFileSync(input,'utf8'));
  const tex=exportTex(Array.isArray(data)?data:data.cells,Array.isArray(data)?'Tensoria worksheet':(data.title||'Tensoria worksheet'));
  fs.writeFileSync(output,tex,{flag:'w'});
  if(flag==='--pdf')pdfFromTex(tex,output.slice(0,-4)+'.pdf');
 }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={exportTex,escapeTex,verbatim,safeMath,pdfFromTex};
