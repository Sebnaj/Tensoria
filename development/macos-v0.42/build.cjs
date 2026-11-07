'use strict';
// Isolated v0.42 overlay. Does not modify any earlier version.
const fs=require('node:fs'),path=require('node:path');
const base=require('../macos-v0.41/build.cjs');
const to=path.join(__dirname,'.preview');
if(fs.existsSync(to))fs.rmSync(to,{recursive:true,force:true});
fs.cpSync(base.to,to,{recursive:true});
const project=path.join(to,'Tensoria.xcodeproj','project.pbxproj');
const engine=path.join(to,'TensorWorksheetMac','Resources','Engine');
const swift=path.join(to,'TensorWorksheetMac','TensorWorksheetMacApp.swift');
const packaging=path.join(to,'package-dmg.sh');
function one(src,oldText,newText,label){if(src.split(oldText).length!==2)throw Error('v0.42 source changed: '+label);return src.replace(oldText,newText);}
function count(src,oldText,newText,n,label){if(src.split(oldText).length!==n+1)throw Error('v0.42 count changed: '+label);return src.split(oldText).join(newText);}
let pbx=fs.readFileSync(project,'utf8');
pbx=count(pbx,'MARKETING_VERSION = 0.41.0;','MARKETING_VERSION = 0.42.0;',2,'Xcode version');
fs.writeFileSync(project,pbx);
let packageScript=fs.readFileSync(packaging,'utf8');
const dmgName41='Tensoria-v0.41-'+'$'+'{MACHINE}-unsigned.dmg';
const dmgName42='Tensoria-v0.42-'+'$'+'{MACHINE}-unsigned.dmg';
packageScript=one(packageScript,dmgName41,dmgName42,'local DMG filename');
if(packageScript.includes("Tensoria 0.41'"))packageScript=one(packageScript,"Tensoria 0.41'","Tensoria 0.42'",'local DMG volume');
fs.writeFileSync(packaging,packageScript);
let native=fs.readFileSync(swift,'utf8');
if(!native.includes('let previous = view.selectedRange()')||
   !native.includes('view.setSelectedRange(NSRange(location: insertion, length: count))')||
   native.includes('view.selectedRanges = selection.filter'))throw Error('Missing v0.41 safe NSTextView selection fix.');

// Prevent previously scheduled focus/caret updates from targeting a removed tab.
native=one(native,'    static func dismantleNSView(_ scroll: NSScrollView, coordinator: Coordinator) {\n',
  '    static func dismantleNSView(_ scroll: NSScrollView, coordinator: Coordinator) {\n        coordinator.isDismantled = true\n        coordinator.caretPlacementScheduled = false\n','editor dismantle');
const start=native.indexOf('private struct SyntaxEditor: NSViewRepresentable {');
const end=native.indexOf('// AppKit line-number gutter.',start);
if(start<0||end<0)throw Error('Missing editor section');
let editor=native.slice(start,end);
editor=one(editor,'    final class Coordinator: NSObject, NSTextViewDelegate {\n',
  '    final class Coordinator: NSObject, NSTextViewDelegate {\n        var isDismantled = false\n','coordinator life');
editor=one(editor,'    func updateNSView(_ scroll: NSScrollView, context: Context) {\n        context.coordinator.parent = self\n',
  '    func updateNSView(_ scroll: NSScrollView, context: Context) {\n        guard !context.coordinator.isDismantled else { return }\n        context.coordinator.parent = self\n','stale view guard');
editor=one(editor,'                      coordinator?.parent.isSelected == true else { return }',
  '                      coordinator?.parent.isSelected == true,\n                      coordinator?.isDismantled == false else { return }','stale focus guard');
editor=one(editor,'                guard let coordinator else { return }',
  '                guard let coordinator, !coordinator.isDismantled else { return }','stale caret guard');
native=native.slice(0,start)+editor+native.slice(end);

// Save each document's URL in recovery metadata; keep the .tw schema untouched.
native=one(native,'    private struct Recovery: Codable { var documents: [WorksheetDocument]; var selectedID: UUID? }',
  '    private struct Recovery: Codable { var documents: [WorksheetDocument]; var selectedID: UUID?; var filePaths: [String: URL]? }','recovery format');
