'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path');
const args=process.argv.slice(2),stress=args.includes('--stress'),runs=stress?1:(Number(process.env.TENSORIA_RUNS)||3);
const locations=args.filter(x=>x!=='--stress');
if(locations.length!==2)throw Error('Usage: node benchmarks/compare-051c.cjs EXTRACTED_051B_DIR EXTRACTED_051C_DIR [--stress]');
const requested=(process.env.TENSORIA_SCENARIOS||'').split(',').filter(Boolean);
const suite=requested.length?requested:stress?['kerr_R','kerr_K']:['sphere','sphere_K','schwarz_R','schwarz_K','flrw_R','flrw_K','vaidya_K','rn_K','curved2_K','kerr_G','kerr_Rtt'];
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
for(const scenario of suite){
 const summaries=[];
 for(const directory of locations){const rows=[];let failure=null;
  for(let iteration=0;iteration<runs;iteration++){
   const timeLimit=stress?25000:35000;
   const cmd=spawnSync(process.execPath,['--max-old-space-size=512',path.join(__dirname,'scenario-051c.cjs'),path.resolve(directory),scenario],{encoding:'utf8',timeout:timeLimit,maxBuffer:1024*1024});
   if(cmd.error?.code==='ETIMEDOUT'||cmd.signal==='SIGTERM'){failure='TIMEOUT '+timeLimit+'ms';break;}
   if(cmd.status!==0){failure=(cmd.stderr||cmd.error?.message||'FAIL').slice(0,200);break;}
   try{rows.push(JSON.parse(cmd.stdout.trim()));}catch{failure='Unparseable result';break;}
  }
  summaries.push(failure?{directory,scenario,status:failure}:{directory,scenario,status:'completed',runs:rows.length,
   medianTotalMs:+median(rows.map(x=>x.totalMs)).toFixed(2),medianComputeMs:+median(rows.map(x=>x.calculationMs)).toFixed(2),
   medianExpandCalls:median(rows.map(x=>x.expandCalls)),medianRssMiB:median(rows.map(x=>x.rssMiB)),resultLength:rows[0].resultLength,resultStart:rows[0].resultStart});
 }
 console.log(JSON.stringify({scenario,summaries}));
}
