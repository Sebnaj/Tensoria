/* Tensoria tensor checks: metric raising/lowering is inherited from TensorKernel.
   Intrinsic pair symmetry declarations are verified, never merely assumed. */
(function(root){
const Parent=root.TensorKernel;
class VerifiedTensorKernel extends Parent {
  tensorName(ast){
    if(ast?.kind!=='name'||!(/^[A-Za-z][A-Za-z0-9_]*$/).test(ast.value))throw Error('Supply the unindexed tensor name, e.g. symmetry(T,1,2).');
    const name=ast.value;
    if(name==='g')return name;
    if(!this.tensors.has(name))throw Error('Define tensor '+name+' before checking or registering its symmetry.');
    return name;
  }
  integerArg(ast){const n=Number(this.scalar(this.eval(ast)));if(!Number.isInteger(n))throw Error('Tensor slot numbers must be integers.');return n-1;}
  confirmSymmetry(ast,kind,checkOnly=false){
    if(ast.args.length!==3)throw Error('Use '+kind+'(T,slot1,slot2), with slot numbers starting at 1.');
    const name=this.tensorName(ast.args[0]),i=this.integerArg(ast.args[1]),j=this.integerArg(ast.args[2]);
    if(name==='g'){
      this.metricData(false);
      if(i!==0||j!==1)throw Error('g has exactly two index positions: 1 and 2.');
      if(kind==='antisymmetry')throw Error('g is a symmetric metric, not an antisymmetric tensor.');
      return 'g: intrinsic metric symmetry g_{ab} = g_{ba} and g^{ab} = g^{ba} is guaranteed by the active metric.';
    }
    const t=this.tensors.get(name);
    const rank=t.variance.length;
    if(i<0||j<0||i>=rank||j>=rank||i===j)throw Error('Choose two distinct tensor slots between 1 and '+rank+'.');
    if(t.variance[i]!==t.variance[j])throw Error('Intrinsic symmetry slots must have matching variance (both upper or both lower).');
    const size=this.dimension**rank;
    if(size>4096)throw Error('Symmetry verification would require '+size+' components; declare symmetry only after reducing tensor size.');
    const failures=[];
    this.build(rank,ix=>{
      if(ix[i]>ix[j])return '0';
      const swapped=[...ix];[swapped[i],swapped[j]]=[swapped[j],swapped[i]];
      const a=this.at(t.data,ix),b=this.at(t.data,swapped);
      const delta=this.rational('('+a+')'+(kind==='symmetry'?'-':'+')+'('+b+')');
      if(delta!=='0'&&failures.length<5)failures.push({indices:ix.map(k=>k+1),delta});
      return '0';
    });
    if(failures.length){const f=failures[0];throw Error(name+' is not '+(kind==='symmetry'?'symmetric':'antisymmetric')+' in slots '+(i+1)+','+(j+1)+'. Component ('+f.indices.join(',')+') gives residual '+f.delta+'.');}
    if(!checkOnly){
      const entry={kind,slots:[i+1,j+1]};
      t.symmetries??=[];
      if(!t.symmetries.some(x=>x.kind===kind&&x.slots.join(',')===entry.slots.join(',')))t.symmetries.push(entry);
    }
    return name+': '+(checkOnly?'checked':'verified')+' '+(kind==='symmetry'?'symmetric':'antisymmetric')+' in slots '+(i+1)+','+(j+1)+' ('+size+' component positions checked)';
  }
  checkBianchi(ast){
    if(ast.args.length)throw Error('Use checkbianchi() after loading a metric.');
    this.metricData(false);
    // First algebraic Bianchi identity, not the differential (second) identity.
    // R^a_{bcd} + R^a_{cdb} + R^a_{dbc} = 0.
    const failures=[];
    this.build(4,([a,b,c,d])=>{
      if(failures.length>=5)return '0';
      const residual=this.rational('('+this.riemann(a,b,c,d)+')+('+this.riemann(a,c,d,b)+')+('+this.riemann(a,d,b,c)+')');
      if(residual!=='0')failures.push({ix:[a,b,c,d].map(x=>x+1),residual});
      return '0';
    });
    if(failures.length){const f=failures[0];throw Error('First Bianchi identity not verified at ('+f.ix.join(',')+'): '+f.residual+'.');}
    return 'First algebraic Bianchi identity verified on '+this.dimension**4+' component positions.';
  }
  // Apply verified pair symmetries to component reads. This is an exact
  // consequence of the componentwise verification; it is not a declaration
  // of unproved abstract identities.
  canonicalComponent(t, indices) {
    if (!t.symmetries?.length) return this.at(t.data, indices);
    const ix=[...indices];
    let sign=1;
    // Repeated application handles overlapping, consistent pair relations.
    // A bounded pass avoids cycles in malformed imported metadata.
    for (let pass=0; pass<t.symmetries.length*ix.length+1; pass++) {
      let changed=false;
      for (const sym of t.symmetries) {
        const [i,j]=sym.slots.map(k=>k-1);
        if (sym.kind==='antisymmetry' && ix[i]===ix[j]) return '0';
        if (ix[i]>ix[j]) {
          [ix[i],ix[j]]=[ix[j],ix[i]];
          if (sym.kind==='antisymmetry') sign=-sign;
          changed=true;
        }
      }
      if(!changed) break;
    }
    const value=this.at(t.data, ix);
    return sign<0 ? this.rational('-('+value+')') : value;
  }
  // Differential Bianchi: nabla_e R^a_{bcd} + nabla_c R^a_{bde}
  // + nabla_d R^a_{bec} = 0. All indices use the active Levi-Civita connection.
  checkBianchi2(ast){
    if(ast.args.length>1) throw Error('Use checkbianchi2() or checkbianchi2(maxPositions).');
    this.metricData(false);
    const total=this.dimension**5;
    const max=ast.args.length?Number(this.scalar(this.eval(ast.args[0]))):256;
    if(!Number.isInteger(max)||max<1||max>4096)throw Error('maxPositions must be an integer between 1 and 4096.');
    if(total>max) throw Error('Second Bianchi check needs '+total+' component positions; call checkbianchi2('+total+') to confirm the potentially expensive computation.');
    const h=this.geometry;
    const memo=new Map();
    const nabla=(a,b,c,d,e)=>{
      const key=[a,b,c,d,e].join(',');
      if(memo.has(key)) return memo.get(key);
      const terms=['('+this.derivative(this.riemann(a,b,c,d),h.c[e])+')'];
      for(let f=0;f<this.dimension;f++){
        terms.push('+('+this.G(a,f,e)+')*('+this.riemann(f,b,c,d)+')');
        terms.push('-('+this.G(f,b,e)+')*('+this.riemann(a,f,c,d)+')');
        terms.push('-('+this.G(f,c,e)+')*('+this.riemann(a,b,f,d)+')');
        terms.push('-('+this.G(f,d,e)+')*('+this.riemann(a,b,c,f)+')');
      }
      const result=this.rational(terms.join(''));
      memo.set(key,result);
      return result;
    };
    const failures=[];
    this.build(5,([a,b,c,d,e])=>{
      if(failures.length) return '0';
      if(c===d||d===e||c===e) return '0';
      // A cyclic orbit need only be checked once.
      if(c>Math.min(c,d,e)) return '0';
      const residual=this.rational('('+nabla(a,b,c,d,e)+')+('+nabla(a,b,d,e,c)+')+('+nabla(a,b,e,c,d)+')');
      if(residual!=='0') failures.push({indices:[a,b,c,d,e].map(x=>x+1),residual});
      return '0';
    });
    if(failures.length){const f=failures[0];throw Error('Second Bianchi identity not verified at ('+f.indices.join(',')+'): '+f.residual+'.');}
    return 'Second differential Bianchi identity verified ('+total+' positions, Levi-Civita connection).';
  }
  reference(name,spec){
    const t=this.tensors.get(name);
    if(t?.symmetries?.length){
      const parsed=this.slots(spec);
      if(!parsed.deriv.length&&!parsed.groups.length&&parsed.slots.length===t.variance.length&&
         parsed.slots.every((slot,i)=>slot.fixed!==undefined&&slot.up===t.variance[i])){
        return this.canonicalComponent(t,parsed.slots.map(slot=>slot.fixed));
      }
    }
    return super.reference(name,spec);
  }
  eval(ast){
    // Evaluate each operand in its own contraction scope. Dummy indices used
    // inside separate operands are gone before their free indices are combined.
    // A bare, invalid triple occurrence remains an error in ordinary products.
    if(ast.kind==='call'&&ast.name==='tensorproduct'){
      if(ast.args.length<2)throw Error('Use tensorproduct(expression1,expression2[, ...]).');
      const factors=ast.args.map(node=>{
        const value=this.eval(node);
        return this.indexed(value)?value:{slots:[],data:this.scalar(value)};
      });
      return this.combine(factors);
    }
    if(ast.kind==='call'&&(ast.name==='symmetry'||ast.name==='antisymmetry'))throw Error(ast.name+'() is reserved for the future abstract tensor module. Use check'+ast.name+'() to test component symmetries without declaring abstract identities.');
    if(ast.kind==='call'&&(ast.name==='checksymmetry'||ast.name==='checkantisymmetry'))return this.confirmSymmetry(ast,ast.name==='checksymmetry'?'symmetry':'antisymmetry',true);
    if(ast.kind==='call'&&ast.name==='checkbianchi')return this.checkBianchi(ast);
    if(ast.kind==='call'&&ast.name==='checkbianchi2')return this.checkBianchi2(ast);
    return super.eval(ast);
  }
}
root.TensorKernel=VerifiedTensorKernel;
})(globalThis);
