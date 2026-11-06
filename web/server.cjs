// Local-only static server. No packages, uploads, network calls or Python.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=fs.realpathSync(path.join(__dirname,'dist'));
const port=Number(process.env.TENSOR_PORT||8765);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('TENSOR_PORT must be between 1024 and 65535.');
const host='127.0.0.1:'+port,url='http://'+host+'/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{
 if(req.headers.host!==host){res.writeHead(403);return res.end('Use '+url);}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
 let file;try{const raw=decodeURIComponent(req.url.split('?')[0]);file=fs.realpathSync(path.join(root,raw==='/'?'index.html':raw));if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error();}catch{res.writeHead(404);return res.end('Not found');}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
 if(req.method==='HEAD')return res.end();const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port '+port+' is already in use. Close the earlier Tensoria Web server, or set TENSOR_PORT to another port.':e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{console.log('Tensoria Web preview: '+url+'\nKeep this Terminal open. Press Control+C to stop.\nNo internet required after setup. Export JSON to back up your worksheet.');if(process.platform==='darwin'&&!process.argv.includes('--no-open')){const child=spawn('/usr/bin/open',[url],{stdio:'ignore'});child.on('error',()=>console.log('Open '+url+' in your browser.'));}});
process.on('SIGINT',()=>server.close());
