'use strict';
/* Local-only Tensoria macOS 0.51b source overlay.
   Does NOT build a DMG, execute GitHub Actions, or modify stable releases. */
const fs=require('node:fs'),path=require('node:path');
const previous=require('../macos-v0.51/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});fs.cpSync(previous.to,to,{recursive:true});
function once(file,oldText,newText){const old=fs.readFileSync(file,'utf8'),hits=old.split(oldText).length-1;
 if(hits!==1)throw Error('0.51b source mismatch ('+hits+' anchors): '+file+' / '+oldText.slice(0,50));
 fs.writeFileSync(file,old.replace(oldText,newText));}
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
fs.copyFileSync(path.join(__dirname,'algebra-051b.js'),path.join(engine,'algebra-051b.js'));
once(path.join(engine,'bridge.cjs'),"'algebra-051','session'","'algebra-051b','session'");
const session=path.join(engine,'session.js');
const assumptionsAnchor="if('symbolAssumptions' in this.snapshot() && !Object.prototype.hasOwnProperty.call(v.kernel,'symbolAssumptions'))v.kernel.symbolAssumptions=new Map();";
once(session,assumptionsAnchor,assumptionsAnchor+"\n   if('symbolFacts' in this.snapshot() && !Object.prototype.hasOwnProperty.call(v.kernel,'symbolFacts'))v.kernel.symbolFacts=new Map([...v.kernel.symbolAssumptions].map(([symbol,kind])=>[symbol,new Set([kind])]));");
const proj=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
let pbx=fs.readFileSync(proj,'utf8');const n=pbx.split('MARKETING_VERSION = 0.51.0;').length-1;
if(n!==2)throw Error('Expected exactly two v0.51 project version markers; got '+n);
fs.writeFileSync(proj,pbx.replaceAll('MARKETING_VERSION = 0.51.0;','MARKETING_VERSION = 0.51.1;'));
const swift=path.join(to,'TensorWorksheetMac','TensorWorksheetMacApp.swift');
once(swift,'Ready · Tensoria v0.51 DEV','Ready · Tensoria v0.51b DEV');
once(swift,'Text("ver. 0.51 DEV")','Text("ver. 0.51b DEV")');
once(swift,'Tensoria version 0.51 development','Tensoria version 0.51b development');
// Existing native Metric Studio already supports replacing custom metrics with
// automatic g_ij/g_ji mirroring and invalidates all prior symbolic snapshots.
// Add actual cell reordering (rather than keyboard selection navigation).
const func=`    /// Reorder an existing worksheet cell without changing its identity or source.
    /// Calculation results are preserved for inspection but marked outdated.
    func moveCell(_ cellID: UUID, by offset: Int) {
        guard !busy, let i = selectedIndex,
              let index = documents[i].cells.firstIndex(where: { $0.id == cellID }) else { return }
        let destination = index + offset
        guard documents[i].cells.indices.contains(destination) else { return }
        documents[i].cells.swapAt(index, destination)
        selectedCellID = cellID
        documents[i].modified = true
        invalidateSymbolicState(documentIndex: i)
        status = "Cell moved · Run All to rebuild dependent calculations"
        scheduleRecovery()
    }

`;
once(swift,'    func moveCellSelection(by offset: Int) {',func+'    func moveCellSelection(by offset: Int) {');
const oldButton='                Button(role: .destructive) { model.removeCell(cell.id) } label: { Image(systemName: "trash") }';
const newButtons=`                Button { model.moveCell(cell.id, by: -1) } label: { Image(systemName: "arrow.up") }
                    .help("Move cell up").disabled(model.busy || index == 0)
                Button { model.moveCell(cell.id, by: 1) } label: { Image(systemName: "arrow.down") }
                    .help("Move cell down").disabled(model.busy || index + 1 >= model.currentCells.count)
`+oldButton;
once(swift,oldButton,newButtons);
// Native command Help exposes the verified 0.51b algebra features.
const panels=path.join(to,'TensorWorksheetMac','TensoriaPanels.swift');
const helpEntry='         .init(command:"simplify(expr)",summary:"Simplify an expression using the current level.",category:"Algebra"),';
const newHelp=`         .init(command:"together(1/x+1/y)",summary:"Combine bounded rational expressions while preserving denominator conditions.",category:"Algebra"),
         .init(command:"fullsimplify(expr)",summary:"Apply verified bounded algebraic simplifications.",category:"Algebra"),
         .init(command:"apart(x/(x^2-1),x)",summary:"Partial fractions with distinct rational poles; rejects unsupported cases.",category:"Algebra"),
         .init(command:"rewrite(x^4,x^2=y)",summary:"Rewrite algebraically under a validated scalar relation.",category:"Algebra"),
         .init(command:"cse((x+y)^2+(x+y)^3)",summary:"Display reusable common subexpressions; does not assign worksheet variables.",category:"Algebra"),
`;
once(panels,helpEntry,newHelp+helpEntry);
// Local DMG name only; this script does not create or sign an installer.
const dmg=path.join(to,'package-dmg.sh');
let sh=fs.readFileSync(dmg,'utf8').replaceAll('Tensoria-v0.51-dev-${MACHINE}-unsigned.dmg','Tensoria-v0.51b-dev-${MACHINE}-unsigned.dmg').replaceAll("-volname 'Tensoria 0.51 DEV'","-volname 'Tensoria 0.51b DEV'");
fs.writeFileSync(dmg,sh);
console.log('PASS: macOS 0.51b local-source overlay generated; stable v0.50 remains untouched.');
module.exports={to};
