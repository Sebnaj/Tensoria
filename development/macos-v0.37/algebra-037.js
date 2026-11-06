/* Tensoria v0.37 checkpoint 01 — opt-in algebraic-only simplify.
 * Does not modify existing simplify(expr), trigsimp(), normal() or cancel().
 * New syntax: simplify(expr,algebraic).
 */
(function(root){
 'use strict';
 const Parent=root.TensorKernel;
 class Algebra037 extends Parent{
  algebraicOnlySimplify(expr){
   const candidates=[this.norm(expr)];
   try{
    const rational=this.rational(expr);
    candidates.push(rational);
    const factored=this.betterFactor(rational);
    candidates.push(factored);
   }catch(error){
    // Identical to the bounded v0.36 simplifier's fallback:
    // preserve the original normalized expression when a transformation fails.
   }
   return candidates.sort((a,b)=>a.length-b.length)[0];
  }
  eval(ast){
   if(ast.kind==='call'&&ast.name==='simplify'&&ast.args.length===2){
    if(ast.args[1].kind!=='name'||ast.args[1].value!=='algebraic')
      throw Error('Use simplify(expr,algebraic) to disable optional trigonometric rewrites.');
    const value=this.eval(ast.args[0]);
    return this.mapValue(value,expr=>this.algebraicOnlySimplify(expr));
   }
   return super.eval(ast);
  }
 }
 root.TensorKernel=Algebra037;
})(globalThis);
