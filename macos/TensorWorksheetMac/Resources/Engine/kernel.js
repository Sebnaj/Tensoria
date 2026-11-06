/* Tensor Worksheet: independent command layer; calculations use SymEngine WASM. */
(function(root){
const builtins=new Set(['sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','exp','log','sqrt','abs','gamma']);
function parse(source){
 const tokens=source.match(/(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|:=|\*\*|[^\s]/g)||[];let p=0;
 function expr(min=0){let t=tokens[p++],a;
 if(t==='+'||t==='-')a={kind:'unary',op:t,a:expr(25)};
 else if(t==='('){a=expr();if(tokens[p++]!==')')throw Error('Expected closing parenthesis.');}
 else if(t==='['){let items=[];if(tokens[p]!==']'){do{items.push(expr());if(tokens[p]!==',')break;p++;}while(true);}if(tokens[p++]!==']')throw Error('Expected closing bracket.');a={kind:'list',items};}
 else if(t&&/^\d|^\.\d/.test(t))a={kind:'number',value:t};
 else if(t&&/^[A-Za-z_]\w*$/.test(t)){a={kind:'name',value:t};if(tokens[p]==='('){p++;let args=[];if(tokens[p]!==')'){do{args.push(expr());if(tokens[p]!==',')break;p++;}while(true);}if(tokens[p++]!==')')throw Error('Expected closing parenthesis.');a={kind:'call',name:t,args};}}
 else throw Error('Expected an expression'+(t?': '+t:'.'));
 while(true){const op=tokens[p],prec={'=':5,'+':10,'-':10,'*':20,'/':20,'^':30,'**':30}[op];if(prec===undefined||prec<min)break;p++;a={kind:'binary',op:op==='**'?'^':op,a,b:expr(prec+(prec===30?0:1))};}return a;
 }
 const ast=expr();if(p!==tokens.length)throw Error('Unexpected token: '+tokens[p]+'. Use * for multiplication.');return ast;
}
class Kernel{
 constructor(module){this.m=module;this.reset();}
 reset(){this.env=new Map();this.envConditions=new Map();this.activeConditions=new Set();this.lastConditions=[];this.dependencies=new Map();this.compact=this.compact??true;this.subId=0;this.jets=new Map();this.jetKeys=new Map();this.geometry=null;this.last=null;this.history=[];}
 call(name,...args){const fn='flutter_symengine_'+name;if(typeof this.m['_'+fn]!=='function')throw Error(name+' is unavailable in this engine build.');let ptr=this.m.ccall(fn,'number',args.map(a=>typeof a==='number'?'number':'string'),args);if(!ptr)throw Error('Engine returned an empty result.');let s;try{s=this.m.UTF8ToString(ptr);}finally{this.m._flutter_symengine_free_string(ptr);}if(/^(?:error\b|.*?:\s*(?:parse failed|not implemented|unsupported))/i.test(s))throw Error(s);if(/\b(?:zoo|nan|oo|inf|infinity)\b/i.test(s))throw Error('Undefined or nonfinite result; check denominators and domains.');if(s.length>120000)throw Error('Symbolic result exceeded the 120,000-character safety limit during '+name+'(). The calculation was stopped automatically, not by Stop Calculation. Simplify earlier or split the calculation; increasing limits may cause excessive memory use.');return s;}
 isEquation(v){return v!==null&&typeof v==='object'&&!Array.isArray(v)&&v.kind==='equation';}
 equation(lhs,rhs,conditions=[]){return {kind:'equation',lhs:this.scalar(lhs),rhs:this.scalar(rhs),conditions:[...new Set(conditions)]};}
 remember(v){if(this.isEquation(v)){for(const c of v.conditions||[])this.activeConditions.add(c);}else if(Array.isArray(v))v.forEach(x=>this.remember(x));return v;}
 mapValue(v,fn){if(this.isEquation(v))return this.equation(fn(v.lhs),fn(v.rhs),v.conditions);if(Array.isArray(v))return v.map(x=>this.mapValue(x,fn));return fn(this.scalar(v));}
 containsDeep(e,target,seen=new Set()){if(new RegExp('\\b'+target+'\\b').test(e))return true;for(const id of e.match(/\bTWJET\d+\b/g)||[]){if(seen.has(id))continue;seen.add(id);if(this.jets.get(id).coords.some(c=>this.containsDeep(c,target,seen)))return true;}return false;}
 isolate(eq,target){
 if(!this.isEquation(eq))throw Error('isolate expects an equation as its first argument.');
 if(!/^[A-Za-z_]\w*$/.test(target)||['pi','E'].includes(target))throw Error('Isolate a symbol, function value, or individual derivative.');
 const e=this.norm('('+eq.lhs+')-('+eq.rhs+')');
 for(const id of e.match(/\bTWJET\d+\b/g)||[]){if(id!==target&&this.jets.get(id).coords.some(c=>this.containsDeep(c,target)))throw Error('The target occurs inside a function argument; this is not an algebraically linear isolation.');}
 const denominatorCheck=a=>{if(a.kind==='binary'){if(a.op==='/'&&this.containsDeep(this.astString(a.b),target))throw Error('Target-dependent denominators are not supported by linear isolate.');if(a.op==='^'&&this.containsDeep(this.astString(a.a),target)&&a.b.kind==='unary'&&a.b.op==='-')throw Error('Target-dependent denominators are not supported by linear isolate.');denominatorCheck(a.a);denominatorCheck(a.b);}else if(a.kind==='unary')denominatorCheck(a.a);else if(a.kind==='call')a.args.forEach(denominatorCheck);};denominatorCheck(parse(e));
 const coef=this.rational(this.call('differentiate',e,target));
 if(this.containsDeep(coef,target))throw Error('isolate currently supports only equations linear in the selected target.');
 if(coef==='0')throw Error('The target is absent or cancels; there is no unique linear isolation.');
 const constant=this.rational(this.norm('('+e+')-('+coef+')*'+target));
 if(this.containsDeep(constant,target))throw Error('Could not verify linearity in the selected target.');
 const rhs=this.rational('-('+constant+')/('+coef+')');
 const numeric=/^[+\-\d.()/* ]+$/.test(coef);
 if(!numeric)this.activeConditions.add(coef);
 return this.equation(target,rhs,[...this.activeConditions]);
 }
 applyRules(v,rules,simultaneous){
 const list=Array.isArray(rules)?rules:[rules];if(!list.length)throw Error('Provide at least one substitution rule.');
 for(const r of list){if(!this.isEquation(r)||!/^[A-Za-z_]\w*$/.test(r.lhs)||['pi','E'].includes(r.lhs))throw Error('Each rule must be an equation with a symbol, function value or derivative on the left.');}
 if(simultaneous&&new Set(list.map(r=>r.lhs)).size!==list.length)throw Error('Simultaneous rules cannot repeat the same left-hand side.');
 const transform=e=>simultaneous?this.substituteMany(e,new Map(list.map(r=>[r.lhs,r.rhs]))):list.reduce((e,r)=>this.substitute(e,r.lhs,r.rhs),e);
 const conditions=[...this.activeConditions].map(c=>this.rational(transform(c)));
 if(conditions.some(c=>c==='0'))throw Error('This substitution violates a required nonzero condition. Reconsider the excluded branch.');
 this.activeConditions=new Set(conditions.filter(c=>!/^[+\-\d.()/* ]+$/.test(c)));
 const walk=value=>{if(this.isEquation(value))return this.equation(transform(value.lhs),transform(value.rhs),[...this.activeConditions]);if(Array.isArray(value))return value.map(walk);return transform(this.scalar(value));};return walk(v);
 }
 // Sparse polynomial decomposition. Targets are algebraic atoms; coefficients must
 // be independent of every requested target, including tracked function arguments.
 collect(e,targets){
 const limit=128;
 const independent=(a,t)=>!this.containsDeep(this.astString(a),t);
 const add=(a,b,sign=1)=>{const out=new Map(a);for(const [d,c] of b){const v=this.norm('('+ (out.get(d)||'0')+')+('+sign+')*('+c+')');if(v==='0')out.delete(d);else out.set(d,v);}return out;};
 const mul=(a,b)=>{let out=new Map();for(const [i,x] of a)for(const [j,y] of b){if(i+j>limit)throw Error('collect supports degrees up to 128.');out=add(out,new Map([[i+j,this.norm('('+x+')*('+y+')')]]));}return out;};
 const polynomial=(a,t)=>{
 if(independent(a,t))return new Map([[0,this.astString(a)]]);
 if(a.kind==='name'&&a.value===t)return new Map([[1,'1']]);
 if(a.kind==='unary'){const v=polynomial(a.a,t);return a.op==='-'?mul(new Map([[0,'-1']]),v):v;}
 if(a.kind==='binary'){
 if(a.op==='+'||a.op==='-')return add(polynomial(a.a,t),polynomial(a.b,t),a.op==='+'?1:-1);
 if(a.op==='*')return mul(polynomial(a.a,t),polynomial(a.b,t));
 if(a.op==='/'&&independent(a.b,t)){const d=this.astString(a.b);return new Map([...polynomial(a.a,t)].map(([i,c])=>[i,this.norm('('+c+')/('+d+')')]));}
 if(a.op==='^'){const n=Number(this.norm(this.astString(a.b)));if(Number.isInteger(n)&&n>=0&&n<=limit){const base=polynomial(a.a,t);let out=new Map([[0,'1']]);for(let i=0;i<n;i++)out=mul(out,base);return out;}}
 }
 throw Error('collect requires a polynomial in the selected targets; target-dependent denominators, function arguments and noninteger powers are not supported.');
 };
 const group=(expr,index)=>{if(index===targets.length)return this.norm(expr);const t=targets[index],terms=polynomial(parse(expr),t),pieces=[];
 for(const [d,c] of [...terms].sort((a,b)=>b[0]-a[0])){const coefficient=group(c,index+1);if(coefficient==='0')continue;const power=d===1?t:t+'^'+d;pieces.push(d===0?coefficient:coefficient==='1'?power:coefficient==='-1'?'-'+power:'('+coefficient+')*'+power);}
 return pieces.length?pieces.map((p,i)=>i&&p.startsWith('-')?' - '+p.slice(1):i?' + '+p:p).join(''):'0';};
 return group(e,0);
 }
 norm(e){return this.call('expand',String(e));}
 simp(e){return this.norm(this.call('simplify',this.norm(e)));}
 rational(e){
 if(root.reduceRational)return root.reduceRational(this,e);
 const N=x=>this.norm(x), mul=(a,b)=>a==='0'||b==='0'?'0':a==='1'?b:b==='1'?a:N('('+a+')*('+b+')');
 const fraction=a=>{
 if(a.kind==='unary'){let [n,d]=fraction(a.a);return [a.op==='-'?N('-('+n+')'):n,d];}
 if(a.kind==='binary'){
 if(a.op==='^'){const pow=Number(this.norm(this.astString(a.b)));if(Number.isInteger(pow)&&Math.abs(pow)<=20){let [n,d]=fraction(a.a);if(pow<0)[n,d]=[d,n];return [N('('+n+')^'+Math.abs(pow)),N('('+d+')^'+Math.abs(pow))];}}
 if(['+','-','*','/'].includes(a.op)){let [n,d]=fraction(a.a),[v,w]=fraction(a.b);if(a.op==='*')return [mul(n,v),mul(d,w)];if(a.op==='/')return [mul(n,w),mul(d,v)];if(d===w)return [N('('+n+')'+a.op+'('+v+')'),d];return [N('('+mul(n,w)+')'+a.op+'('+mul(v,d)+')'),mul(d,w)];}
 }
 return [this.astString(a),'1'];
 };
 let [n,d]=fraction(parse(String(e)));if(n==='0')return '0';
 const trig=a=>{if(a.kind==='binary'&&a.op==='^'&&a.a.kind==='call'&&a.a.name==='sin'){let p=Number(this.astString(a.b));if(Number.isInteger(p)&&p>0&&p%2===0)return '(1-cos('+this.astString(a.a.args[0])+')^2)^'+(p/2);}
 if(a.kind==='binary')return '('+trig(a.a)+')'+a.op+'('+trig(a.b)+')';if(a.kind==='unary')return a.op+'('+trig(a.a)+')';return this.astString(a);};
 n=N(trig(parse(n)));d=N(trig(parse(d)));if(n==='0')return '0';if(N('('+n+')-('+d+')')==='0')return '1';if(N('('+n+')+('+d+')')==='0')return '-1';
 let nn=n,dd=d;try{nn=this.call('factor',n);dd=this.call('factor',d);}catch{}return this.norm(this.call('substitute','('+nn+')/('+dd+')','TWUNUSED','0'));
 }

 astString(a){if(a.kind==='name'||a.kind==='number')return a.value;if(a.kind==='unary')return a.op+'('+this.astString(a.a)+')';if(a.kind==='binary')return '('+this.astString(a.a)+')'+a.op+'('+this.astString(a.b)+')';if(a.kind==='call')return a.name+'('+a.args.map(x=>this.astString(x)).join(',')+')';throw Error('Expected a scalar.');}

 jet(name,coords,orders=coords.map(()=>0)){const key=JSON.stringify([name,coords,orders]);if(this.jetKeys.has(key))return this.jetKeys.get(key);const id='TWJET'+this.jets.size;this.jets.set(id,{name,coords,orders});this.jetKeys.set(key,id);return id;}
 derivative(e,x){
 if(!/^[a-zA-Z]\w*$/.test(x))throw Error('Differentiate with respect to a coordinate name.');
 const terms=[this.call('differentiate',e,x)];
 for(const [id,j] of [...this.jets]){if(!new RegExp('\\b'+id+'\\b').test(e))continue;
 for(let i=0;i<j.coords.length;i++){const inner=this.derivative(j.coords[i],x);if(inner==='0')continue;const o=[...j.orders];o[i]++;terms.push('('+this.call('differentiate',e,id)+')*'+this.jet(j.name,j.coords,o)+'*('+inner+')');}}
 return this.norm(terms.join('+'));
 }
 substitute(e,lhs,rhs){return this.substituteMany(e,new Map([[lhs,rhs]]));}
 substituteMany(e,rules){
 const cache=new Map();
 const visit=expr=>{if(cache.has(expr))return cache.get(expr);let out=expr;const pending=[];
 for(const id of [...new Set(expr.match(/\bTWJET\d+\b/g)||[])]){const j=this.jets.get(id);if(!j)throw Error('Unknown function reference.');const replacement=rules.has(id)?rules.get(id):this.jet(j.name,j.coords.map(visit),j.orders);const tmp='TWSUB'+this.subId++;out=this.call('substitute',out,id,tmp);pending.push([tmp,replacement]);}
 for(const [lhs,rhs] of rules){if(this.jets.has(lhs))continue;const tmp='TWSUB'+this.subId++;out=this.call('substitute',out,lhs,tmp);pending.push([tmp,rhs]);}
 for(const [tmp,v] of pending)out=this.call('substitute',out,tmp,v);cache.set(expr,out);return out;};return visit(e);
 }

 plainJet(j){const args=j.coords.map(c=>this.text(c)),base=j.name+'('+args.join(',')+')';if(!j.orders.some(Boolean))return base;
 if(j.coords.every(c=>/^[A-Za-z]\w*$/.test(c)&&!/^TW/.test(c))&&new Set(j.coords).size===j.coords.length)return 'diff('+base+','+j.coords.flatMap((c,i)=>Array(j.orders[i]).fill(c)).join(',')+')';
 return 'D('+j.name+',['+j.orders.join(',')+'],['+args.join(',')+'])';}

 text(e){if(this.isEquation(e))return this.text(e.lhs)+' = '+this.text(e.rhs);if(Array.isArray(e))return '['+e.map(v=>this.text(v)).join(', ')+']';return String(e).replace(/\*\*/g,'^').replace(/\bTWJET\d+\b/g,id=>this.plainJet(this.jets.get(id)));}

 scalar(v){if(this.isEquation(v)||Array.isArray(v))throw Error('Expected a scalar expression.');return String(v);}
 symbol(ast){if(ast.kind!=='name'||/^TWJET/.test(ast.value))throw Error('Expected a coordinate or symbol name.');if(this.dependencies.has(ast.value))throw Error('A declared function cannot be used as a coordinate.');if(this.env.has(ast.value))throw Error('Coordinate '+ast.value+' is assigned. Use restart() or choose an unassigned coordinate.');return ast.value;}
 eval(a){
 if(a.kind==='number')return a.value;
 if(a.kind==='name'){if(/^TW/.test(a.value)&&!/^TWPREVIOUS[0-9]+$/.test(a.value))throw Error('TWJET names are reserved.');if(/^TWPREVIOUS[0-9]+$/.test(a.value)){const back=Number(a.value.slice(10)),entry=this.history[this.history.length-back];if(!entry)throw Error('No previous result at offset '+back+'. Only '+this.history.length+' successful results are available.');for(const c of entry.conditions)this.activeConditions.add(c);return this.remember(entry.value);}if(a.value==='Pi')return 'pi';if(this.env.has(a.value)){for(const c of this.envConditions.get(a.value)||[])this.activeConditions.add(c);return this.remember(this.env.get(a.value));}return this.dependencies.has(a.value)?this.jet(a.value,this.dependencies.get(a.value)):a.value;}
 if(a.kind==='list')return a.items.map(x=>this.eval(x));
 if(a.kind==='unary')return this.norm(a.op+'('+this.scalar(this.eval(a.a))+')');
 if(a.kind==='binary'){if(a.op==='='){const l=this.eval(a.a),r=this.eval(a.b);return this.equation(l,r,[...this.activeConditions]);}return this.norm('('+this.scalar(this.eval(a.a))+')'+a.op+'('+this.scalar(this.eval(a.b))+')');}
 const n=a.name,args=a.args;
 if(n==='difalias'){
 if(args.length!==2)throw Error('Use difalias(t,a) or difalias([t,z],[Phi,L]).');
 const list=x=>x.kind==='list'?x.items:[x];const coords=list(args[0]).map(x=>this.symbol(x));
 const names=list(args[1]).map(x=>{if(x.kind!=='name')throw Error('Expected function names.');return x.value;});
 const reserved=new Set([...builtins,'difalias','D','diff','subs','subs_simultaneous','subs_equiv','checkgeometry','checkmetriccompatibility','checkriccisymmetry','savemetric','listmetrics','riccisquared','weylsquared','dalembertian','laplacian','divergence','checkcontractedbianchi','geodesics','liederivative','killingequations','checkkilling','paralleltransport','geodesicdeviation','covariantlaplacian','assume','assumptions','clearassumptions','part','replacepart','lhs','rhs','isolate','collect','expand','factor','combine','simplify','normal','cancel','numer','denom','coeff','simplification','algebralimits','metric','christoffel','ricci','scalar','einstein','restart','solve','latex','Pi','pi','E']);
 if(coords.some(c=>['Pi','pi','E'].includes(c)))throw Error('Constants cannot be coordinates.');
 if(!coords.length||new Set(coords).size!==coords.length||!names.length||new Set(names).size!==names.length)throw Error('Use nonempty lists of distinct coordinates and function names.');
 for(const name of names){if(reserved.has(name)||/^TW/.test(name)||coords.includes(name)||[...this.dependencies.values()].some(c=>c.includes(name))||this.env.has(name))throw Error('Cannot declare '+name+': name is reserved, assigned, or a coordinate.');
 if(this.dependencies.has(name)&&JSON.stringify(this.dependencies.get(name))!==JSON.stringify(coords))throw Error('Dependencies for '+name+' already exist. Use restart() before changing them.');
 if([...this.env.values()].some(v=>new RegExp('\\b'+name+'\\b').test(JSON.stringify(v)))||(this.geometry&&this.geometry.g.some(v=>new RegExp('\\b'+name+'\\b').test(v))))throw Error('Declare '+name+' before using it in expressions or metrics.');}
 for(const name of names)this.dependencies.set(name,[...coords]);return names.map(name=>this.jet(name,coords));
 }
 if(n==='D'){
 if(args.length!==3||args[0].kind!=='name'||args[1].kind!=='list'||args[2].kind!=='list')throw Error('Use D(f,[orders],[arguments]) for evaluated partial derivatives.');
 const orders=args[1].items.map(x=>Number(this.eval(x))),values=args[2].items.map(x=>this.scalar(this.eval(x)));
 if(!values.length||orders.length!==values.length||orders.some(v=>!Number.isInteger(v)||v<0||v>32))throw Error('D requires one nonnegative derivative order per argument.');return this.jet(args[0].value,values,orders);
 }
 const one=()=>{if(args.length!==1)throw Error(n+' expects one argument.');return this.scalar(this.eval(args[0]));};
 if(['simplify','expand','factor'].includes(n)){if(args.length!==1)throw Error(n+' expects one argument.');return this.mapValue(this.eval(args[0]),e=>n==='simplify'?this.rational(e):this.call(n,e));}
 if(n==='collect'){
 if(args.length!==2)throw Error('Use collect(expression, target or [targets]).');
 const value=this.eval(args[0]),selected=this.eval(args[1]),targets=Array.isArray(selected)?selected:[selected];
 if(!targets.length||targets.length>8||targets.some(t=>typeof t!=='string'||!/^[A-Za-z_]\w*$/.test(t)||['pi','E'].includes(t))||new Set(targets).size!==targets.length)throw Error('collect needs 1–8 distinct symbols, function values or individual derivatives.');
 return this.mapValue(value,e=>this.collect(e,targets));
 }
 if(n==='lhs'||n==='rhs'){if(args.length!==1)throw Error(n+' expects one equation.');const e=this.eval(args[0]);if(!this.isEquation(e))throw Error(n+' expects an equation.');return e[n];}
 if(n==='isolate'){if(args.length!==2)throw Error('Use isolate(equation,target).');return this.isolate(this.eval(args[0]),this.scalar(this.eval(args[1])));}
 if(n==='diff'){if(args.length<2)throw Error('Use diff(expression, coordinate[, coordinate...]).');const value=this.eval(args[0]),coords=args.slice(1).map(x=>this.symbol(x));return this.mapValue(value,e=>coords.reduce((v,x)=>this.derivative(v,x),e));}
 if(n==='subs'||n==='subs_simultaneous'){if(args.length!==2)throw Error('Use '+n+'(rule or list of rules, expression).');const rules=this.eval(args[0]),value=this.eval(args[1]);return this.applyRules(value,rules,n==='subs_simultaneous');}
 if(n==='solve'){if(args.length!==2)throw Error('Use solve(expression=0, x).');const v=this.eval(args[0]);const e=this.isEquation(v)?this.norm('('+v.lhs+')-('+v.rhs+')'):this.scalar(v);return this.call('solve',e,this.symbol(args[1]));}
 if(n==='metric'){if(args.length!==2||args[0].kind!=='list')throw Error('Use metric([t,r,theta,phi], [gtt,grr,gtheta,gphi]).');const c=args[0].items.map(x=>this.symbol(x));const g=this.eval(args[1]);if(c.length<2||c.length>4||new Set(c).size!==c.length||!Array.isArray(g)||g.length!==c.length||g.some(Array.isArray))throw Error('This version accepts diagonal metrics in 2–4 distinct coordinates.');if(g.some(v=>this.simp(v)==='0'))throw Error('Metric is degenerate: a diagonal entry is zero.');this.geometry={c,g,G:new Map(),R:new Map()};return 'Metric defined ('+c.length+' dimensions; diagonal)';}
 if(['christoffel','ricci','einstein','scalar'].includes(n)){
 if(!this.geometry)throw Error('Define a metric first.');const N=this.geometry.c.length;
 const ix=args.map(x=>Number(this.eval(x))-1);if(ix.some(x=>!Number.isInteger(x)||x<0||x>=N))throw Error('Indices run from 1 to '+N+'.');
 if(n==='scalar'){if(ix.length)throw Error('Use scalar().');return this.curvature();}
 if(n==='christoffel'){if(ix.length!==3)throw Error('Use christoffel(upper, lower, lower).');return this.G(...ix);}
 const component=(a,b)=>n==='ricci'?this.R(a,b):this.simp('('+this.R(a,b)+')-('+((a===b)?this.geometry.g[a]:'0')+')*('+this.curvature()+')/2');
 if(!ix.length)return Array.from({length:N},(_,i)=>Array.from({length:N},(_,j)=>component(i,j)));
 if(ix.length!==2)throw Error('Use '+n+'(i,j) or '+n+'().');return component(...ix);
 }
 if(n==='latex')return this.tex(one());
 if(n==='restart'){if(args.length)throw Error('Use restart().');this.reset();return 'Session restarted';}
 if(['int','integrate','limit','series','assume','cancel'].includes(n))throw Error(n+' is not implemented in this worksheet yet.');
 if(builtins.has(n)){if(args.length!==1)throw Error(n+' expects one argument.');return this.norm(n+'('+this.scalar(this.eval(args[0]))+')');}
 if(args.length===0)throw Error('Unknown command: '+n);
 const coords=args.map(x=>this.scalar(this.eval(x)));if(this.dependencies.has(n)&&this.dependencies.get(n).length!==coords.length)throw Error('Wrong number of arguments for '+n+'.');return this.jet(n,coords);
 }
 G(a,b,c){if(b>c)[b,c]=[c,b];const h=this.geometry,key=[a,b,c].join(',');if(h.G.has(key))return h.G.get(key);const d=(i,j)=>this.derivative(h.g[i],h.c[j]);let v=this.simp('(('+ (a===c?d(a,b):'0')+')+('+(a===b?d(a,c):'0')+')-('+(b===c?d(b,a):'0')+'))/(2*('+h.g[a]+'))');h.G.set(key,v);return v;}
 R(a,b){if(a>b)[a,b]=[b,a];const h=this.geometry,key=[a,b].join(',');if(h.R.has(key))return h.R.get(key);let terms=[];for(let c=0;c<h.c.length;c++){terms.push('('+this.derivative(this.G(c,a,b),h.c[c])+')-('+this.derivative(this.G(c,a,c),h.c[b])+')');for(let d=0;d<h.c.length;d++)terms.push('('+this.G(c,c,d)+')*('+this.G(d,a,b)+')-('+this.G(c,b,d)+')*('+this.G(d,a,c)+')');}let v=this.rational(terms.join('+'));h.R.set(key,v);return v;}
 curvature(){let h=this.geometry;if(h.S!==undefined)return h.S;return h.S=this.rational(h.c.map((_,i)=>'('+this.R(i,i)+')/('+h.g[i]+')').join('+'));}
 run(source){if(source.length>20000)throw Error('Worksheet exceeds 20,000 characters.');const chunks=[];let buf='',depth=0;const clean=source.replace(/#[^\n]*/g,'');
 for(let i=0;i<clean.length;i++){const ch=clean[i];if('(['.includes(ch))depth++;if(')]'.includes(ch))depth--;if(depth<0)throw Error('Unmatched closing bracket.');if(ch==='\n'&&depth===0&&(/[+*/^=,-]$/.test(buf.trim())||/^[+*/^=-]/.test(clean.slice(i+1).trimStart()))){buf+=' ';continue;}if(depth===0&&(ch===';'||ch==='\n'||(ch===':'&&clean[i+1]!=='='))){if(buf.trim())chunks.push(buf);buf='';}else buf+=ch;}if(depth!==0)throw Error('Unclosed bracket.');if(buf.trim())chunks.push(buf);
 let results=[];
 for(let chunk of chunks){chunk=chunk.trim();if(!chunk)continue;let lhs=null,body=chunk;const match=chunk.match(/^([A-Za-z][A-Za-z_0-9]*)\s*:=\s*([\s\S]+)$/);if(match){lhs=match[1];body=match[2];if(this.dependencies.has(lhs))throw Error('Cannot overwrite a declared function. Use restart() before assigning an explicit formula.');if(/^TW/.test(lhs)||builtins.has(lhs)||['Pi','pi','E'].includes(lhs))throw Error('Reserved assignment name.');}else if(chunk.includes(':='))throw Error('Assign to a name, for example f := r^2;');
 const start=performance.now();this.activeConditions=new Set();const value=this.eval(parse(body.replace(/%+/g,m=>' TWPREVIOUS'+m.length+' ')));this.remember(value);const conditions=[...this.activeConditions];if(lhs&&this.symbolAssumptions?.has(lhs))throw Error('Cannot assign '+lhs+' while an assumption is active. Use clearassumptions() first.');if(lhs){this.env.set(lhs,value);this.envConditions.set(lhs,conditions);}this.last=value;this.lastConditions=conditions;if(value!=='Session restarted')this.history.push({value:structuredClone(value),conditions:[...conditions]});results.push({_value:structuredClone(value),_conditions:conditions,_epoch:this.epoch,metricDefinition:typeof value==='string'&&value.startsWith('Metric defined ('),input:chunk,value:this.text(value),latex:this.tex(value),ms:performance.now()-start,assignment:lhs,conditions:conditions.map(c=>({text:this.text(c)+' != 0',latex:this.tex(c)+'\\ne 0'}))});}
 return results;}
 tex(e){if(this.isEquation(e))return this.tex(e.lhs)+' = '+this.tex(e.rhs);if(Array.isArray(e)){if(e.every(Array.isArray))return '\\begin{pmatrix}'+e.map(r=>r.map(x=>this.tex(x)).join('&')).join('\\\\')+'\\end{pmatrix}';return '\\left['+e.map(x=>this.tex(x)).join(', ' )+'\\right]';}
 const greek={Phi:'\\Phi',phi:'\\phi',theta:'\\theta',rho:'\\rho',Lambda:'\\Lambda',lambda:'\\lambda',gamma:'\\gamma',kappa:'\\kappa',nu:'\\nu',pi:'\\pi'};
 const name=n=>greek[n]||n.replace(/_/g,'\\_');
 const render=a=>{if(a.kind==='number')return a.value;if(a.kind==='name'){const j=this.jets.get(a.value);if(j){const total=j.orders.reduce((a,b)=>a+b,0),args=j.coords.map(c=>render(parse(c))),base=name(j.name),decl=this.dependencies.get(j.name);
 if(this.compact&&decl&&JSON.stringify(decl)===JSON.stringify(j.coords))return base+(total?'_{,'+j.coords.flatMap((c,i)=>Array(j.orders[i]).fill(name(c))).join('')+'}':'');
 const f=base+'\\left('+args.join(',')+'\\right)';
 if(!total)return f;
 if(!j.coords.every(c=>/^[A-Za-z]\w*$/.test(c)&&!/^TW/.test(c))||new Set(j.coords).size!==j.coords.length)return '\\operatorname{D}^{('+j.orders.join(',')+')}'+f;
 return '\\frac{\\partial'+(total>1?'^{'+total+'}':'')+' '+f+'}{'+j.coords.map((c,i)=>j.orders[i]?'\\partial '+name(c)+(j.orders[i]>1?'^{'+j.orders[i]+'}':''):'').join(' ')+'}';}return name(a.value);}if(a.kind==='unary')return a.op+(a.a.kind==='binary'&&['+','-'].includes(a.a.op)?'\\left('+render(a.a)+'\\right)':render(a.a));if(a.kind==='binary'){let l=render(a.a),r=render(a.b);if(a.op==='/')return '\\frac{'+l+'}{'+r+'}';if(a.op==='^')return '{'+((a.a.kind==='binary'||(a.a.kind==='name'&&this.jets.has(a.a.value)&&this.jets.get(a.a.value).orders.some(Boolean)))?'\\left('+l+'\\right)':l)+'}^{'+r+'}';if(a.op==='*'){const wrap=(node,v)=>node.kind==='binary'&&['+','-'].includes(node.op)?'\\left('+v+'\\right)':v;return wrap(a.a,l)+'\\,'+wrap(a.b,r);}return l+a.op+r;}if(a.kind==='call')return '\\operatorname{'+a.name+'}\\left('+a.args.map(render).join(',')+'\\right)';throw Error();};
 try{return render(parse(String(e)));}catch{return '\\text{'+String(e).replace(/[{}\\]/g,'')+'}';}
 }
}
root.TensorKernel=Kernel;root.parseTensor=parse;
})(typeof globalThis!=='undefined'?globalThis:this);
