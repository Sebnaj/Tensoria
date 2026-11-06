const {spawnSync}=require('node:child_process');
for(const file of ['test.cjs','test-dependencies.cjs','test-equations.cjs','test-collect.cjs','test-history.cjs','test-tensors.cjs','test-session.cjs','test-v08.cjs','test-workflow.cjs','test-server.cjs']){
 const result=spawnSync(process.execPath,[file],{cwd:__dirname,encoding:'utf8'});
 if(result.status!==0){process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');process.exit(result.status||1);}
 console.log(file+': '+result.stdout.trim().split('\n').at(-1));
}
