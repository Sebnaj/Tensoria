'use strict';
// Native-source dispatch regression: avoid constructing a full rank-4 tensor
// when only a single indexed Riemann component was requested.
// This fast test uses a fake kernel and does NOT assert symbolic equivalence.
// The actual mathematical answer must still be checked with the real engine.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const filepath=path.join(__dirname,'.preview/TensorWorksheetMac/Resources/Engine/curvature.js');
const source=fs.readFileSync(filepath,'utf8');
const root={
 TensorKernel:class {
  metricData(){return null;}
  scalar(value){return value;}
  eval(ast){
   if(ast.kind==='number')return ast.value;
   return 'base-eval';
  }
  at(tensor,ix){return tensor[ix[0]];}
 }
};
vm.runInNewContext(source,{globalThis:root}, {filename:'curvature.js'});
const engine=new root.TensorKernel();
engine.dimension=4;
let individual=0,whole=0;
engine.riemann=(...indices)=>{individual++;return 'single:'+indices.join(',');};
engine.curvatureTensor=()=>{whole++;throw Error('Riemann full tensor materialized unexpectedly');};
const number=n=>({kind:'number',value:String(n)});
const component=[2,1,2,1].map(number);
const value=engine.eval({kind:'call',name:'riemann',args:component});
assert.equal(value,'single:1,0,1,0');
assert.equal(individual,1);
assert.equal(whole,0);
assert.throws(()=>engine.eval({kind:'call',name:'riemann',args:[number(5),number(1),number(2),number(1)]}),/indices 1 to dim/);
assert.equal(whole,0);
engine.curvatureTensor=name=>{whole++;return {data:name};};
const all=engine.eval({kind:'call',name:'riemann',args:[]});
assert.equal(all,'Riemann');
assert.equal(whole,1);
console.log('PASS v0.45: riemann(i,j,k,l) computes one component directly, validates indices, and riemann() retains full-tensor behavior.');
