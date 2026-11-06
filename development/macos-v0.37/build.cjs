'use strict';
/* Create an isolated, reproducible Xcode source tree; never modify macos/. */
const fs=require('node:fs'),path=require('node:path');
const root=__dirname;
function build(source=path.resolve(root,'../../macos'),destination=path.join(root,'.preview')){
 const from=path.resolve(source),to=path.resolve(destination);
 if(from===to||to.startsWith(from+path.sep)||from.startsWith(to+path.sep))throw Error('Source and preview must be disjoint.');
 const original=path.join(from,'Tensoria.xcodeproj','project.pbxproj');
 if(!fs.existsSync(original))throw Error('Missing Tensoria macOS baseline project.');
 if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
 fs.cpSync(from,to,{recursive:true,filter:sourcePath=>!['.git','.preview','DerivedData','build','node_modules'].includes(path.basename(sourcePath))});
 const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
 const contents=fs.readFileSync(project,'utf8');
 const matches=contents.match(/MARKETING_VERSION\s*=\s*[^;]+;/g)||[];
 if(matches.length!==2)throw Error('Unexpected Xcode version settings.');
 fs.writeFileSync(project,contents.replace(/MARKETING_VERSION\s*=\s*[^;]+;/g,'MARKETING_VERSION = 0.37.0;'));
 fs.copyFileSync(path.join(root,'package-dmg.sh'),path.join(to,'package-dmg.sh'));
 fs.chmodSync(path.join(to,'package-dmg.sh'),0o755);
 return {from,to,project};
}
if(require.main===module)console.log(build().to);
module.exports={build};
