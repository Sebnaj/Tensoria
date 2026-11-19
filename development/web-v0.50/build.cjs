'use strict';
// A separate web distribution built from EXACTLY the macOS v0.50 engine.
// Does not change the native project or the existing web/dist folder.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const here=__dirname;
// Reconstruct the same LF overlays used by the verified macOS 0.50 release.
const overlay=path.resolve(here,'../macos-v0.46lf/build.cjs');
if(!fs.existsSync(overlay)){
 const archive=path.resolve(here,'../macos-v0.50/v046lf-payload.tar.xz');
 const digest=crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
 if(digest!=='5e3b347988b33613bdfaffc5e1685da485e5ce75f73c490ff210da83f7adf4cc')
  throw Error('Native v0.46LF overlay payload checksum mismatch');
 require('node:child_process').execFileSync('tar',['-xJf',archive],{cwd:path.resolve(here,'../..')});
 if(!fs.existsSync(overlay))throw Error('Native LF payload is incomplete');
}
const native=require('../macos-v0.50/build.cjs');
const engine=path.join(native.to,'TensorWorksheetMac','Resources','Engine');
const source=path.resolve(here,'../../web/dist');
const out=path.join(here,'.preview');
if(!fs.existsSync(path.join(source,'worker.js')))throw Error('Missing existing browser distribution');
if(fs.existsSync(out))fs.rmSync(out,{recursive:true,force:true});
fs.cpSync(source,out,{recursive:true});
function exact(str,old,updated,label){const n=str.split(old).length-1;if(n!==1)throw Error(label+': expected one anchor; got '+n);return str.replace(old,updated);}
function edit(name,fn){const file=path.join(out,name);const old=fs.readFileSync(file,'utf8');const updated=fn(old);fs.writeFileSync(file,updated);}
const bridge=fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8');
const match=/for\s*\(const file of \[([\s\S]*?)\]\)\s*require\('\.\/'\+file\+'\.js'\)/.exec(bridge);
if(!match)throw Error('Cannot recover authoritative macOS module loading order');
const order=[...match[1].matchAll(/'([a-z][a-z0-9-]*)'/g)].map(m=>m[1]);
if(order.length<18||order.at(-1)!=='session'||!order.includes('engine-046rc3'))throw Error('Missing essential v0.50 mathematical layers');
for(const name of order){const file=name+'.js';fs.copyFileSync(path.join(engine,file),path.join(out,file));}
for(const file of ['symengine.js','symengine.wasm'])fs.copyFileSync(path.join(engine,file),path.join(out,'vendor',file));
fs.copyFileSync(path.join(here,'markdown-050.js'),path.join(out,'markdown-050.js'));
edit('worker.js',s=>{
 const old=/importScripts\([\s\S]*?\);/;
 if(!old.test(s))throw Error('Worker import list not found');
 s=s.replace(old,"importScripts('vendor/symengine.js',"+order.map(x=>"'"+x+".js'").join(',')+",'scientific-tools.js');");
 s=exact(s,"engine:'macOS-v0.36-mathematics'","engine:'macOS-v0.50-mathematics',presets:DefaultMetrics.map(p=>structuredClone(p))",'Worker engine identity');
 s=exact(s,'const ready=SymEngineModule(', 'const ready=SymEngineModule(', 'Worker readiness anchor');
 return s.replace('/* Tensoria Web parity worker: authoritative mathematical modules copied from macOS v0.36.',
                  '/* Tensoria Web 0.50: native macOS v0.50 mathematical modules, unchanged.');
});
edit('index.html',s=>{
 s=exact(s,'<script defer src="metrics.js"></script>','<script defer src="metrics.js"></script><script defer src="metrics-builtin-041.js"></script>','Main metric library');
 s=exact(s,'<script defer src="app.js"></script>','<script defer src="markdown-050.js"></script><script defer src="app.js"></script>','Markdown library');
 s=exact(s,'<p id="metricError" role="status"></p>','<label>Associated equations (one per line, optional)<textarea id="metricAssociated" rows="3" placeholder="eqF := F(x) = 1+x^2"></textarea></label><p id="metricError" role="status"></p>','Metric definitions form');
 s=s.replaceAll('macOS v0.36','macOS v0.50').replaceAll('WEB · 0.2','WEB · 0.50').replaceAll('Tensoria v0.36','Tensoria v0.50');
 return s;
});
edit('app.js',s=>{
 s=exact(s,"if(d.type==='ready'){ready=true;",
 "if(d.type==='ready'){if(Array.isArray(d.presets)){for(const p of d.presets){const i=DefaultMetrics.findIndex(x=>x.name.toLowerCase()===p.name.toLowerCase());if(i<0)DefaultMetrics.push(p);else DefaultMetrics[i]=p;}}ready=true;",'Receive native presets');
 s=exact(s,"$('metricError').textContent='';}\nfunction formPreset()", "$('metricAssociated').value=(p.associatedEquations||[]).join('\\n');$('metricError').textContent='';}\nfunction formPreset()",'Metric form fill');
 s=exact(s,"metric:$('metricExpression').value.trim(),dependencies});}",
 "metric:$('metricExpression').value.trim(),dependencies,associatedEquations:$('metricAssociated').value.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean)});}",'Associated form save');
 const from="wrap.append(input);cell.append(head,wrap,el('div','output'));";
 const to="wrap.append(input);if(c.kind==='text'){const preview=el('div','markdown-preview-050');const redraw=()=>TensoriaMarkdown050.render(c.source,preview);preview.title='Double-click to edit Markdown';preview.ondblclick=()=>{preview.hidden=true;input.hidden=false;input.focus();};input.onblur=()=>{redraw();if(c.source.trim()){input.hidden=true;preview.hidden=false;}};input.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();input.blur();}},true);redraw();if(c.source.trim())input.hidden=true;else preview.hidden=true;wrap.append(preview);}cell.append(head,wrap,el('div','output'));";
 s=exact(s,from,to,'Notebook integrated Markdown');
 s=s.replaceAll('version 0.36','version 0.50').replaceAll('macOS v0.36','macOS v0.50');
 const anchor="for(const [cmd,desc] of [['loadmetric(minkowskicart)'";
 const replacement="for(const [cmd,desc] of [['fieldequations(Einstein,0)','Independent vacuum Einstein field equations'],['fieldequations(Einstein,T,kappa)','Independent coupled field equations'],['fieldcomponents(Einstein)','Full rank-two Einstein tensor matrix'],['algebracheck(a,b)','Prove a symbolic scalar identity when residual is exactly zero'],['fieldreduce(eqs,rules)','Apply PDE derivative substitutions'],['solve([eq1,eq2],[x,y])','Bounded system of linear equations'],['loadmetric(kerr)','Kerr with editable Sigma and Delta equations'],['loadmetric(shearfreesussman)','Shear-free Sussman ansatz'],['loadmetric(minkowskicart)'";
 s=exact(s,anchor,replacement,'Help commands');
 return s;
});
edit('style.css',s=>s+'\n/* 0.50 integrated Markdown cells */\n.markdown-preview-050{padding:13px 16px;min-height:26px;cursor:text;line-height:1.65;overflow-x:auto;white-space:normal}\n.markdown-preview-050 p{margin:5px 0}\n.markdown-preview-050 h1,.markdown-preview-050 h2,.markdown-preview-050 h3{margin:9px 0 6px}\n.markdown-preview-050 .markdown-blank-line{height:.7em}\n.markdown-preview-050 .markdown-list-item::before{content:"• ";opacity:.8}\n.markdown-preview-050 .markdown-math-inline{display:inline;vertical-align:baseline}\n.markdown-preview-050 .markdown-math-block{display:block;text-align:center;overflow-x:auto}\n');
if(fs.existsSync(path.join(out,'about.html')))edit('about.html',s=>s.replaceAll('macOS v0.36','macOS v0.50').replaceAll('v0.36 mathematical','v0.50 mathematical'));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for(const name of order){if(hash(path.join(engine,name+'.js'))!==hash(path.join(out,name+'.js')))throw Error('Engine drift: '+name);}
for(const name of ['symengine.js','symengine.wasm'])if(hash(path.join(engine,name))!==hash(path.join(out,'vendor',name)))throw Error('WASM drift: '+name);
fs.writeFileSync(path.join(out,'engine-manifest-050.json'),JSON.stringify({release:'0.50',macOSBaseline:'0.50.0',bridgeOrder:order,wasmSha256:hash(path.join(engine,'symengine.wasm')),moduleHashes:Object.fromEntries(order.map(n=>[n,hash(path.join(engine,n+'.js'))]))},null,2)+'\n');
console.log('PASS Tensoria Web 0.50: '+order.length+' native mathematical modules and exact WASM copied.');
console.log('Static web distribution: '+out);
module.exports={out,engine,order};
