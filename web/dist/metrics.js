/* Named metric definitions. Presets contain expressions, never executable JavaScript. */
(function(root){
const defaults=[
{name:'minkowskicart',label:'Minkowski · Cartesian',coordinates:['t','x','y','z'],metric:'[-1,1,1,1]',dependencies:[]},
{name:'minkowskispherical',label:'Minkowski · spherical',coordinates:['t','r','theta','phi'],metric:'[-1,1,r^2,r^2*sin(theta)^2]',dependencies:[]},
{name:'schwarzschild',label:'Schwarzschild · mass M',coordinates:['t','r','theta','phi'],metric:'[-(1-2*M/r),1/(1-2*M/r),r^2,r^2*sin(theta)^2]',dependencies:[]},
{name:'flrwflat',label:'Spatially flat FLRW · a(t)',coordinates:['t','x','y','z'],metric:'[-1,a^2,a^2,a^2]',dependencies:[{name:'a',args:['t']}]},
{name:'sphere2',label:'Unit two-sphere',coordinates:['theta','phi'],metric:'[1,sin(theta)^2]',dependencies:[]}
];
const math=new Set(['sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','exp','log','sqrt','abs','gamma','diff']);
function validate(p){if(!p||!/^([A-Za-z][A-Za-z0-9_]*)$/.test(p.name)||typeof p.label!=='string'||p.label.length>120||!Array.isArray(p.coordinates)||p.coordinates.length<2||p.coordinates.length>4||new Set(p.coordinates).size!==p.coordinates.length||p.coordinates.some(x=>typeof x!=='string'||x==='g'||! /^[A-Za-z][A-Za-z0-9_]*$/.test(x))||typeof p.metric!=='string'||p.metric.length>12000||!Array.isArray(p.dependencies))throw Error('Use a preset name, 2–4 unique coordinates, and a metric array.');for(const d of p.dependencies)if(!d||d.name==='g'||! /^[A-Za-z][A-Za-z0-9_]*$/.test(d.name)||!Array.isArray(d.args)||!d.args.length||new Set(d.args).size!==d.args.length||d.args.some(x=>!p.coordinates.includes(x)))throw Error('Function dependencies must use the preset coordinates.');if(new Set(p.dependencies.map(d=>d.name)).size!==p.dependencies.length)throw Error('Duplicate function dependency.');if(root.parseTensor){const allowed=new Set([...math,...p.dependencies.map(d=>d.name)]),walk=a=>{if(a.kind==='call'&&!allowed.has(a.name))throw Error('Metric expressions support mathematical functions and declared dependencies only.');if(a.kind==='binary'&&a.op==='=')throw Error('Enter component expressions, not equations.');if(a.a)walk(a.a);if(a.b)walk(a.b);for(const x of a.args||a.items||[])walk(x);};const a=root.parseTensor(p.metric);if(a.kind!=='list')throw Error('Enter a diagonal array or symmetric matrix.');const n=p.coordinates.length;if(a.items.length!==n||a.items.some(x=>x.kind==='list')&&!a.items.every(x=>x.kind==='list'&&x.items.length===n))throw Error('Metric shape must match the coordinate count.');walk(a);}return structuredClone(p);}
root.DefaultMetrics=defaults;root.validateMetricPreset=validate;
if(!root.TensorKernel)return;
const Base=root.TensorKernel;
class MetricKernel extends Base{
 reset(){const presets=this.metricPresets;super.reset();this.metricPresets=presets||new Map(defaults.map(p=>[p.name,p]));}
 setMetricPresets(custom){if(!Array.isArray(custom)||custom.length>100)throw Error('At most 100 custom metrics are supported.');const all=new Map(defaults.map(p=>[p.name,structuredClone(p)]));for(const raw of custom){const p=validate(raw);if(all.has(p.name))throw Error('Preset names must be unique; built-in names cannot be overwritten.');all.set(p.name,p);}this.metricPresets=all;}
 eval(a){if(a.kind==='name'&&a.value==='g')throw Error('g denotes the metric tensor. Use indexed notation g{_a _b} or g{^a ^b}.');if(a.kind==='call'&&a.name==='loadmetric'){if(a.args.length!==1||a.args[0].kind!=='name')throw Error('Use loadmetric(name), for example loadmetric(minkowskicart).');const p=this.metricPresets.get(a.args[0].value);if(!p)throw Error('Unknown metric preset. Open Popular metrics to see available names.');validate(p);if(this.coordinates&&JSON.stringify(this.coordinates)!==JSON.stringify(p.coordinates))throw Error('This preset uses different coordinates. Run restart first, or open a new worksheet.');this.setDimension(p.coordinates.length);this.setCoordinates(p.coordinates);for(const d of p.dependencies){const current=this.dependencies.get(d.name);if(current&&JSON.stringify(current)===JSON.stringify(d.args))continue;super.eval(root.parseTensor('difalias(['+d.args.join(',')+'],'+d.name+')'));}return this.defineMetric([root.parseTensor(p.metric)]);}return super.eval(a);}
 run(source){
  const clean=source.replace(/#[^\n]*/g,'');
  if(/\bg\s*(?:\{[^}]*\}\s*)?:=/.test(clean))throw Error('g is reserved for the active metric. Use metric(...) or loadmetric(...) to define geometry.');
  if(/\bloadmetric\s*:=/.test(clean))throw Error('loadmetric is a reserved command.');
  return super.run(source);
 }
}
root.TensorKernel=MetricKernel;
})(globalThis);
