/* Tensoria v0.33: conservative symbolic assumptions and bounded expression navigation.
 * Assumptions are worksheet-local and do NOT silently rewrite tensor components.
 * Supported: assume(x,positive|negative|nonzero|real), assumptions(),
 * clearassumptions(), part(expr,[path]), replacepart(expr,[path],replacement).
 * No inequality parser or general theorem prover is claimed.
 */
(function(root){
'use strict';
const Parent=root.TensorKernel, parse=root.parseTensor;
const kinds=new Set(['positive','negative','nonzero','real']);
class Algebra033 extends Parent {
 reset(){super.reset();this.symbolAssumptions=new Map();}
 assumptionKind(target){return this.symbolAssumptions.get(target)||null;}
 walkPath(ast,path){let node=ast;for(const position of path){if(node.kind==='binary')node=position===1?node.a:position===2?node.b:null;
   else if(node.kind==='unary')node=position===1?node.a:null;
   else if(node.kind==='call')node=node.args[position-1];
   else if(node.kind==='list')node=node.items[position-1];
   else node=null;
   if(!node)throw Error('part: selected path does not exist in this expression.');
 }return node;}
 replacePath(ast,path,replacement){
   if(!path.length)return replacement;
   const position=path[0],rest=path.slice(1),copy={...ast};
   if(ast.kind==='binary'){
      if(position!==1&&position!==2)throw Error('replacepart: binary nodes have positions 1 and 2.');
      const field=position===1?'a':'b';copy[field]=this.replacePath(ast[field],rest,replacement);
   }else if(ast.kind==='unary'){
      if(position!==1)throw Error('replacepart: unary nodes have position 1.');copy.a=this.replacePath(ast.a,rest,replacement);
   }else if(ast.kind==='call'||ast.kind==='list'){
      const field=ast.kind==='call'?'args':'items';
      if(position<1||position>ast[field].length)throw Error('replacepart: position outside argument list.');
      copy[field]=[...ast[field]];copy[field][position-1]=this.replacePath(ast[field][position-1],rest,replacement);
   }else throw Error('replacepart: expression has no child at the selected path.');
   return copy;
 }
 expressionPath(ast){
   if(ast.kind!=='list')throw Error('Use a list of positive integer positions, for example [1,2].');
   if(ast.items.length>24)throw Error('Expression paths are limited to 24 levels.');
   return ast.items.map(node=>{if(node.kind!=='number'||!/^\d+$/.test(node.value)||+node.value<1||+node.value>128)throw Error('Expression paths require positive integers.');return +node.value;});
 }
 conditionalSimplify(ast){
   // These identities are valid for real scalars of the declared sign.
   if(ast.kind!=='call'||ast.args.length!==1)return null;
   const argument=ast.args[0];
   if(ast.name==='abs'&&argument.kind==='name'){
     const kind=this.assumptionKind(argument.value);
     if(kind==='positive')return argument.value;
     if(kind==='negative')return '-('+argument.value+')';
   }
   if(ast.name==='sqrt'&&argument.kind==='binary'&&argument.op==='^'&&argument.a.kind==='name'&&argument.b.kind==='number'&&argument.b.value==='2'){
     const kind=this.assumptionKind(argument.a.value);
     if(kind==='positive')return argument.a.value;
     if(kind==='negative')return '-('+argument.a.value+')';
   }
   return null;
 }
 eval(ast){
   if(ast.kind==='call'){
     const name=ast.name,args=ast.args;
     if(name==='assume'){
       if(args.length!==2||args[0].kind!=='name'||args[1].kind!=='name'||!kinds.has(args[1].value))throw Error('Use assume(x,positive), assume(x,negative), assume(x,nonzero) or assume(x,real).');
       const target=args[0].value,kind=args[1].value;
       if(/^TW/.test(target)||['pi','Pi','E'].includes(target)||this.env.has(target))throw Error('assume requires an unassigned symbol (not a reserved or assigned name).');
       const old=this.symbolAssumptions.get(target);
       if(old&&old!==kind){
         const compatible=(old==='positive'||old==='negative')&&(kind==='real'||kind==='nonzero') || (kind==='positive'||kind==='negative')&&(old==='real'||old==='nonzero');
         if(!compatible)throw Error('Conflicting or unsupported assumptions for '+target+'. Use clearassumptions() first.');
         if(old==='positive'||old==='negative')return target+' is '+old;
       }
       this.symbolAssumptions.set(target,kind);return target+' is '+kind;
     }
     if(name==='assumptions'){
       if(args.length)throw Error('Use assumptions().');
       return [...this.symbolAssumptions].map(([symbol,kind])=>symbol+' is '+kind);
     }
     if(name==='clearassumptions'){
       if(args.length)throw Error('Use clearassumptions().');
       this.symbolAssumptions.clear();return 'Symbol assumptions cleared';
     }
     if(name==='simplify'&&args.length===1){
       const direct=this.conditionalSimplify(args[0]);
       if(direct!==null)return direct;
     }
     if(name==='part'||name==='replacepart'){
       if(args.length!==(name==='part'?2:3))throw Error(name==='part'?'Use part(expression,[positions]).':'Use replacepart(expression,[positions],replacement).');
       const value=this.eval(args[0]);
       const path=this.expressionPath(args[1]);
       if(this.isEquation(value)||Array.isArray(value))throw Error(name+' currently works on scalar expressions only.');
       const tree=parse(this.scalar(value));
       if(name==='part')return this.eval(this.walkPath(tree,path));
       // Replacing a subexpression is explicitly user-requested. It is not an
       // assertion of algebraic equivalence, and the result is NOT automatically
       // reinterpreted as a tensor identity.
       const replacement=this.eval(args[2]);
       if(this.isEquation(replacement)||Array.isArray(replacement))throw Error('replacepart expects a scalar replacement.');
       return this.eval(this.replacePath(tree,path,parse(this.scalar(replacement))));
     }
   }
   return super.eval(ast);
 }
}
root.TensorKernel=Algebra033;
})(globalThis);
