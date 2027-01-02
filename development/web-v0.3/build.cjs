'use strict';
// Isolated web v0.3 preview builder. Never writes to web/ or macos/.
const fs=require('node:fs'),path=require('node:path');
const here=__dirname;
function build(source=path.resolve(here,'../../web'),target=path.join(here,'.preview')){
 const from=path.resolve(source),to=path.resolve(target);
 if(from===to||to.startsWith(from+path.sep)||from.startsWith(to+path.sep))throw Error('Source and output must be separate directories.');
 const htmlPath=path.join(from,'dist','index.html');
 if(!fs.statSync(htmlPath).isFile())throw Error('Missing Tensoria Web baseline: '+htmlPath);
 if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
 fs.cpSync(from,to,{recursive:true,filter:p=>!['node_modules','.git','.preview'].includes(path.basename(p))});
 const dist=path.join(to,'dist');
 const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
 if(!html.includes('</head>')||!html.includes('</body>')||html.includes('v03-ui.js'))throw Error('Unexpected baseline HTML: refusing to patch');
 const inject='<link rel="stylesheet" href="v03-ui.css"><script defer src="v03-ui.js"></script><script defer src="v03-cell-navigator.js"></script><script defer src="v03-results.js"></script><script defer src="v03-science.js"></script><script defer src="v03-safety.js"></script>';
 const updated=html.replace('</head>',inject+'</head>')
   .replace('WEB · 0.2','WEB · 0.3 PREVIEW')
   .replace('<title>Tensoria Web — macOS v0.36 engine</title>','<title>Tensoria Web v0.3 Preview — macOS v0.36 engine</title>');
 fs.writeFileSync(path.join(dist,'index.html'),updated);
 for(const name of ['v03-ui.js','v03-ui.css','v03-cell-navigator.js','v03-results.js','v03-science.js','v03-safety.js'])fs.copyFileSync(path.join(here,name),path.join(dist,name));
 return {source:from,target:to,dist};
}
if(require.main===module){const result=build();console.log('Isolated Tensoria Web v0.3 preview created at '+result.target);}
module.exports={build};
