/* macOS v0.37 experimental: conservative symbolic equivalence diagnostics.
 * Zero residual is sufficient to verify equality in the supported scalar domain.
 * A nonzero residual NEVER asserts mathematical inequivalence.
 */
(function(root){
 'use strict';
 const Parent=root.TensorKernel;
 class Verification037 extends Parent {
  eval(ast){
   if(ast?.kind==='call'&&['verifyzero','verifyequivalent'].includes(ast.name)){
    const name=ast.name,expected=name==='verifyzero'?1:2;
    if(ast.args.length!==expected)throw Error(name+' expects '+expected+' scalar argument'+(expected===1?'':'s')+'.');
    const values=ast.args.map(arg=>this.scalar(super.eval(arg)));
    const difference=expected===1?values[0]:'('+values[0]+')-('+values[1]+')';
    const residual=this.rational(difference);
    if(residual==='0')return 'Verified: the scalar difference simplifies to zero.';
    return 'Not verified (nonzero simplified residual): '+residual;
   }
   return super.eval(ast);
  }
  run(source){
   const text=String(source).replace(/#[^\n]*/g,'');
   if(/\b(?:verifyzero|verifyequivalent)\s*(?:\{[^}]*\})?\s*:=/.test(text))
    throw Error('This mathematical verification operator name is reserved.');
   return super.run(source);
  }
 }
 root.TensorKernel=Verification037;
})(globalThis);
