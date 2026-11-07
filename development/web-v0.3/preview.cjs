'use strict';
const path=require('node:path'),{spawn}=require('node:child_process');
const {build}=require('./build.cjs');
const {target}=build();
const port=process.env.TENSOR_PORT||'8766';
const child=spawn(process.execPath,[path.join(target,'server.cjs')],{
 cwd:target,env:{...process.env,TENSOR_PORT:port},stdio:'inherit'
});
child.on('error',e=>{console.error(e.message);process.exitCode=1;});
child.on('exit',(code,signal)=>{if(code)process.exitCode=code;else if(signal&&!['SIGINT','SIGTERM'].includes(signal))process.exitCode=1;});