native=one(native,'            let data = try JSONEncoder().encode(Recovery(documents: documents, selectedID: selectedID))',
  [
    '            var paths: [String: URL] = [:]',
    '            for document in documents {',
    '                if let url = document.fileURL { paths[document.id.uuidString] = url }',
    '            }',
    '            let data = try JSONEncoder().encode(Recovery(documents: documents, selectedID: selectedID, filePaths: paths))'
  ].join('\n'),'recovery serialization');
native=one(native,'        documents = saved.documents\n        selectedID = saved.selectedID.flatMap',
  [
    '        documents = saved.documents',
    '        var seenDocuments = Set<UUID>()',
    '        for index in documents.indices {',
    '            var document = documents[index]',
    '            if let url = saved.filePaths?[document.id.uuidString],',
    '               FileManager.default.fileExists(atPath: url.path) { document.fileURL = url }',
    '            if !seenDocuments.insert(document.id).inserted { document.id = UUID() }',
    '            if document.cells.isEmpty { document.cells = [CalculationCell()] }',
    '            var seenCells = Set<UUID>()',
    '            for cellIndex in document.cells.indices {',
    '                if !seenCells.insert(document.cells[cellIndex].id).inserted { document.cells[cellIndex].id = UUID() }',
    '            }',
    '            // Restored work must ask to be saved before being discarded.',
    '            document.modified = true',
    '            documents[index] = document',
    '        }',
    '        selectedID = saved.selectedID.flatMap'
  ].join('\n'),'safe recovery');

// Open .tw and Open Recent reject malformed document IDs, empty cells, giant files.
const readOld='try JSONDecoder().decode(WorksheetDocument.self, from: Data(contentsOf: url))';
native=count(native,readOld,'try readValidatedWorksheet(at: url)',2,'Open/Open Recent');
const openAnchor='    func open() {\n';
const validator=[
  '    private func readValidatedWorksheet(at url: URL) throws -> WorksheetDocument {',
  '        if let size = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize, size > 128_000_000 {',
  '            throw NSError(domain: "Tensoria", code: 42, userInfo: [NSLocalizedDescriptionKey: "Worksheet exceeds the 128 MB safety limit."])',
  '        }',
  '        let document = try JSONDecoder().decode(WorksheetDocument.self, from: Data(contentsOf: url))',
  '        guard document.formatVersion == 1, !document.cells.isEmpty,',
  '              document.cells.count <= 4_096,',
  '              Set(document.cells.map { $0.id }).count == document.cells.count else {',
  '            throw NSError(domain: "Tensoria", code: 43, userInfo: [NSLocalizedDescriptionKey: "Invalid worksheet: unsupported version, empty document, duplicate cell IDs or too many cells."])',
  '        }',
  '        return document',
  '    }',
  ''
].join('\n');
native=one(native,openAnchor,validator+openAnchor,'Open file validator');

// Start errors cannot leave a busy/active request or orphaned process.
native=one(native,'        } catch { showError(error) }\n    }\n    private func decodeMetric(_ raw: Any?)',
  [
    '        } catch {',
    '            if let requestID = activeRequest {',
    '                requests.removeValue(forKey: requestID)',
    '                pendingAdvance.removeValue(forKey: requestID)',
    '            }',
    '            activeRequest = nil; runningDocument = nil; startedAt = nil',
    '            activeCalculationIndex = nil; busy = false',
    '            timeoutWork?.cancel(); timeoutWork = nil; tick?.cancel()',
    '            bridge.stop(); bridges.removeValue(forKey: documentID)',
    '            showError(error)',
    '        }',
    '    }',
    '    private func decodeMetric(_ raw: Any?)'
  ].join('\n'),'run startup cleanup');
