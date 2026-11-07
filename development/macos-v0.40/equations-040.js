/* Tensoria v0.40: bounded general square linear-system solver.
 * Existing single-equation solve/isolate remain delegated to v0.39.
 * This module deliberately does not claim to implement dsolve.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class Equations040 extends Parent {
 eval(ast){
  if(ast.kind==='call'&&ast.name==='solve'&&ast.args.length===2&&ast.args[0].kind==='list'&&ast.args[1].kind==='list'){
   const targets=ast.args[1].items.map(a=>this.scalar(super.eval(a)));
   const equations=super.eval(ast.args[0]);
   const n=targets.length;
   if(n<1||n>6||equations.length!==n)throw Error('solve requires 1–6 equations and the same number of unknowns.');
   if(new Set(targets).size!==n||targets.some(t=>!/^[A-Za-z_]\w*$/.test(t)))throw Error('solve requires distinct symbolic targets.');
   const originalConditions=new Set(this.activeConditions);
   try{
    const exprs=equations.map(eq=>this.isEquation(eq)?this.norm('('+eq.lhs+')-('+eq.rhs+')'):this.scalar(eq));
    const matrix=[],constants=[];
    for(const expr of exprs){
     const row=targets.map(t=>this.rational(this.call('differentiate',expr,t)));
     if(row.some(c=>targets.some(t=>this.containsDeep(c,t))))throw Error('solve: system is not linear in selected targets.');
     const constant=this.rational(this.substituteMany(expr,new Map(targets.map(t=>[t,'0']))));
     if(targets.some(t=>this.containsDeep(constant,t)))throw Error('solve: constant term depends on targets.');
     const reconstructed=this.norm('('+expr+')-('+row.map((c,j)=>'('+c+')*('+targets[j]+')').join('+')+'+('+constant+'))');
     if(reconstructed!=='0')throw Error('solve: linear decomposition could not be verified.');
     matrix.push(row);constants.push(this.rational('-('+constant+')'));
    }
    // Fraction-free symbolic elimination is not guaranteed; record pivot
    // nonzero conditions rather than silently dividing by symbolic zero.
    for(let col=0;col<n;col++){
     let pivot=col;
     while(pivot<n&&matrix[pivot][col]==='0')pivot++;
     if(pivot===n)throw Error('solve: singular system; no unique solution on this branch.');
     if(pivot!==col){[matrix[pivot],matrix[col]]=[matrix[col],matrix[pivot]];[constants[pivot],constants[col]]=[constants[col],constants[pivot]];}
     const p=matrix[col][col];
     if(p==='0')throw Error('solve: zero pivot.');
     if(!/^[+\-\d.()/* ]+$/.test(p))this.activeConditions.add(p);
     for(let row=col+1;row<n;row++){
      const f=matrix[row][col];if(f==='0')continue;
      for(let k=col+1;k<n;k++)matrix[row][k]=this.rational('('+matrix[row][k]+')-('+f+')*('+matrix[col][k]+')/('+p+')');
      constants[row]=this.rational('('+constants[row]+')-('+f+')*('+constants[col]+')/('+p+')');
      matrix[row][col]='0';
     }
    }
    const solution=Array(n);
    for(let i=n-1;i>=0;i--){
     let rhs=constants[i];
     for(let j=i+1;j<n;j++)rhs=this.rational('('+rhs+')-('+matrix[i][j]+')*('+solution[j]+')');
     solution[i]=this.rational('('+rhs+')/('+matrix[i][i]+')');
    }
    // Verify every solution against every original equation before returning.
    const replacements=new Map(targets.map((t,i)=>[t,solution[i]]));
    for(const expr of exprs){
     const residual=this.rational(this.substituteMany(expr,replacements));
     if(residual!=='0')throw Error('solve: candidate solution could not be verified (residual '+this.text(residual)+').');
    }
    return targets.map((t,i)=>this.equation(t,solution[i],[...this.activeConditions]));
   }catch(error){this.activeConditions=originalConditions;throw error;}
  }
  return super.eval(ast);
 }
}
root.TensorKernel=Equations040;
})(globalThis);
