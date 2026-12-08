/* Tensoria 0.51h: EXPERIMENTAL Cartan moving-frame curvature backend.
 * Load after geometry-051g-experimental.js and before session.js.
 *
 * Frames are coframes E[a][mu] with theta^a=E[a][mu] dx^mu and constant
 * frame metric eta_ab. Matrix inverse F[mu][a] gives the dual frame e_a.
 * Works for orthonormal and constant null Gram matrices; NOT an NP spin
 * coefficient package. In particular, no complex-conjugation rules.
 *
 * Riemann sign convention matches Tensoria 0.51c:
 * R^a_bcd = e_c(Gamma^a_bd)-e_d(Gamma^a_bc)
 *           + Gamma^a_ec Gamma^e_bd-Gamma^a_ed Gamma^e_bc
 *           - C^e_cd Gamma^a_be .
 *
 * This overlay does not alter existing coordinate Ricci/Christoffel commands.
 */
(function(root){
'use strict';
const Base=root.TensorKernel;
const LIMIT=20000, SIMPLIFY_LIMIT=2200;
const strictZero=x=>x==='0'||x==='0.0'||x==='(0)'||x==='-0';
class CartanFrames051h extends Base {
  reset(){super.reset();this._cartan051h=null;}
  defineMetric(...args){
    const value=super.defineMetric(...args);
    this._cartan051h=null;
    return value;
  }
  _f051h(){
    if(!this._cartan051h)throw Error('Define a coframe first using cartan_define051h(E,eta).');
    return this._cartan051h;
  }
  _budget051h(text,label='expression'){
    const v=String(text),f=this._cartan051h;
    if(f)f.stats.maxChars=Math.max(f.stats.maxChars,v.length);
    if(v.length>LIMIT)throw Error('Cartan '+label+' exceeded '+LIMIT+' characters; stop before requesting another large WASM expression.');
    return v;
  }
  _sum051h(terms){
    const counts=new Map();
    for(const [x,n] of terms){
      if(!n||strictZero(x))continue;
      const v=String(x);
      counts.set(v,(counts.get(v)||0)+n);
    }
    const nonzero=[...counts].filter(([,n])=>n);
    if(!nonzero.length)return '0';
    if(nonzero.length===1&&nonzero[0][1]===1)return nonzero[0][0];
    return this._budget051h(nonzero.map(([v,n])=>
      (n<0?'-':'+')+(Math.abs(n)===1?'':'('+Math.abs(n)+')*')+'('+v+')'
    ).join('').replace(/^\+/,''),'sum');
  }
  _mul051h(...args){
    const vals=args.map(String);
    if(vals.some(strictZero))return '0';
    const factors=vals.filter(x=>x!=='1'&&x!=='(1)');
    if(!factors.length)return '1';
    if(factors.length===1)return factors[0];
    return this._budget051h(factors.map(v=>'('+v+')').join('*'),'product');
  }
  _simp051h(input){
    const text=this._budget051h(input);
    if(strictZero(text)||text==='1')return text;
    const f=this._cartan051h;
    if(!f||text.length>SIMPLIFY_LIMIT)return text;
    if(f.simplified.has(text)){f.stats.simplificationHits++;return f.simplified.get(text);}
    let best=text;
    for(const op of ['simplify','factor']){
      try{
        const v=this.call(op,best);
        f.stats.casCalls++;
        if(v.length<best.length)best=v;
      }catch(e){
        if((typeof WebAssembly!=='undefined'&&e instanceof WebAssembly.RuntimeError)||
          /out of bounds|out of memory/i.test(String(e)))throw e;
        // Optional factoring is allowed to decline an expression.
      }
    }
    if(f.simplified.size<1024)f.simplified.set(text,best);
    return best;
  }
  _d051h(expression,coordinate){
    const f=this._f051h(),expr=String(expression);
    if(strictZero(expr))return '0';
    const key=coordinate+'\u0000'+expr;
    if(f.derivatives.has(key)){f.stats.derivativeHits++;return f.derivatives.get(key);}
    if(!new RegExp('(?:^|[^A-Za-z0-9_])'+coordinate+'(?:$|[^A-Za-z0-9_])').test(expr)
       && !/\bTWJET\d+\b/.test(expr))return '0';
    if(expr.length>7000)throw Error('Cartan derivative input exceeds 7000 characters.');
    const derived=/\bTWJET\d+\b/.test(expr)?
      this.derivative(expr,coordinate):this.call('differentiate',expr,coordinate);
    const result=this._simp051h(derived);
    f.stats.derivatives++;
    if(f.derivatives.size<2048&&key.length<10000&&result.length<10000)f.derivatives.set(key,result);
    return result;
  }
  _minorDet051h(matrix){
    const n=matrix.length;
    if(n===0)return '1';
    if(n===1)return matrix[0][0];
    const row=matrix.reduce((best,r,i)=>{
      const count=r.filter(x=>!strictZero(x)).length;
      return count<matrix[best].filter(x=>!strictZero(x)).length?i:best;
    },0);
    const items=[];
    for(let j=0;j<n;j++){
      const v=matrix[row][j];
      if(strictZero(v))continue;
      const minor=matrix.filter((_,i)=>i!==row).map(r=>r.filter((_,i)=>i!==j));
      items.push([this._mul051h(v,this._minorDet051h(minor)),(row+j)%2?-1:1]);
    }
    return this._sum051h(items);
  }
  _inverse051h(matrix){
    const n=matrix.length,dual=Array.from({length:n},()=>Array(n).fill('0'));
    // Bipartite graph: frame rows and coordinate columns need not have the
    // same numeric labels. This handles Carter's (t,phi) 2x2 block.
    const usedR=new Set(),usedC=new Set(),parts=[];
    for(let start=0;start<n;start++){
      if(usedR.has(start))continue;
      const rows=[],cols=[],queue=[['r',start]];
      usedR.add(start);
      for(let q=0;q<queue.length;q++){
        const [kind,i]=queue[q];
        if(kind==='r'){
          rows.push(i);
          for(let j=0;j<n;j++)if(!strictZero(matrix[i][j])&&!usedC.has(j)){
            usedC.add(j);queue.push(['c',j]);
          }
        }else{
          cols.push(i);
          for(let j=0;j<n;j++)if(!strictZero(matrix[j][i])&&!usedR.has(j)){
            usedR.add(j);queue.push(['r',j]);
          }
        }
      }
      if(rows.length!==cols.length)throw Error('Coframe has a structurally singular block (unmatched rows/columns).');
      rows.sort((a,b)=>a-b);cols.sort((a,b)=>a-b);parts.push({rows,cols});
    }
    for(const {rows,cols} of parts){
      const sub=rows.map(a=>cols.map(mu=>matrix[a][mu]));
      const size=sub.length;
      const det=this._simp051h(this._minorDet051h(sub));
      if(strictZero(det))throw Error('Coframe is singular.');
      if(this._cartan051h && !/^[+-]?(?:\d+)(?:\/(?:\d+))?$/.test(det))
        this._cartan051h.conditions.add(det);
      for(let i=0;i<size;i++)for(let j=0;j<size;j++){
        // (E^-1)[col_i,row_j] = Cofactor(E)[row_j,col_i]/det E.
        const minor=sub.filter((_,r)=>r!==j).map(row=>row.filter((_,c)=>c!==i));
        const cof=this._minorDet051h(minor);
        const signed=(i+j)%2?this._mul051h('-1',cof):cof;
        dual[cols[i]][rows[j]]=size===1?
          this._simp051h('1/('+det+')'):
          this._simp051h('('+signed+')/('+det+')');
      }
    }
    return {dual,parts};
  }
  _matrixInput051h(a){
    if(a.kind!=='list')throw Error('Frame and Gram entries must be arrays.');
    if(a.items.every(item=>item.kind!=='list'))
      return a.items.map(item=>this._scalarInput051h(item));
    if(!a.items.every(item=>item.kind==='list'))throw Error('Nested matrix rows must have equal shapes.');
    return a.items.map(row=>row.items.map(item=>this._scalarInput051h(item)));
  }
  _scalarInput051h(a){
    if(a.kind==='name'&&this.env?.has(a.value)){
      const v=this.env.get(a.value);
      return typeof v==='string'?v:this.astString(a);
    }
    // Preserve the original factored source rather than invoking eval/norm.
    // Function-valued coordinates declared through difalias still require
    // a separately certified jet-aware input path (not silently guessed).
    const value=this.astString(a);
    if(this.dependencies?.size&&[...this.dependencies.keys()].some(
      name=>new RegExp('\\b'+name+'\\s*\\(').test(value)))
      throw Error('Cartan 0.51h does not yet accept difalias functions in coframes. Use explicit coordinate expressions.');
    return value;
  }
  cartanDefine051h(E,gram,dualInput=null){
    if(!this.coordinates||!this.dimension)throw Error('Declare coordinates and dimension before defining a frame.');
    const n=this.dimension;
    if(!Array.isArray(E)||E.length!==n||E.some(r=>!Array.isArray(r)||r.length!==n))
      throw Error('Coframe must be a square dim x dim matrix, rows are frame indices.');
    const eta=gram.some(Array.isArray)?gram:
      gram.map((v,i)=>gram.map((_,j)=>i===j?v:'0'));
    if(eta.length!==n||eta.some(r=>!Array.isArray(r)||r.length!==n))
      throw Error('Frame Gram matrix must have dimension dim.');
    // eta must be constant in the selected coordinates; general constant
    // real null Gram matrices are supported.
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const v=String(eta[a][b]);
      if(this.coordinates.some(coord=>
        new RegExp('(?:^|[^A-Za-z0-9_])'+coord+'(?:$|[^A-Za-z0-9_])').test(v)))
        throw Error('Frame Gram metric must be coordinate-independent.');
      if(this._simp051h('('+eta[a][b]+')-('+eta[b][a]+')')!=='0'&&
        eta[a][b]!==eta[b][a])throw Error('Frame Gram matrix must be symmetric.');
    }
    const frame={
      E:E.map(r=>r.map(String)),eta:eta.map(r=>r.map(String)),
      dual:null,etaInv:null,parts:null,
      structure:new Map(),connection:new Map(),curvature:new Map(),
      ricci:new Map(),derivatives:new Map(),simplified:new Map(),
      stats:{derivatives:0,derivativeHits:0,casCalls:0,
        simplificationHits:0,structure:0,connection:0,curvature:0,ricci:0,
        maxChars:0},
      conditions:new Set(),dualExternal:Boolean(dualInput),dualVerified:!dualInput
    };
    // The frame becomes active only after initial matrix checks. Its caches
    // are independent of coordinate-geometry caches.
    const previous=this._cartan051h;this._cartan051h=frame;
    try{
      const gramInverse=this._inverse051h(frame.eta);
      frame.etaInv=gramInverse.dual;
      if(dualInput){
        if(!Array.isArray(dualInput)||dualInput.length!==n||
           dualInput.some(r=>!Array.isArray(r)||r.length!==n))
          throw Error('Supplied dual must be matrix F[coordinate][frame].');
        frame.dual=dualInput.map(r=>r.map(String));
      }else{
        const x=this._inverse051h(frame.E);
        frame.dual=x.dual;frame.parts=x.parts;
      }
      for(const condition of frame.conditions)this.activeConditions.add(condition);
      return 'Cartan frame defined ('+n+' dimensions; '+(dualInput?'supplied dual requires cartan_verify051h()':'dual computed algebraically')+')';
    }catch(e){this._cartan051h=previous;throw e;}
  }
  _verified051h(){
    const frame=this._f051h();
    if(!frame.dualVerified)
      throw Error('Supplied dual is not verified. Run cartan_verify051h() before curvature calculations.');
    return frame;
  }
  verifyCartan051h(){
    const f=this._f051h(),n=this.dimension;
    // Verify F E = I, and Gram symmetry, using the CAS without relying
    // on a single floating-point sample.
    for(let mu=0;mu<n;mu++)for(let nu=0;nu<n;nu++){
      const terms=[];
      for(let a=0;a<n;a++)terms.push([this._mul051h(f.dual[mu][a],f.E[a][nu]),1]);
      terms.push([mu===nu?'1':'0',-1]);
      const residual=this._sum051h(terms);
      if(this._simp051h(residual)!=='0')
        throw Error('Cannot verify the supplied frame dual at coordinate indices '+(mu+1)+','+(nu+1)+'.');
    }
    f.dualVerified=true;
    return 'Cartan dual verified exactly: F*E = Identity';
  }
  _C051h(a,b,c){
    if(b===c)return '0';
    if(b>c)return this._simp051h(this._mul051h('-1',this._C051h(a,c,b)));
    const f=this._verified051h(),key=a+','+b+','+c;
    if(f.structure.has(key))return f.structure.get(key);
    const terms=[],n=this.dimension;
    for(let mu=0;mu<n;mu++)for(let nu=mu+1;nu<n;nu++){
      const dMuNu=this._d051h(f.E[a][nu],this.coordinates[mu]);
      const dNuMu=this._d051h(f.E[a][mu],this.coordinates[nu]);
      const dx=this._sum051h([[dNuMu,1],[dMuNu,-1]]);
      if(strictZero(dx))continue;
      const wedge=this._sum051h([
        [this._mul051h(f.dual[mu][b],f.dual[nu][c]),1],
        [this._mul051h(f.dual[nu][b],f.dual[mu][c]),-1]
      ]);
      if(!strictZero(wedge))terms.push([this._mul051h(wedge,dx),1]);
    }
    const value=this._simp051h(this._sum051h(terms));
    f.structure.set(key,value);f.stats.structure++;
    return value;
  }
  _Clow051h(a,b,c){
    const f=this._verified051h(),terms=[];
    for(let e=0;e<this.dimension;e++)
      if(!strictZero(f.eta[a][e]))terms.push([
        this._mul051h(f.eta[a][e],this._C051h(e,b,c)),1
      ]);
    return this._simp051h(this._sum051h(terms));
  }
  _Gamma051h(a,b,c){
    const f=this._verified051h(),key=a+','+b+','+c;
    if(f.connection.has(key))return f.connection.get(key);
    const total=[];
    for(let e=0;e<this.dimension;e++){
      const inv=f.etaInv[a][e];
      if(strictZero(inv))continue;
      // Koszul formula for constant frame Gram eta:
      // 2 Gamma_{e b c}=C_{c e b}+C_{b e c}-C_{e b c}
      const val=this._sum051h([
        [this._Clow051h(c,e,b),1],
        [this._Clow051h(b,e,c),1],
        [this._Clow051h(e,b,c),-1]
      ]);
      if(!strictZero(val))total.push([this._mul051h(inv,val,'1/2'),1]);
    }
    const result=this._simp051h(this._sum051h(total));
    f.connection.set(key,result);f.stats.connection++;
    return result;
  }
  _eDiff051h(expr,c){
    const f=this._verified051h(),terms=[];
    for(let mu=0;mu<this.dimension;mu++){
      const dual=f.dual[mu][c];
      if(strictZero(dual))continue;
      const der=this._d051h(expr,this.coordinates[mu]);
      if(!strictZero(der))terms.push([this._mul051h(dual,der),1]);
    }
    return this._simp051h(this._sum051h(terms));
  }
  _R051h(a,b,c,d){
    if(c===d)return '0';
    if(c>d)return this._simp051h(this._mul051h('-1',this._R051h(a,b,d,c)));
    const f=this._verified051h(),key=[a,b,c,d].join(',');
    if(f.curvature.has(key))return f.curvature.get(key);
    const sum=[
      [this._eDiff051h(this._Gamma051h(a,b,d),c),1],
      [this._eDiff051h(this._Gamma051h(a,b,c),d),-1]
    ];
    for(let e=0;e<this.dimension;e++){
      sum.push([this._mul051h(this._Gamma051h(a,e,c),this._Gamma051h(e,b,d)),1]);
      sum.push([this._mul051h(this._Gamma051h(a,e,d),this._Gamma051h(e,b,c)),-1]);
      sum.push([this._mul051h(this._C051h(e,c,d),this._Gamma051h(a,b,e)),-1]);
    }
    const result=this._simp051h(this._sum051h(sum));
    f.curvature.set(key,result);f.stats.curvature++;
    return result;
  }
  _Ricci051h(a,b){
    if(a>b)[a,b]=[b,a];
    const f=this._verified051h(),key=a+','+b;
    if(f.ricci.has(key))return f.ricci.get(key);
    const terms=[];
    for(let c=0;c<this.dimension;c++)
      terms.push([this._R051h(c,a,c,b),1]);
    const out=this._simp051h(this._sum051h(terms));
    f.ricci.set(key,out);f.stats.ricci++;
    return out;
  }
  _Scalar051h(){
    const f=this._verified051h();
    if(f.scalar!==undefined)return f.scalar;
    const terms=[];
    for(let a=0;a<this.dimension;a++)for(let b=a;b<this.dimension;b++){
      const inv=f.etaInv[a][b];
      if(strictZero(inv))continue;
      const r=this._Ricci051h(a,b);
      if(strictZero(r))continue;
      terms.push([this._mul051h(a===b?'1':'2',inv,r),1]);
    }
    return f.scalar=this._simp051h(this._sum051h(terms));
  }
  _metricComponent051h(mu,nu){
    const f=this._verified051h(),terms=[];
    for(let a=0;a<this.dimension;a++)for(let b=0;b<this.dimension;b++){
      const eta=f.eta[a][b];
      if(strictZero(eta))continue;
      terms.push([this._mul051h(eta,f.E[a][mu],f.E[b][nu]),1]);
    }
    return this._simp051h(this._sum051h(terms));
  }
  _checkTorsion051h(a,b,c){
    return this._simp051h(this._sum051h([
      [this._C051h(a,b,c),-1],
      [this._Gamma051h(a,c,b),1],
      [this._Gamma051h(a,b,c),-1]
    ]));
  }
  _diagnostics051h(){
    const f=this._f051h(),s=f.stats;
    return 'Cartan 0.51h n='+this.dimension+', blocks='+
      (f.parts?JSON.stringify(f.parts):'provided dual')+
      ', dualVerified='+f.dualVerified+
      ', C='+s.structure+', Gamma='+s.connection+', Riemann='+s.curvature+
      ', Ricci='+s.ricci+', derivatives='+s.derivatives+
      ', derivativeHits='+s.derivativeHits+', CAS='+s.casCalls+
      ', simplifyHits='+s.simplificationHits+', maxChars='+s.maxChars;
  }
  eval(ast){
    if(ast?.kind!=='call')return super.eval(ast);
    const name=ast.name;
    if(name.startsWith('cartan_') && name!=='cartan_define051h' && this._cartan051h)
      for(const condition of this._cartan051h.conditions)this.activeConditions.add(condition);
    if(name==='cartan_define051h'){
      if(ast.args.length<2||ast.args.length>3)
        throw Error('Use cartan_define051h(coframe, Gram[, dual]).');
      const E=this._matrixInput051h(ast.args[0]);
      const eta=this._matrixInput051h(ast.args[1]);
      const dual=ast.args.length===3?this._matrixInput051h(ast.args[2]):null;
      return this.cartanDefine051h(E,eta,dual);
    }
    if(name==='cartan_verify051h'){
      if(ast.args.length)throw Error('Use cartan_verify051h().');
      return this.verifyCartan051h();
    }
    if(name==='cartan_stats051h'){
      if(ast.args.length)throw Error('Use cartan_stats051h().');
      return this._diagnostics051h();
    }
    const operations={
      cartan_structure051h:[3,(a,b,c)=>this._C051h(a,b,c)],
      cartan_connection051h:[3,(a,b,c)=>this._Gamma051h(a,b,c)],
      cartan_riemann051h:[4,(a,b,c,d)=>this._R051h(a,b,c,d)],
      cartan_ricci051h:[2,(a,b)=>this._Ricci051h(a,b)],
      cartan_metric051h:[2,(mu,nu)=>this._metricComponent051h(mu,nu)],
      cartan_torsioncheck051h:[3,(a,b,c)=>this._checkTorsion051h(a,b,c)]
    };
    if(name==='cartan_scalar051h'){
      if(ast.args.length)throw Error('Use cartan_scalar051h().');
      return this._Scalar051h();
    }
    if(!(name in operations))return super.eval(ast);
    const [arity,fn]=operations[name];
    if(ast.args.length!==arity)throw Error(name+' expects '+arity+' integer indices.');
    const numbers=ast.args.map(x=>Number(this.scalar(super.eval(x)))-1);
    if(numbers.some(x=>!Number.isInteger(x)||x<0||x>=this.dimension))
      throw Error('Cartan indices must be between 1 and dim.');
    return fn(...numbers);
  }
}
root.TensorKernel=CartanFrames051h;
})(globalThis);
