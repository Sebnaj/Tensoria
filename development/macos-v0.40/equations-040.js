/* Tensoria v0.40: bounded general square linear-system solver.
 * Existing single-equation solve/isolate remain delegated to v0.39.
 * dsolve currently covers autonomous affine first-order ODEs.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel;
class Equations040 extends Parent {
 eval(ast){
  if(ast.kind==='call'&&ast.name==='dsolve')return this.dsolve040(ast);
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
 dsolve040(ast){
  if(ast.args.length!==2&&ast.args.length!==3)throw Error('Use dsolve(equation, y(t)[, y(t0)=value]).');
  const [eqArg,fnArg,icArg]=ast.args;
  if(fnArg.kind!=='call'||fnArg.args.length!==1||fnArg.args[0].kind!=='name')throw Error('dsolve requires a function y(t).');
  const name=fnArg.name,x=fnArg.args[0].value;
  if(this.env.has('C1'))throw Error('C1 is already assigned; restart or clear it before dsolve.');
  const y=this.jet(name,[x]),yp=this.jet(name,[x],[1]),ypp=this.jet(name,[x],[2]);
  const eq=super.eval(eqArg);
  if(!this.isEquation(eq))throw Error('dsolve requires an equation.');
  const residual=this.rational('('+eq.lhs+')-('+eq.rhs+')');
  if(this.containsDeep(residual,ypp)){
   if(icArg&&(!Array.isArray(icArg.items)||icArg.kind!=='list'||icArg.items.length!==2))throw Error('Second-order initial conditions require [y(t0)=a,diff(y(t),t)=b] at t0=0; general initial points are not yet supported.');
   if(this.env.has('C2'))throw Error('C2 is already assigned.');
   const c2=this.rational(this.call('differentiate',residual,ypp));
   const rem=this.rational(this.substitute(residual,ypp,'0'));
   if(c2==='0'||this.containsDeep(c2,y)||this.containsDeep(c2,yp)||this.containsDeep(c2,x))throw Error('Unsupported second-order leading coefficient.');
   if(this.containsDeep(rem,y)||this.containsDeep(rem,yp)||this.containsDeep(rem,x))throw Error('Second-order dsolve supports constant acceleration only.');
   const accel=this.rational('-('+rem+')/('+c2+')');
   let solution=this.rational('C1+C2*('+x+')+('+accel+')*('+x+')^2/2');
   if(icArg){
    // Initial conditions at zero only. The two independent conditions
    // uniquely determine the integration constants.
    const conditions=icArg.items;
    const first=conditions[0],second=conditions[1];
    if(first.kind!=='binary'||first.op!=='='||first.a.kind!=='call'||first.a.name!==name||first.a.args.length!==1||
       this.scalar(super.eval(first.a.args[0]))!=='0')throw Error('First condition must be y(0)=a.');
    if(second.kind!=='binary'||second.op!=='='||second.a.kind!=='call'||second.a.name!=='diff'||second.a.args.length!==2||
       second.a.args[0].kind!=='call'||second.a.args[0].name!==name||
       this.scalar(super.eval(second.a.args[0].args[0]))!=='0'||second.a.args[1].kind!=='name'||second.a.args[1].value!==x)
       throw Error('Second condition must be diff(y(0),t)=b.');
    const y0=this.scalar(super.eval(first.b)),v0=this.scalar(super.eval(second.b));
    if(this.containsDeep(y0,x)||this.containsDeep(v0,x))throw Error('Initial values must not depend on '+x+'.');
    solution=this.rational('('+y0+')+('+v0+')*('+x+')+('+accel+')*('+x+')^2/2');
   }
   const residualCheck=this.rational(this.substituteMany(residual,new Map([[ypp,this.derivative(this.derivative(solution,x),x)],[yp,this.derivative(solution,x)],[y,solution]])));
   if(residualCheck!=='0')throw Error('Second-order dsolve verification failed.');
   if(!/^[+\\-\\d.()/* ]+$/.test(c2))this.activeConditions.add(c2);
   return this.equation(y,solution,[...this.activeConditions]);
  }
  const coef=this.rational(this.call('differentiate',residual,yp));
  if(coef==='0'||this.containsDeep(coef,y)||this.containsDeep(coef,x))throw Error('dsolve currently supports autonomous first-order affine ODEs.');
  const rest=this.rational(this.substitute(residual,yp,'0'));
  // Separable nonlinear family y' = k*y^2, k constant.
  // Include the equilibrium branch y=0, lost by division by y^2.
  if(this.containsDeep(this.rational(this.call('differentiate',rest,y)),y)){
   if(icArg)throw Error('Initial conditions for nonlinear separable ODEs are not yet supported.');
   if(this.containsDeep(coef,x)||this.containsDeep(coef,y))throw Error('Nonconstant leading coefficient is not supported for separable ODEs.');
   const q=this.rational('('+this.call('differentiate',this.call('differentiate',rest,y),y)+')/2');
   if(q==='0'||this.containsDeep(q,x)||this.containsDeep(q,y))throw Error('Unsupported nonlinear separable equation.');
   const remainder=this.rational('('+rest+')-('+q+')*('+y+')^2');
   if(remainder!=='0')throw Error('Only the pure quadratic separable family y prime = k*y^2 is supported.');
   const k=this.rational('-('+q+')/('+coef+')');
   if(k==='0')throw Error('Quadratic coefficient is zero; use the affine solver.');
   const nonzero=this.rational('-1/(('+k+')*('+x+')+C1)');
   const branches=['0',nonzero];
   for(const candidate of branches){
    const derivative=this.derivative(candidate,x);
    const check=this.rational(this.substituteMany(residual,new Map([[yp,derivative],[y,candidate]])));
    if(check!=='0')throw Error('Nonlinear separable branch could not be verified: '+this.text(check));
   }
   const nonzeroConditions=[...this.activeConditions,'('+k+')*('+x+')+C1'];
   return branches.map((candidate,i)=>this.equation(y,candidate,i?nonzeroConditions:[...this.activeConditions]));
  }
  const ycoef=this.rational(this.call('differentiate',rest,y));
  const constant=this.rational(this.substitute(rest,y,'0'));
  if(this.containsDeep(ycoef,y)||this.containsDeep(ycoef,x)||this.containsDeep(constant,y))throw Error('dsolve: non-affine dependence or variable coefficient of y is not supported.');
  if(this.rational('('+rest+')-(('+ycoef+')*('+y+')+('+constant+'))')!=='0')throw Error('dsolve: equation is not affine.');
  const a=this.rational('-('+ycoef+')/('+coef+')');
  const b=this.rational('-('+constant+')/('+coef+')');
  if(this.containsDeep(a,x))throw Error('dsolve: variable coefficient of y is not yet supported.');
  let solution;
  if(a==='0'){
   // Exact integration of polynomial forcing, bounded to degree <= 3.
   // Reconstruct the polynomial from its derivatives at x=0, then verify.
   const coeffs=[],factorials=[1,1,2,6];
   let derivative=b;
   for(let degree=0;degree<=3;degree++){
    coeffs.push(this.rational(this.substitute(derivative,x,'0')));
    derivative=this.derivative(derivative,x);
   }
   if(derivative!=='0')throw Error('dsolve: nonpolynomial forcing or polynomial degree above 3 is not supported.');
   const reconstruction=this.rational('('+b+')-('+coeffs.map((c,i)=>'('+c+')*('+x+')^'+i+'/'+factorials[i]).join('+')+')');
   if(reconstruction!=='0')throw Error('dsolve: forcing polynomial reconstruction failed.');
   solution=this.rational('C1+('+coeffs.map((c,i)=>'('+c+')*('+x+')^'+(i+1)+'/'+(factorials[i]*(i+1))).join('+')+')');
  }else{
   if(this.containsDeep(b,x))throw Error('dsolve: nonconstant forcing with nonzero y coefficient is not yet supported.');
   if(!/^[+\-\d.()/* ]+$/.test(a))this.activeConditions.add(a);
   solution=this.rational('C1*exp(('+a+')*('+x+'))-('+b+')/('+a+')');
  }
  let finalSolution=solution;
  if(icArg){
   if(icArg.kind!=='binary'||icArg.op!=='='||icArg.a.kind!=='call'||icArg.a.name!==name||icArg.a.args.length!==1)throw Error('Initial condition must be y(t0)=value.');
   const t0=this.scalar(super.eval(icArg.a.args[0])),v=this.scalar(super.eval(icArg.b));
   if(this.containsDeep(t0,x)||this.containsDeep(v,x))throw Error('Initial condition must specify a fixed independent-variable value.');
   const at0=this.rational(this.substitute(solution,x,t0));
   const coefficient=this.rational(this.call('differentiate',at0,'C1'));
   const offset=this.rational(this.substitute(at0,'C1','0'));
   if(coefficient==='0')throw Error('Initial condition does not determine C1.');
   const c1=this.rational('(('+v+')-('+offset+'))/('+coefficient+')');
   finalSolution=this.rational(this.substitute(solution,'C1',c1));
  }
  const derivative=this.derivative(finalSolution,x);
  const check=this.rational(this.substituteMany(residual,new Map([[yp,derivative],[y,finalSolution]])));
  if(check!=='0')throw Error('dsolve: symbolic verification failed (residual '+this.text(check)+').');
  if(!/^[+\-\d.()/* ]+$/.test(coef))this.activeConditions.add(coef);
  return this.equation(y,finalSolution,[...this.activeConditions]);
 }

}
root.TensorKernel=Equations040;
})(globalThis);
