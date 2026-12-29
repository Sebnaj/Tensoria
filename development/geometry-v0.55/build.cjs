// Create a separate Xcode preview from the experimental updater overlay.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {to:base}=require('../macos-v0.51m-updater/build.cjs');
const to=path.join(__dirname,'.preview');
fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(base,to,{recursive:true});
const engine=path.join(to,'TensorWorksheetMac/Resources/Engine');
function edit(file,a,b){
 const p=path.join(to,file),src=fs.readFileSync(p,'utf8');
 if(!src.includes(a))throw Error('Missing build anchor: '+a);
 fs.writeFileSync(p,src.replaceAll(a,b));
}
edit('TensorWorksheetMac/Resources/Engine/tensors.js',"this.checkShape(matrix,2);for(let i=0;i<n;i++)","this.checkShape(matrix,2);if(this.tryBlock055?.(matrix))return 'Metric defined (4 dimensions)';for(let i=0;i<n;i++)");
const last=path.join(engine,'factor-051l.js');
if(!fs.readFileSync(path.join(engine,'bridge.cjs'),'utf8').includes("'factor-051l','session'"))throw Error('Unexpected native module order');
// Preserve the Xcode resources list by bundling the shared module in its last geometry file.
fs.appendFileSync(last,'\n;\n'+fs.readFileSync(path.resolve(__dirname,'../../web/dist/exact-052.js'),'utf8'));
edit('Tensoria.xcodeproj/project.pbxproj','MARKETING_VERSION = 0.51.13;','MARKETING_VERSION = 0.55.0;');
edit('TensorWorksheetMac/TensorWorksheetMacApp.swift','0.51m DEV','0.55 DEV');
edit('TensorWorksheetMac/TensorWorksheetMacApp.swift','0.51m experimental development','0.55 experimental development');

// Keep the original 0.46LF two-phase teardown; move the first phase outside
// AppKit button and sheet callbacks and reserve the ID before confirmation.
const appFile=path.join(to,'TensorWorksheetMac/TensorWorksheetMacApp.swift');
let swift=fs.readFileSync(appFile,'utf8');
function patch(before,after){
 if(swift.split(before).length!==2)throw Error('Close patch anchor mismatch: '+before);
 swift=swift.replace(before,()=>after);
}
patch('        if document.modified {\n            let alert = NSAlert()',`        closingDocumentIDs046LF.insert(id)
        if document.modified {
            let alert = NSAlert()`);
patch('                    guard response == .alertSecondButtonReturn else { return }',`                    guard response == .alertSecondButtonReturn else {
                        self?.closingDocumentIDs046LF.remove(id)
                        return
                    }`);
patch('            if alert.runModal() != .alertSecondButtonReturn { return }\n        }\n        finishClosingDocument046LF(id)',`            if alert.runModal() != .alertSecondButtonReturn {
                closingDocumentIDs046LF.remove(id)
                return
            }
        }
        finishClosingDocument046LF(id)`);
patch(`        guard !busy, !closingDocumentIDs046LF.contains(id),
              let index = documents.firstIndex(where: { $0.id == id }) else { return }`,`        DispatchQueue.main.async { [weak self] in
            self?.commitTabClose052(id)
        }
    }

    private func commitTabClose052(_ id: UUID) {
        guard closingDocumentIDs046LF.contains(id) else { return }
        guard !busy, let index = documents.firstIndex(where: { $0.id == id }) else {
            closingDocumentIDs046LF.remove(id)
            return
        }`);
patch(`        closingDocumentIDs046LF.insert(id)

        // Ensure the replacement`,`        // Release the editor before changing the document collection.
        if wasSelected, let window = NSApp.keyWindow,
           window.firstResponder is NSTextView, !window.makeFirstResponder(nil) {
            closingDocumentIDs046LF.remove(id)
            return
        }

        // Ensure the replacement`);
patch(`                if let window = NSApp.keyWindow,
                   window.firstResponder is NSTextView {
                    window.makeFirstResponder(nil)
                }
                selectedID = survivor.id`,`                selectedID = survivor.id`);
patch('            self.bridges.removeValue(forKey: id)?.stop()',`            if let engine = self.bridges.removeValue(forKey: id) {
                engine.onMessage = nil
                engine.stop()
            }`);
patch('            if wasSelected { self.loadCheckpointsAfterClose046LF(for: survivor.id) }','            if wasSelected && self.selectedID == survivor.id { self.loadCheckpointsAfterClose046LF(for: survivor.id) }');
patch('struct CalculationResult: Codable, Identifiable {', 'struct CalculationResult: Codable, Identifiable {\n    var forms055: [String]? = nil');
patch('case id, input, value, latex, assignment, milliseconds, conditions','case id, input, value, latex, assignment, milliseconds, conditions, forms055');
patch('CalculationResult(input: result["input"]', 'CalculationResult(forms055: result["forms055"] as? [String], input: result["input"]');
patch('if mathOutput && !result.latex.isEmpty {',`if let forms = result.forms055, forms.count == 4 {
                            GeometryForms055(forms: forms)
                        }
                        if mathOutput && !result.latex.isEmpty {`);
swift+=`
private struct GeometryForms055: View {
    let forms: [String]
    @State private var mode = 2
    var body: some View {
        VStack(alignment: .leading) {
            Picker("Forma", selection: $mode) {
                Text("Original").tag(0)
                Text("Simplificada").tag(1)
                Text("Factorizada").tag(2)
                Text("Compacta").tag(3)
            }.pickerStyle(.segmented).labelsHidden()
            HStack {
                ScrollView(.horizontal) {
                    Text(forms[mode]).font(.system(.body, design: .monospaced)).textSelection(.enabled)
                }
                Button("Copiar forma") {
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(forms[mode], forType: .string)
                }
            }
        }
    }
}
`;
const session=path.join(engine,'session.js');
fs.writeFileSync(session,fs.readFileSync(session,'utf8')
 .replace('riccisquared|weylsquared','transformmetric|chartscalar|limitcheck|limitmetric|verifygeometry|riccisquared|weylsquared')
 .replace('simplify|assumptions','refine|simplify|assumptions'));

fs.writeFileSync(appFile,swift);

require('node:child_process').execFileSync(process.execPath,['--check',last]);
console.log('0.55 Xcode: '+path.join(to,'Tensoria.xcodeproj'));
module.exports={to};

