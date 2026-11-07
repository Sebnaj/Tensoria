/* Tensoria macOS v0.38 checkpoint 01 — bounded rational common-factor improvement.
 * Conservative: only accept transformations proven identical by the existing
 * symbolic backend; never discard the original denominator-domain conditions.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class Algebra038 extends Parent {
  normalForm(expression){
    const original=super.normalForm(expression);
    if(typeof original!=='string'||original==='0'||original.length>6000)return original;
    const guard=this.algebraMaxCharacters||120000;
    try{
      // A second pass based on explicit common-factor extraction may reveal
      // cancellations missed by direct rational reduction.
      const factored=this.factorTerms(original);
      if(!factored||factored===original||factored.length>Math.min(12000,guard))return original;
      const candidate=this.rational(factored);
      if(!candidate||candidate.length>=original.length||candidate.length>guard)return original;
      // This is a strict equality check, not a heuristic print transformation.
      if(this.norm('('+candidate+')-('+original+')')!=='0')return original;
      return candidate;
    }catch{
      // The baseline expression is always preferred over a failed optimization.
      return original;
    }
  }
}
root.TensorKernel=Algebra038;
})(globalThis);
