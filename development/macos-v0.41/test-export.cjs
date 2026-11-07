'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const {exportTex,escapeTex,safeMath}=require('./export-tex.cjs');
const title='GR & Szekeres_1';
assert.equal(escapeTex('a_b $5 & 20%'),'a\\_b \\$5 \\& 20\\%');
assert.equal(escapeTex('\\'), '\\textbackslash{}');
assert.equal(safeMath('\\input{/etc/passwd}'),false);
assert.equal(safeMath('R_{ab}=0'),true);
const cells=[
 {kind:'text',source:'Introducción 100% & notas',results:[]},
 {kind:'calculation',source:'diff(f(t,x),t)',stale:true,results:[
  {value:'f_t',latex:'\\frac{\\partial f}{\\partial t}',conditions:['t != 0','x > 0']},
  {value:'unsafe math',latex:'\\input{/etc/passwd}'}],error:'symbol % missing'},
 {kind:'calculation',source:'\\end{Verbatim}\nmalicious',results:[]}
];
const tex=exportTex(cells,title);
assert.ok(tex.includes('\\section*{GR \\& Szekeres\\_1}'));
assert.ok(tex.includes('\\textit{Saved result (not recomputed).}'));
assert.ok(tex.includes('\\textit{Conditions:} t != 0, x > 0'));
assert.ok(tex.includes('\\frac{\\partial f}{\\partial t}'));
assert.ok(tex.includes('symbol \\% missing'));
assert.ok(!tex.includes('\\input{/etc/passwd}'));
assert.ok(!tex.includes('\\end{Verbatim}\nmalicious'));
assert.ok(tex.endsWith('\\end{document}\n'));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tw041-test-'));
try{
 const source=path.join(temp,'worksheet.json'),dest=path.join(temp,'out.tex');
 fs.writeFileSync(source,JSON.stringify({title,cells}));
 const r=cp.spawnSync(process.execPath,[path.join(__dirname,'export-tex.cjs'),source,dest],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 assert.equal(fs.readFileSync(dest,'utf8'),tex);
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('PASS: v0.41 worksheet TeX escaping, math fidelity, conditions and CLI export');
