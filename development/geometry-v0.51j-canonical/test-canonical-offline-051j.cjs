'use strict';
/* v0.51j fast structural regression suite. No WASM or GitHub Actions.
 * Uses Tensoria's REAL production expression parser (kernel.js).
 * Run: node development/geometry-v0.51j-canonical/test-canonical-offline-051j.cjs
 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../../web/dist');
vm.runInThisContext(fs.readFileSync(path.join(base,'kernel.js'),'utf8'));
const Kernel=globalThis.TensorKernel;
class Mock {
 constructor(){
  this.geometry={matrix:[],inverse:[]};
  this.dimension=2;this._mode051i=false;this.conditions=[];
  this.cache={memo:new Map(),pending:new Set(),chars:0};
 }
 reset(){}
 astString(a){return Kernel.prototype.astString.call(this,a);}
 trackDenominators(ast){this.conditions.push(ast);}
 _state051i(){return this.cache;}
 _stats051i(){return 'offline';}
 _budget051i(s,label){if(s.length>18000)throw Error(label+': original expression budget');return s;}
 _sum051i(terms){
  const sums=new Map();
  for(const [v,weight] of terms)if(weight&&v!=='0')
   sums.set(String(v),(sums.get(String(v))||0)+weight);
  const s=[...sums].filter(([,n])=>n).map(([v,n])=>
   (n<0?'-':'+')+(Math.abs(n)>1?'('+Math.abs(n)+')*':'')+'('+v+')').join('');
  return s.replace(/^\+/,'')||'0';
 }
 _clean051i(s){return s;}
 call(op,expr){return String(expr);}
 eval(a){return a;}
 _ricciDirect051i(){return 'old direct';}
 _ricciTrace051i(){return 'old trace';}
 _gamma051i(){return '0';}
 _diff051i(){return '0';}
 _trace051i(){return '0';}
 _mul051i(...args){return args.includes('0')?'0':args.join('*');}
}
globalThis.TensorKernel=Mock;
require(path.join(__dirname,'canonical-051j-experimental.js'));
const K=globalThis.TensorKernel,k=new K();
k._mode051j=true;
const den='r^2+a^2*cos(theta)^2';
const terms=[['M/('+den+')',1],['r/('+den+')',1],['a/('+den+')',1]];
const raw=Mock.prototype._sum051i.call(k,terms);
const compact=k._sum051i(terms);
assert.ok(compact.length<raw.length, 'common denominator must shrink output');
assert.ok(compact.includes('cos(theta)'), 'factored geometric denominator must survive');
assert.ok(k.conditions.length>0, 'original domain restrictions must be preserved');
const cancelled=k._sum051i([['A/('+den+')',1],['A/('+den+')',-1]]);
assert.equal(cancelled,'0','exact duplicated rational terms cancel');
const untouched=k._sum051i([['A/B',1],['C/D',1]]);
assert.equal(untouched,'(A/B)+(C/D)','different denominators remain distinct');
const factor='r^2+a^2*cos(theta)^2';
const factorSum=k._sum051i([['('+factor+')*A',1],['('+factor+')*B',1]]);
const factorBaseline=Mock.prototype._sum051i.call(k,[['('+factor+')*A',1],['('+factor+')*B',1]]);
assert.ok(factorSum.length<factorBaseline.length,'common geometric factor should shrink symbolic sum');
assert.ok(factorSum.includes('cos(theta)'),'shared geometric factor retained');
const zero=k._sum051i([['0',1],['0',-1]]);
assert.equal(zero,'0');
const negative=k._sum051i([['-(A)/('+den+')',1],['A/('+den+')',1]]);
assert.equal(negative,'0','unary minus normalizes exact sign');
const expr=k._sum051i([['A*B/('+den+')',1],['B*A/('+den+')',-1]]);
assert.equal(expr,'0','commutative numerator factor order does not prevent cancellation');
// Guarantee that repeated denominator collection is attempted before the
// original 18k guard; this test stays within 30k pre-collection input.
const long='P'.repeat(160),large=Array.from({length:97},(_,i)=>
 [long+i+'/('+den+')',1]);
const largeInput=Mock.prototype._sum051i.call(k,large);
assert.ok(largeInput.length>18000 && largeInput.length<30000);
const reduced=k._sum051i(large);
assert.ok(reduced.length<18000,'shared denominator should rescue oversized raw sum');
const budget=k._sum051i([['x',1],['y',1]]);
assert.equal(budget,'(x)+(y)');
// Verify the shorter factor serializer preserves operator precedence
// under actual production parsing: subtraction, division, and exponentiation
// are not all associative.
const arithmetic=[
 '(a-b)-c','a-(b-c)','a/(b/c)','(a/b)/c','(a^b)^c','a^(b^c)',
 '(-a)^2','-a^2','a*(b-c)','(a+b)/c','a/(b+c)','a+b*c',
 '(a/b)*(b/c)','sin(a)^2+cos(a)^2'
];
const astValue=(ast,vars)=>{
 if(ast.kind==='number')return Number(ast.value);
 if(ast.kind==='name')return vars[ast.value];
 if(ast.kind==='unary')return ast.op==='-'?-astValue(ast.a,vars):astValue(ast.a,vars);
 if(ast.kind==='binary'){
  const x=astValue(ast.a,vars),y=astValue(ast.b,vars);
  return {'+':()=>x+y,'-':()=>x-y,'*':()=>x*y,'/':()=>x/y,
   '^':()=>Math.pow(x,y)}[ast.op]();
 }
 if(ast.kind==='call'){
  const f={sin:Math.sin,cos:Math.cos,sqrt:Math.sqrt}[ast.name];
  if(!f)throw Error('Unknown numeric test function '+ast.name);
  return f(...ast.args.map(arg=>astValue(arg,vars)));
 }
 throw Error('Unexpected test AST');
};
for(const expression of arithmetic){
 const original=globalThis.parseTensor(expression);
 const rendered=k._print051j(original);
 const reparsed=globalThis.parseTensor(rendered);
 for(const vars of [{a:1.4,b:2.1,c:3.2},{a:2.3,b:1.2,c:4.8}]){
  const before=astValue(original,vars),after=astValue(reparsed,vars);
  assert.ok(Math.abs(before-after)<1e-9,'Serializer changed '+expression+' into '+rendered);
 }
}
const fake=new K();
fake._mode051j=true;
assert.equal(fake._ricciDirect051i(0,0),'0','direct Ricci zero pruning');
assert.equal(fake._ricciTrace051i(0,0),'0','trace Ricci zero pruning');
assert.equal(fake._js051j().chunkedRicci,2);
const st=fake._state051i();st.memo.set('test','cached');
fake.eval({kind:'call',name:'geometry_mode051j',args:[{kind:'name',value:'off'}]});
assert.equal(st.memo.size,0,'switching algorithm invalidates dependent results');
assert.equal(fake._mode051j,false);
fake.eval({kind:'call',name:'geometry_mode051j',args:[{kind:'name',value:'on'}]});
assert.equal(fake._mode051i,true);
assert.throws(()=>fake.eval({kind:'call',name:'geometry_mode051j',args:[{kind:'name',value:'wrong'}]}),/geometry_mode051j/);
fake.reset();
assert.equal(fake._mode051j,false,'restart must disable experimental mode');
console.log('PASS v0.51j structural canonicalization: denominator grouping, domain tracking, exact signed cancellation, factor order, 18k guard rescue, Ricci chunks, cache isolation');
