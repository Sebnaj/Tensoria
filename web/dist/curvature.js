/* R^a_bcd = d_c Gamma^a_db - d_d Gamma^a_cb + Gamma^a_ce Gamma^e_db - Gamma^a_de Gamma^e_cb. */
(function(root){
const Base=root.TensorKernel;
const names=new Set(['Riemann','Ricci','Einstein','Weyl']);
class CurvatureKernel extends Base{
 riemann(a,b,c,d){this.metricData(false);if(c===d)return '0';if(c>d)return this.norm('-('+this.riemann(a,b,d,c)+')');const h=this.geometry;h.RiemannCache??=new Map();const key=[a,b,c,d].join(',');if(h.RiemannCache.has(key))return h.RiemannCache.get(key);const terms=['('+this.derivative(this.G(a,d,b),h.c[c])+')-('+this.derivative(this.G(a,c,b),h.c[d])+')'];for(let e=0;e<this.dimension;e++)terms.push('('+this.G(a,c,e)+')*('+this.G(e,d,b)+')-('+this.G(a,d,e)+')*('+this.G(e,c,b)+')');const value=this.rational(terms.join('+'));h.RiemannCache.set(key,value);return value;}
 curvatureTensor(name){this.metricData(false);const h=this.geometry;h.curvatureTensors??=new Map();if(h.curvatureTensors.has(name))return h.curvatureTensors.get(name);let data,variance;
 if(name==='Riemann'){variance=[true,false,false,false];data=this.build(4,ix=>this.riemann(...ix));}
 if(name==='Ricci'||name==='Einstein'){variance=[false,false];data=this.build(2,([a,b])=>name==='Ricci'?this.R(a,b):this.rational('('+this.R(a,b)+')-('+h.matrix[a][b]+')*('+this.curvature()+')/2'));}
 if(name==='Weyl'){if(this.dimension===2)throw Error('Weyl is defined here for dimensions 3 and 4; the n-2 formula is undefined in 2D.');variance=[false,false,false,false];const n=this.dimension,g=h.matrix;const low=this.variance(this.curvatureTensor('Riemann').data,[true,false,false,false],variance);data=this.build(4,([a,b,c,d])=>this.rational('('+low[a][b][c][d]+')-(('+g[a][c]+')*('+this.R(b,d)+')-('+g[a][d]+')*('+this.R(b,c)+')-('+g[b][c]+')*('+this.R(a,d)+')+('+g[b][d]+')*('+this.R(a,c)+'))/'+(n-2)+'+('+this.curvature()+')*(('+g[a][c]+')*('+g[b][d]+')-('+g[a][d]+')*('+g[b][c]+'))/'+((n-1)*(n-2))));}
 const t={data,variance,conditions:h.conditions||[]};h.curvatureTensors.set(name,t);return t;
 }
 reference(name,spec){if(!names.has(name))return super.reference(name,spec);const t=this.curvatureTensor(name);this.tensors.set(name,t);try{return super.reference(name,spec);}finally{this.tensors.delete(name);}}
 eval(a){if(a.kind==='name'&&names.has(a.value))throw Error('Use indexed notation, e.g. '+a.value+'{_a _b}.');if(a.kind==='call'&&['riemann','weyl','kretschmann','RicciScalar'].includes(a.name)){this.metricData(false);if(a.name==='RicciScalar'||a.name==='kretschmann'){if(a.args.length)throw Error('Use '+a.name+'().');if(a.name==='RicciScalar')return this.curvature();const t=this.curvatureTensor('Riemann'),down=this.variance(t.data,t.variance,[false,false,false,false]),up=this.variance(t.data,t.variance,[true,true,true,true]),terms=[];this.build(4,ix=>{terms.push('('+this.at(down,ix)+')*('+this.at(up,ix)+')');return '0';});return this.rational(terms.join('+'));}if(!a.args.length)return this.curvatureTensor(a.name==='riemann'?'Riemann':'Weyl').data;const ix=a.args.map(x=>Number(this.scalar(this.eval(x)))-1);if(ix.length!==4||ix.some(x=>!Number.isInteger(x)||x<0||x>=this.dimension))throw Error('Use '+a.name+'(i,j,k,l), with indices 1 to dim.');if(a.name==='riemann')return this.riemann(...ix);const t=this.curvatureTensor('Weyl');return this.at(t.data,ix);}
 return super.eval(a);}
 run(source){const clean=source.replace(/#[^\n]*/g,'');if(/\b(?:Riemann|Ricci|Einstein|Weyl|RicciScalar|riemann|weyl|kretschmann)\s*(?:\{[^}]*\})?\s*:=/.test(clean)||/\bdifalias\s*\([^;\n]*\b(?:Riemann|Ricci|Einstein|Weyl|RicciScalar|riemann|weyl|kretschmann)\b/.test(clean))throw Error('Curvature command names are reserved.');return super.run(source);}
}
root.TensorKernel=CurvatureKernel;
})(globalThis);
