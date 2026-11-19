/* Tensoria v0.46 candidate — additive engine fixes; do not alter curvature algorithms. */
(function(root){
'use strict';
const Parent=root.TensorKernel;
const parse=root.parseTensor;
const coordinateCommands=new Set(['ricci','einstein','christoffel','riemann','weyl']);
const greek={phi:'\\phi',theta:'\\theta',lambda:'\\lambda',rho:'\\rho',psi:'\\psi',tau:'\\tau',sigma:'\\sigma',Phi:'\\Phi',Theta:'\\Theta'};

// Mathematical equivalence, not a replacement for rational normalization.
// Only change the representation of a completed result; all internal rational
// cancellation / factorization still uses the tested v0.45 normal form.
function cosineSquare(a){return a?.kind==='binary'&&a.op==='^'&&a.b?.kind==='number'&&String(a.b.value)==='2'&&a.a?.kind==='call'&&a.a.name==='cos'&&a.a.args.length===1?a.a.args[0]:null;}
function minusCosineSquare(a){
 if(a?.kind==='unary'&&a.op==='-')return cosineSquare(a.a);
 if(a?.kind==='binary'&&a.op==='*'){
  if(a.a?.kind==='number'&&String(a.a.value)==='-1')return cosineSquare(a.b);
  if(a.b?.kind==='number'&&String(a.b.value)==='-1')return cosineSquare(a.a);
 }
 return null;
}
function one(a){return a?.kind==='number'&&String(a.value)==='1';}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function walk(a){
 if(!a||typeof a!=='object')return a;
 if(a.kind==='binary'){
  const l=walk(a.a),r=walk(a.b);
  const cosR=cosineSquare(r),cosL=cosineSquare(l);
  let argument=null,negated=false;
  if(a.op==='-'&&one(l)&&cosR)argument=cosR;
  else if(a.op==='-'&&cosL&&one(r)){argument=cosL;negated=true;}
  else if(a.op==='+'&&one(l)&&minusCosineSquare(r))argument=minusCosineSquare(r);
  else if(a.op==='+'&&one(r)&&minusCosineSquare(l))argument=minusCosineSquare(l);
  if(argument){const squared={kind:'binary',op:'^',a:{kind:'call',name:'sin',args:[argument]},b:{kind:'number',value:'2'}};
    return negated?{kind:'unary',op:'-',a:squared}:squared;
  }
  return {...a,a:l,b:r};
 }
 if(a.kind==='unary')return {...a,a:walk(a.a)};
 if(a.kind==='call')return {...a,args:a.args.map(walk)};
 return a;
}
function isChanged(a,b){return !same(a,b);}

class Release046 extends Parent {
 // Coordinate names are resolved only inside geometric component calls.
 // Other user symbols remain unchanged (especially function dependencies).
 eval(ast){
  if(ast?.kind==='call'&&coordinateCommands.has(ast.name)&&ast.args?.length){
   const coordinates=this.coordinates;
   if(Array.isArray(coordinates)){
    const args=ast.args.map(arg=>{
     if(arg?.kind!=='name')return arg;
     const offset=coordinates.indexOf(arg.value);
     return offset<0?arg:{kind:'number',value:String(offset+1)};
    });
    return super.eval({...ast,args});
   }
  }
  return super.eval(ast);
 }
 preferredTrigExpression(value){
  if(typeof value!=='string'||value.length>16000||!value.includes('cos(')||!value.includes('1'))return value;
  try{
   const before=parse(value),after=walk(before);
   return isChanged(before,after)?this.astString(after):value;
  }catch{return value;}
 }
 text(value){
  if(typeof value==='string')return super.text(this.preferredTrigExpression(value));
  return super.text(value);
 }
 tex(value){
  const normalized=typeof value==='string'?this.preferredTrigExpression(value):value;
  let latex=super.tex(normalized);
  // Geodesic symbols remain machine-readable in the calculation state.
  // Only their LaTeX representation is mapped to affine derivatives.
  if(typeof value==='string'&&Array.isArray(this.coordinates)&&/\b(?:acc|v)_/.test(value)){
   latex=latex.replace(/\b(acc|v)\\_([A-Za-z][A-Za-z0-9_]*)\b/g,(match,kind,coordinate)=>{
    if(!this.coordinates.includes(coordinate))return match;
    const variable=greek[coordinate]||coordinate;
    return kind==='acc'
      ?'\\frac{d^{2}'+variable+'}{d\\lambda^{2}}'
      :'\\frac{d'+variable+'}{d\\lambda}';
   });
  }
  return latex;
 }
}
root.TensorKernel=Release046;
})(globalThis);
