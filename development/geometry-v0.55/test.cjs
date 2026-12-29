'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../../web/dist');
const scripts=fs.readFileSync(path.join(dist,'worker.js'),'utf8').split('importScripts(')[1].split(');')[0].replaceAll("'","").split(',').slice(1);
for(const script of scripts)require(path.join(dist,script.trim()));
const kernel=new TensorKernel({});
const preset=DefaultMetrics.find(m=>m.name==='kerr');
const axes=preset.coordinates,I=[0,1,2,3];
const [S,D]=preset.associatedEquations.map(eq=>'('+eq.split('=').at(-1).trim()+')');
const u='sin(theta)^2';
const matrix=preset.metric.replaceAll('Sigma(r,theta)',S).replaceAll('Delta(r)',D).slice(2,-2).split('],[').map(row=>row.split(','));
kernel.dimension=4;kernel.coordinates=axes;kernel.dependencies=new Map(preset.dependencies.map(d=>[d.name,d.args]));
kernel.geometry={c:axes,matrix,conditions:[]};
const a=kernel.exact052();
assert(a);assert.equal(kernel.eval(parseTensor('RicciScalar()')),'0');
assert.deepEqual(kernel.curvatureTensor('Ricci').data.flat(),Array(16).fill('0'));
const mixed=kernel.curvatureTensor('Riemann');
const low=kernel.variance(mixed.data,mixed.variance,[false,false,false,false]);
assert.equal(low.flat(3).filter(x=>x!=='0').length,80);
function all(a){
 const out=[];
 for(const i of I)for(const j of I)for(const k of I)for(const l of I)
   out.push([i,j,k,l,a.low(i,j,k,l),a.mixed(i,j,k,l)]);
 return out;
}
const rows=all(a);
assert.equal(a.verify(),'1');
assert.match(a.format(a.mixed(1,2,1,2),'compact',[['Sigma',S]]),/Sigma/);
assert.equal(a.invariant('riccisquared'),'0');
assert.equal(a.invariant('kretschmann'),a.invariant('weylsquared'));
for(const [i,j,k,l,lower] of rows)assert.equal(a.weyl(i,j,k,l),lower);
const report=[];
function record(chart,Q,L){
 assert.equal(chart.verify(),'1');
 report.push({Q,L,K:chart.invariant('kretschmann'),C:chart.invariant('weylsquared'),RR:chart.invariant('riccisquared'),R:chart.scalar});
}
record(a,false,false);
for(const [i,j,k,l,d,b] of rows){
 assert.equal(mixed.data[i][j][k][l],b);
 assert.equal(low[i][j][k][l],d);
}
if(process.argv.includes('--json'))fs.writeFileSync('data.json',JSON.stringify(rows));
console.log('PASS Kerr preset after substitution: 512 components, Ricci, scalar');
for(const de of [false,true,2]){
 const d=de===2?"((r^2+a^2)*(1-L*r^2/3)-2*M*r+Q^2)":de?'((r^2+a^2)*(1-L*r^2/3)-2*M*r)':'(r^2+a^2-2*M*r+Q^2)',b=de?'(1+L*a^2*cos(theta)^2/3)':'1',A='(r^2+a^2)',xi=de?'(1+L*a^2/3)':'1';
 const y='a*'+u+'*('+d+'-'+b+'*'+A+')/('+S+'*'+xi+')';
 const m=[['(-'+d+'+'+b+'*a^2*'+u+')/'+S,0,0,y],[0,S+'/'+d,0,0],[0,0,S+'/'+b,0],[y,0,0,u+'*('+b+'*'+A+'^2-'+d+'*a^2*'+u+')/('+S+'*'+xi+'^2)']];
 kernel.geometry={c:axes,matrix:m,conditions:[]};
 const v=kernel.exact052();
 assert.equal(kernel.curvature(),de?'4*L':'0');
 assert.notEqual(kernel.R(1,1),'0');
 record(v,de!==true,!!de);
 assert.equal(all(v).length,256);
 console.log('PASS '+(de===2?'Kerr-Newman-de Sitter':de?'Kerr-de Sitter':'Kerr-Newman'));
}
kernel.geometry={c:axes,matrix:matrix.map(row=>row.map(x=>x.replaceAll('M','mass').replaceAll('a^','spin^').replaceAll('*a*','*spin*')))};
assert.equal(kernel.exact052().scalar,'0');
kernel.geometry={c:axes,matrix:matrix.map(row=>row.map(x=>x.replaceAll('M','M(r)')))};
assert.equal(kernel.exact052(),null);
kernel.geometry={diagonal:true};
assert.equal(kernel.exact052(),null);
console.log('PASS renamed parameters, unsupported functions and diagonal fallback');


if(process.argv.includes('--json'))fs.writeFileSync('invariants.json',JSON.stringify(report));