const fBegin='        if message["type"] as? String == "fatal" || message["type"] as? String == "terminated" {\n';
const fEnd='        if let toolID = message["id"] as? String,';
const fi=native.indexOf(fBegin),fj=native.indexOf(fEnd,fi);
if(fi<0||fj<0||native.indexOf(fBegin,fi+1)>=0)throw Error('Missing fatal handler boundary');
native=native.slice(0,fi)+[
 '        if message["type"] as? String == "fatal" || message["type"] as? String == "terminated" {',
 '            guard runningDocument == documentID else { return }',
 '            let diagnostic = message["error"] as? String ?? "Engine stopped unexpectedly."',
 '            if let i = documents.firstIndex(where: { $0.id == documentID }),',
 '               let j = activeCalculationIndex, documents[i].cells.indices.contains(j) {',
 '                documents[i].cells[j].error = diagnostic',
 '                documents[i].cells[j].stale = true',
 '                documents[i].modified = true',
 '                selectedID = documentID',
 '                selectedCellID = documents[i].cells[j].id',
 '                cursorAtEndCellID = documents[i].cells[j].id',
 '            }',
 '            if let id = activeRequest { pendingAdvance.removeValue(forKey: id); requests.removeValue(forKey: id) }',
 '            busy = false; tick?.cancel(); timeoutWork?.cancel(); timeoutWork = nil',
 '            activeCalculationIndex = nil; activeRequest = nil; runningDocument = nil; startedAt = nil',
 '            bridges[documentID]?.stop(); bridges.removeValue(forKey: documentID)',
 '            status = "Stopped: " + diagnostic',
 '            scheduleRecovery()',
 '            return',
 '        }',
 ''
].join('\n')+native.slice(fj);
native=one(native,'              let (requestedDocumentID, _) = requests.removeValue(forKey: requestID),',
  '              let (requestedDocumentID, wasRunAll) = requests.removeValue(forKey: requestID),','retain Run All flag');
native=one(native,
 '        busy = false; tick?.cancel(); timeoutWork?.cancel(); timeoutWork = nil; activeCalculationIndex = nil\n        activeRequest = nil; runningDocument = nil; startedAt = nil\n        let advanceID = pendingAdvance.removeValue(forKey: requestID)',
 '        let lastRunningIndex = activeCalculationIndex\n        busy = false; tick?.cancel(); timeoutWork?.cancel(); timeoutWork = nil; activeCalculationIndex = nil\n        activeRequest = nil; runningDocument = nil; startedAt = nil\n        let advanceID = pendingAdvance.removeValue(forKey: requestID)',
 'reply retains progress cell');
native=one(native,
 '        if message["ok"] as? Bool != true {\n            status = message["error"] as? String ?? "Unknown engine error"\n            if let cellID = advanceID { selectedID = documentID; selectedCellID = cellID; cursorAtEndCellID = cellID }\n            return\n        }',
 [
 '        if message["ok"] as? Bool != true {',
 '            let diagnostic = message["error"] as? String ?? "Unknown engine error"',
 '            let candidateIndex = (message["index"] as? Int) ?? lastRunningIndex ?? advanceID.flatMap { cellID in',
 '                documents[i].cells.firstIndex(where: { $0.id == cellID })',
 '            }',
 '            if let j = candidateIndex, documents[i].cells.indices.contains(j) {',
 '                documents[i].cells[j].error = diagnostic',
 '                documents[i].cells[j].stale = true',
 '                documents[i].modified = true',
 '                selectedID = documentID',
 '                selectedCellID = documents[i].cells[j].id',
 '                cursorAtEndCellID = documents[i].cells[j].id',
 '                if wasRunAll {',
 '                    for next in documents[i].cells.indices where next > j && documents[i].cells[next].kind == .calculation {',
 '                        documents[i].cells[next].stale = true',
 '                    }',
 '                }',
 '                status = "Stopped at cell " + String(j + 1) + ": " + diagnostic',
 '            } else { status = "Stopped: " + diagnostic }',
 '            scheduleRecovery()',
 '            return',
 '        }'
 ].join('\n'),'inline engine failure');
fs.writeFileSync(swift,native);
console.log('Tensoria v0.42 Xcode project (local): '+to);
module.exports={to,engine,project};
