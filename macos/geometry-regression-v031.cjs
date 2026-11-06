'use strict';
// Geometric regression fixtures, each describes exactly which property is checked.
// A metric-loading test is not a proof that its field equations hold.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const bridge=path.join(__dirname,'TensorWorksheetMac/Resources/Engine/bridge.cjs');
function run(source,presets=[],timeout=90000){return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[bridge]);let buffer='';let done=false;
  const timer=setTimeout(()=>finish(Error('Timeout evaluating geometry')),timeout);
  function finish(err,result){if(done)return;done=true;clearTimeout(timer);p.kill();err?reject(err):resolve(result);}
  p.on('error',finish);p.stdout.on('data',chunk=>{buffer+=chunk;let n;while((n=buffer.indexOf('\n'))>=0){let row;try{row=JSON.parse(buffer.slice(0,n));}catch(e){return finish(e);}buffer=buffer.slice(n+1);if(row.type==='ready')p.stdin.write(JSON.stringify({id:'case',type:'runAll',cells:[{id:'a',source}],presets})+'\n');if(row.id==='case')finish(null,row.outputs?.[0]);}});
});}
const metric=(name,coordinates,matrix,dependencies=[])=>({name,label:name,coordinates,metric:matrix,dependencies});
(async()=>{
  // Exact invariant of vacuum Schwarzschild.
  let r=await run('loadmetric(schwarzschild); scalar();');assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'0');console.log('PASS Schwarzschild R = 0');
  // A non-diagonal Kerr-form metric in Boyer-Lindquist coordinates. This test
  // checks metric loading and g_{t phi}; NOT Kerr curvature or Ricci=0.
  const kerr=metric('kerrform',['t','r','theta','phi'],
    '[[-(1-2*M*r/(r^2+a^2*cos(theta)^2)),0,0,-2*M*a*r*sin(theta)^2/(r^2+a^2*cos(theta)^2)],'+
    '[0,(r^2+a^2*cos(theta)^2)/(r^2-2*M*r+a^2),0,0],'+
    '[0,0,r^2+a^2*cos(theta)^2,0],'+
    '[-2*M*a*r*sin(theta)^2/(r^2+a^2*cos(theta)^2),0,0,(r^2+a^2+2*M*a^2*r*sin(theta)^2/(r^2+a^2*cos(theta)^2))*sin(theta)^2]]');
  r=await run('loadmetric(kerrform); g{_t _phi};',[kerr],110000);assert.ok(!r.error,r.error);assert.ok(r.results.at(-1).value.includes('M')&&r.results.at(-1).value.includes('a'));console.log('PASS Kerr-form off-diagonal g_{t phi} loaded (no curvature check)');
  // Vaidya outgoing Eddington-Finkelstein-style 2D (v,r) sector;
  // geometric loading only, not a 4D Einstein-equation validation.
  const vaidya=metric('vaidya2d',['v','r'],'[[-(1-2*m(v)/r),1],[1,0]]',[{name:'m',args:['v']}]);
  r=await run('loadmetric(vaidya2d); g{^1 ^1};',[vaidya]);assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'0');console.log('PASS Vaidya 2D null-sector inverse g^{vv}=0');
  // LTB (t,r) submetric, with arbitrary radial functions restricted to t,r.
  const ltb=metric('ltb2d',['t','r'],'[-1,Yr(t,r)^2/(1-K(r))]',[{name:'Yr',args:['t','r']},{name:'K',args:['r']}]);
  r=await run('loadmetric(ltb2d); g{_1 _1};',[ltb]);assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'-1');console.log('PASS LTB 2D sector metric entry');
  // Szekeres-class inhomogeneous 2D slice (t,z) with a symbolic scale.
  const sz=metric('szekeres2d',['t','z'],'[-1,H(t,z)^2]',[{name:'H',args:['t','z']}]);
  r=await run('loadmetric(szekeres2d); g{_1 _1};',[sz]);assert.ok(!r.error,r.error);assert.equal(r.results.at(-1).value,'-1');console.log('PASS Szekeres-style 2D sector metric entry (not full Szekeres)');
})().catch(e=>{console.error(e);process.exitCode=1});
