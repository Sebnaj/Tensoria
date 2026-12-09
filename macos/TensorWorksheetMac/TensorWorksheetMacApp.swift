import SwiftUI
import AppKit
import UniformTypeIdentifiers
import Combine

// Focused scene routing keeps each Mac window independent.
private struct ActiveWorkspaceKey: FocusedValueKey { typealias Value = WorkspaceModel }
extension FocusedValues { var activeWorkspace: WorkspaceModel? { get { self[ActiveWorkspaceKey.self] } set { self[ActiveWorkspaceKey.self] = newValue } } }

private let twType = UTType(filenameExtension: "tw") ?? .json

struct CalculationResult: Codable, Identifiable {
    var id = UUID()
    var input: String
    var value: String
    var latex: String
    var assignment: String?
    var milliseconds: Double?
    var conditions: [String]

    enum CodingKeys: String, CodingKey { case id, input, value, latex, assignment, milliseconds, conditions }
}

enum WorksheetCellKind: String, Codable { case calculation, text }

struct CalculationCell: Codable, Identifiable {
    var id = UUID()
    var source: String = ""
    var kind: WorksheetCellKind = .calculation
    var results: [CalculationResult] = []
    var error: String? = nil
    var stale = false
    var collapsed = false
    enum CodingKeys: String, CodingKey { case id, source, kind, results, error, stale, collapsed }
    init(id: UUID = UUID(), source: String = "", kind: WorksheetCellKind = .calculation, results: [CalculationResult] = [], error: String? = nil, stale: Bool = false, collapsed: Bool = false) {
        self.id = id; self.source = source; self.kind = kind; self.results = results; self.error = error; self.stale = stale; self.collapsed = collapsed
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        source = try c.decodeIfPresent(String.self, forKey: .source) ?? ""
        kind = try c.decodeIfPresent(WorksheetCellKind.self, forKey: .kind) ?? .calculation
        results = try c.decodeIfPresent([CalculationResult].self, forKey: .results) ?? []
        error = try c.decodeIfPresent(String.self, forKey: .error)
        stale = try c.decodeIfPresent(Bool.self, forKey: .stale) ?? false
        collapsed = try c.decodeIfPresent(Bool.self, forKey: .collapsed) ?? false
    }
}

// Inspector metadata is supplied by the executing symbolic engine, not inferred
// from a preset or a hard-coded example. Optional for backwards-compatible .tw files.
struct MetricDetails: Codable {
    var name: String?
    var dimension: Int
    var coordinates: [String]
    var matrix: [[String]]
    var diagonal: Bool
    var dependencies: [String]
}

struct WorksheetDocument: Codable, Identifiable {
    var formatVersion = 1
    var id = UUID()
    var title = "Untitled Worksheet"
    var cells: [CalculationCell] = [CalculationCell(source: "f := r^2 - 2*M*r;\ndiff(f,r);"), CalculationCell(source: "factor(x^2-1);")]
    var fileURL: URL? = nil
    var modified = false
    // Versioned v0.9 engine packet, preserved across native .tw saves and autosave recovery.
    // Legacy .tw worksheets decode normally because this field is optional.
    var symbolicState: String? = nil
    var metricDetails: MetricDetails? = nil
    enum CodingKeys: String, CodingKey { case formatVersion, id, title, cells, symbolicState, metricDetails }
}

/// A persistent, local Node process hosts the browser v0.9 WASM engine.
/// The SwiftUI views do not use a web browser or run a local HTTP server.
final class EngineBridge {
    var onMessage: (([String: Any]) -> Void)?
    private var process: Process?
    private var stdin: FileHandle?
    private let serialQueue = DispatchQueue(label: "tensorworksheet.engine.write")
    private var outputBuffer = Data()

    func start() throws {
        if process?.isRunning == true { return }
        guard let engine = Bundle.main.resourceURL?.appendingPathComponent("Engine/bridge.cjs"),
              FileManager.default.fileExists(atPath: engine.path) else {
            throw NSError(domain: "Tensoria", code: 1,
                          userInfo: [NSLocalizedDescriptionKey: "Bundled v0.9 engine is missing."])
        }
        let packaged = Bundle.main.resourceURL?.appendingPathComponent("Runtime/node").path ?? ""
        let nvmRoot = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".nvm/versions/node", isDirectory: true)
        let nvmVersions = ((try? FileManager.default.contentsOfDirectory(atPath: nvmRoot.path)) ?? [])
            .sorted(by: >).map { nvmRoot.appendingPathComponent($0).appendingPathComponent("bin/node").path }
        let nodeCandidates = [packaged, "/opt/homebrew/bin/node", "/usr/local/bin/node"] + nvmVersions + ["/usr/bin/node"]
        let node = nodeCandidates.first { FileManager.default.isExecutableFile(atPath: $0) }
        guard let node else {
            throw NSError(domain: "Tensoria", code: 2,
                          userInfo: [NSLocalizedDescriptionKey: "Node.js runtime missing. Use package-mac-app.sh to bundle Node into a standalone app, or install Node.js for Xcode development."])
        }
        let task = Process()
        task.executableURL = URL(fileURLWithPath: node)
        task.arguments = [engine.path]
        task.currentDirectoryURL = engine.deletingLastPathComponent()
        let inputPipe = Pipe(), outputPipe = Pipe(), errorPipe = Pipe()
        task.standardInput = inputPipe
        task.standardOutput = outputPipe
        task.standardError = errorPipe
        task.terminationHandler = { [weak self] terminated in
            DispatchQueue.main.async {
                self?.onMessage?(["type": "terminated", "error": "Engine stopped (exit \(terminated.terminationStatus))."])
            }
        }
        try task.run()
        process = task
        stdin = inputPipe.fileHandleForWriting
        outputPipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let chunk = handle.availableData
            guard !chunk.isEmpty else { return }
            self?.serialQueue.async { self?.consume(chunk) }
        }
        errorPipe.fileHandleForReading.readabilityHandler = { handle in
            let chunk = handle.availableData
            if !chunk.isEmpty, let message = String(data: chunk, encoding: .utf8) {
                NSLog("Tensoria engine: %@", message)
            }
        }
    }

    private func consume(_ chunk: Data) {
        outputBuffer.append(chunk)
        while let lineBreak = outputBuffer.firstIndex(of: 10) {
            let line = outputBuffer.prefix(upTo: lineBreak)
            outputBuffer.removeSubrange(...lineBreak)
            guard let object = try? JSONSerialization.jsonObject(with: Data(line)) as? [String: Any] else { continue }
            DispatchQueue.main.async { [weak self] in self?.onMessage?(object) }
        }
    }

    func send(_ payload: [String: Any]) throws {
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let stdin else { throw NSError(domain: "Tensoria", code: 3, userInfo: [NSLocalizedDescriptionKey: "Engine is not running."]) }
        serialQueue.async { try? stdin.write(contentsOf: data + Data([10])) }
    }

    func stop() {
        process?.terminationHandler = nil
        if process?.isRunning == true { process?.terminate() }
        process = nil
        stdin = nil
    }
    deinit { stop() }
}

@MainActor final class WorkspaceModel: ObservableObject {
    @Published var documents: [WorksheetDocument] = [WorksheetDocument()]
    @Published var selectedID: UUID?
    @Published var selectedCellID: UUID?
    @Published var editingCellID: UUID?
    @Published var cursorAtEndCellID: UUID?
    @Published var status = "Ready · native SwiftUI interface"
    @Published var busy = false
    @Published var scientificInspection: ScientificInspection?
    @Published var identityReport: IdentityVerification?
    @Published var scientificCheckpoints: [WorksheetCheckpoint] = []
    @Published var scientificStatus = "Inspect the saved session to see its definitions."
    private var scientificRequests: [String: UUID] = [:]
    private var bridges: [UUID: EngineBridge] = [:]
    // Native metric presets are retained separately from browser localStorage.
    private var customMetricPresets: [[String: Any]] = []
    var customMetricNames: [String] { customMetricPresets.compactMap { $0["name"] as? String } }
    func importMetricPresets() {
        guard !busy else { status = "Stop the current calculation before changing presets"; return }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        panel.message = "Select a JSON array of custom metric definitions"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            let bytes = try Data(contentsOf: url)
            guard let presets = try JSONSerialization.jsonObject(with: bytes) as? [[String: Any]],
                  presets.count <= 100,
                  presets.allSatisfy({ $0["name"] is String && $0["metric"] is String && $0["coordinates"] is [String] && $0["dependencies"] is [[String: Any]] && $0["label"] is String }) else {
                throw NSError(domain: "Tensoria", code: 20, userInfo: [NSLocalizedDescriptionKey: "Expected an array of named metric definitions (name, label, coordinates, metric, dependencies)."])
            }
            customMetricPresets = presets
            // The engine validates the complete definitions when the next worksheet runs.
            UserDefaults.standard.set(bytes, forKey: "TensoriaCustomMetrics")
            // Force engine instances to restart, otherwise their preset catalogs could be stale.
            for bridge in bridges.values { bridge.stop() }
            bridges.removeAll()
            for i in documents.indices {
            documents[i].symbolicState = nil
            for j in documents[i].cells.indices { documents[i].cells[j].stale = true }
        }
            status = "Imported \(presets.count) custom metrics · ready to use with loadmetric(name)"
        } catch { showError(error) }
    }
    var customMetricDefinitions: [[String: Any]] { customMetricPresets }
    // Generated from the exact bundled JavaScript DefaultMetrics registry at
    // packaging time, including 0.41's Kerr, Vaidya, LTB and Szekeres entries.
    // Built-ins are read-only; Metric Studio edits a user-owned copy instead.
    private static let builtinMetricCatalog: [[String: Any]] = {
        guard let url = Bundle.main.url(forResource: "builtin-metrics", withExtension: "json", subdirectory: "Engine"),
              let data = try? Data(contentsOf: url),
              let items = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
        return items
    }()
    var builtinMetricDefinitions: [[String: Any]] { Self.builtinMetricCatalog }
    var builtinMetricNames: [String] { Self.builtinMetricCatalog.compactMap { $0["name"] as? String } }
    func saveMetricPreset(_ preset: [String: Any], replacing oldName: String? = nil) throws {
        guard !busy else { throw NSError(domain: "Tensoria", code: 30, userInfo: [NSLocalizedDescriptionKey: "Stop calculations before editing the metric catalog."]) }
        guard let name = preset["name"] as? String,
              let label = preset["label"] as? String,
              let coords = preset["coordinates"] as? [String],
              let metric = preset["metric"] as? String,
              let dependencies = preset["dependencies"] as? [[String: Any]],
              name.range(of: "^[A-Za-z][A-Za-z0-9_]*$", options: .regularExpression) != nil,
              !label.isEmpty, label.count <= 120,
              (2...4).contains(coords.count), Set(coords).count == coords.count,
              coords.allSatisfy({ $0.range(of: "^[A-Za-z][A-Za-z0-9_]*$", options: .regularExpression) != nil }),
              metric.count < 12000, !metric.isEmpty,
              dependencies.allSatisfy({ ($0["name"] as? String) != nil && ($0["args"] as? [String]) != nil }) else {
            throw NSError(domain: "Tensoria", code: 31, userInfo: [NSLocalizedDescriptionKey: "Invalid metric definition. Provide 2–4 unique coordinates and valid component expressions."])
        }
        let builtin = Set(builtinMetricNames.map { $0.lowercased() })
        if builtin.contains(name.lowercased()) || customMetricPresets.contains(where: { ($0["name"] as? String)?.lowercased() == name.lowercased() && ($0["name"] as? String) != oldName }) {
            throw NSError(domain: "Tensoria", code: 32, userInfo: [NSLocalizedDescriptionKey: "Metric name already exists."])
        }
        var updated = customMetricPresets.filter { ($0["name"] as? String) != oldName }
        updated.append(preset)
        guard updated.count <= 100, JSONSerialization.isValidJSONObject(updated) else {
            throw NSError(domain: "Tensoria", code: 33, userInfo: [NSLocalizedDescriptionKey: "Metric catalog limit exceeded."])
        }
        let bytes = try JSONSerialization.data(withJSONObject: updated)
        UserDefaults.standard.set(bytes, forKey: "TensoriaCustomMetrics")
        customMetricPresets = updated
        for bridge in bridges.values { bridge.stop() }
        bridges.removeAll()
        // Existing symbolic snapshots retain the old metric registry. Clear them on catalog changes
        // while preserving source and displayed output; the user can Run All to rebuild safely.
        for i in documents.indices {
            documents[i].symbolicState = nil
            for j in documents[i].cells.indices { documents[i].cells[j].stale = true }
        }
        status = "Saved \(name). Run All to rebuild any active metric-dependent sessions."
        scheduleRecovery()
    }
    func deleteMetricPreset(_ name: String) {
        guard !busy else { return }
        customMetricPresets.removeAll { ($0["name"] as? String) == name }
        if let bytes = try? JSONSerialization.data(withJSONObject: customMetricPresets) {
            UserDefaults.standard.set(bytes, forKey: "TensoriaCustomMetrics")
        }
        for bridge in bridges.values { bridge.stop() }
        bridges.removeAll()
        for i in documents.indices {
            documents[i].symbolicState = nil
            for j in documents[i].cells.indices { documents[i].cells[j].stale = true }
        }
        status = "Deleted custom metric \(name). Previous source cells are unchanged."
        scheduleRecovery()
    }
    private var requests: [String: (UUID, Bool)] = [:]
    private var pendingAdvance: [String: UUID] = [:]
    private var activeCalculationIndex: Int? = nil
    private var timeoutWork: DispatchWorkItem?
    private var activeRequest: String?
    private var runningDocument: UUID?
    private var startedAt: Date?
    private var autosaveWork: DispatchWorkItem?
    private let windowID = UUID()
    private static var initialRecoveryClaimed = false
    private var undoSnapshots: [UUID: [CalculationCell]] = [:]
    @Published var executionTime: TimeInterval = 0
    private var tick: AnyCancellable?
    private var recoveryURL: URL {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Tensoria", isDirectory: true)
        try? FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
        return support.appendingPathComponent("recovery-\(windowID.uuidString).json")
    }
    private struct Recovery: Codable { var documents: [WorksheetDocument]; var selectedID: UUID? }
    private func scheduleRecovery() {
        guard UserDefaults.standard.object(forKey: "Tensoria.recoveryEnabled") as? Bool ?? true else { return }
        autosaveWork?.cancel()
        let work = DispatchWorkItem { [weak self] in
            Task { @MainActor [weak self] in self?.writeRecovery() }
        }
        autosaveWork = work
        let seconds = UserDefaults.standard.object(forKey: "Tensoria.autosaveInterval") as? Double ?? 30.0
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0.3, seconds), execute: work)
    }
    private func writeRecovery() {
        do {
            let data = try JSONEncoder().encode(Recovery(documents: documents, selectedID: selectedID))
            try data.write(to: recoveryURL, options: .atomic)
        } catch { status = "Autosave failed: \(error.localizedDescription)" }
    }
    private func restoreRecovery() {
        guard UserDefaults.standard.object(forKey: "Tensoria.restoreOnLaunch") as? Bool ?? true else { return }
        // Only the first window restores the most recent workspace; other windows start empty.
        guard !Self.initialRecoveryClaimed else { return }
        Self.initialRecoveryClaimed = true
        let folder = recoveryURL.deletingLastPathComponent()
        let candidates = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        let files = candidates.filter { $0.lastPathComponent.hasPrefix("recovery-") || $0.lastPathComponent == "recovery.json" }
        let newest = files.max { a, b in
            let da = (try? a.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            let db = (try? b.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            return da < db
        }
        guard let url = newest,
              let data = try? Data(contentsOf: url),
              let saved = try? JSONDecoder().decode(Recovery.self, from: data),
              !saved.documents.isEmpty else { return }
        documents = saved.documents
        selectedID = saved.selectedID.flatMap { id in documents.contains(where: { $0.id == id }) ? id : nil } ?? documents[0].id
        selectedCellID = current?.cells.first?.id
        status = "Restored worksheets from automatic recovery · saved results are snapshots"
    }
    func flushRecovery() {
        autosaveWork?.cancel()
        if UserDefaults.standard.object(forKey: "Tensoria.recoveryEnabled") as? Bool ?? true { writeRecovery() }
    }
    func markChanged() { scheduleRecovery() }
    func setCollapsed(_ collapsed: Bool, cellID: UUID) {
        guard let i = selectedIndex, let j = documents[i].cells.firstIndex(where: { $0.id == cellID }) else { return }
        documents[i].cells[j].collapsed = collapsed
        scheduleRecovery()
    }
    func undoCellRemoval() {
        guard let id = selectedID, let snapshot = undoSnapshots.removeValue(forKey: id), let i = selectedIndex else { return }
        documents[i].cells = snapshot; documents[i].modified = true
        scheduleRecovery()
    }
    var canUndoCellRemoval: Bool { selectedID.flatMap { undoSnapshots[$0] } != nil }


    // MARK: Scientific Workspace — history and read-only engine tools
    private func checkpointURL(for id: UUID) -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Tensoria/History", isDirectory: true)
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
        return base.appendingPathComponent(id.uuidString + ".json")
    }
    private func readCheckpoints(for id: UUID) -> [WorksheetCheckpoint] {
        guard let data = try? Data(contentsOf: checkpointURL(for: id)),
              let list = try? JSONDecoder().decode([WorksheetCheckpoint].self, from: data) else { return [] }
        return list
    }
    private func loadCheckpoints() {
        scientificCheckpoints = selectedID.map { readCheckpoints(for: $0) } ?? []
    }
    func createCheckpoint(label: String = "Manual checkpoint") {
        guard let doc = current else { return }
        let trimmed = label.trimmingCharacters(in: .whitespacesAndNewlines)
        var list = readCheckpoints(for: doc.id)
        list.insert(WorksheetCheckpoint(label: String((trimmed.isEmpty ? "Checkpoint" : trimmed).prefix(100)), document: doc), at: 0)
        list = Array(list.prefix(20))
        do {
            let data = try JSONEncoder().encode(list)
            try data.write(to: checkpointURL(for: doc.id), options: .atomic)
            scientificCheckpoints = list
            scientificStatus = "Checkpoint created — input, output and symbolic state preserved."
        } catch { showError(error) }
    }
    func restoreCheckpoint(_ checkpointID: UUID) {
        guard !busy, let i = selectedIndex,
              let checkpoint = scientificCheckpoints.first(where: { $0.id == checkpointID }) else { return }
        let alert = NSAlert()
        alert.messageText = "Restore this worksheet checkpoint?"
        alert.informativeText = "Current work will be saved as a separate checkpoint first. The selected checkpoint will replace this worksheet, including its stored symbolic state."
        alert.addButton(withTitle: "Restore")
        alert.addButton(withTitle: "Cancel")
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        createCheckpoint(label: "Before restoring checkpoint")
        let fileURL = documents[i].fileURL
        let documentID = documents[i].id
        if runningDocument == documentID { cancelCalculation() }
        bridges[documentID]?.stop(); bridges.removeValue(forKey: documentID)
        var restored = checkpoint.document
        restored.id = documentID
        restored.fileURL = fileURL
        restored.modified = true
        documents[i] = restored
        selectedCellID = restored.cells.first?.id
        scientificInspection = nil
        identityReport = nil
        scientificStatus = "Checkpoint restored. Saved symbolic state will load on the next calculation."
        loadCheckpoints()
        scheduleRecovery()
    }
    func refreshScientificInspection() {
        sendScientificRequest(type: "inspect", fields: [:])
    }
    func verifyScientificIdentity(left: String, right: String, maxComponents: Int) {
        identityReport = nil
        guard (1...4096).contains(maxComponents) else {
            scientificStatus = "Component budget must be between 1 and 4096."
            return
        }
        guard let doc = current, doc.symbolicState != nil else {
            scientificStatus = "Run the worksheet first to create a saved mathematical session."
            return
        }
        guard !doc.cells.contains(where: { $0.kind == .calculation && $0.stale && !$0.source.isEmpty }) else {
            scientificStatus = "Some definitions are stale. Run affected cells before verification."
            return
        }
        sendScientificRequest(type: "verify", fields: ["left": left, "right": right, "maxComponents": maxComponents])
    }
    private func sendScientificRequest(type: String, fields: [String: Any]) {
        guard !busy, let doc = current else {
            scientificStatus = "Finish the current calculation before inspecting its session."
            return
        }
        let docID = doc.id
        let bridge = bridges[docID] ?? EngineBridge()
        bridges[docID] = bridge
        bridge.onMessage = { [weak self] message in self?.handle(message, documentID: docID) }
        do {
            try bridge.start()
            let requestID = UUID().uuidString
            scientificRequests[requestID] = docID
            var payload: [String: Any] = ["id": requestID, "type": type]
            if let snapshot = doc.symbolicState { payload["snapshotString"] = snapshot }
            for (key, value) in fields { payload[key] = value }
            try bridge.send(payload)
            scientificStatus = type == "verify" ? "Checking identity without altering the worksheet…" : "Reading symbolic session…"
        } catch { scientificStatus = error.localizedDescription }
    }
    private func consumeScientificMessage(_ message: [String: Any], documentID: UUID) {
        guard selectedID == documentID else { return }
        if message["ok"] as? Bool != true {
            scientificStatus = message["error"] as? String ?? "Scientific tool failed."
            return
        }
        if let raw = message["inspection"] as? [String: Any],
           let data = try? JSONSerialization.data(withJSONObject: raw),
           let decoded = try? JSONDecoder().decode(ScientificInspection.self, from: data) {
            scientificInspection = decoded
            scientificStatus = "Scientific session inspected."
        }
        if let raw = message["verification"] as? [String: Any],
           let data = try? JSONSerialization.data(withJSONObject: raw),
           let decoded = try? JSONDecoder().decode(IdentityVerification.self, from: data) {
            identityReport = decoded
            scientificStatus = decoded.verified ? "Identity verified across \(decoded.tested) components." : "Identity is not established: \(decoded.failures.count) residuals shown."
        }
    }
    init() {
        selectedID = documents.first?.id
        selectedCellID = documents.first?.cells.first?.id
        if let stored = UserDefaults.standard.data(forKey: "TensoriaCustomMetrics"),
           let array = try? JSONSerialization.jsonObject(with: stored) as? [[String: Any]] {
            customMetricPresets = array
        }
        restoreRecovery()
        loadCheckpoints()
    }
    var selectedIndex: Int? { documents.firstIndex { $0.id == selectedID } }
    var current: WorksheetDocument? { guard let i = selectedIndex else { return nil }; return documents[i] }
    var currentCells: [CalculationCell] { current?.cells ?? [] }

    func selectTab(at index: Int) {
        guard !busy, documents.indices.contains(index) else { return }
        select(documents[index].id)
    }
    func select(_ id: UUID) {
        guard let document = documents.first(where: { $0.id == id }) else { return }
        guard selectedID != id else { return }
        selectedID = id
        editingCellID = nil
        selectedCellID = document.cells.first?.id
        scientificInspection = nil
        identityReport = nil
        loadCheckpoints()
        scheduleRecovery()
    }

    /// A newly created worksheet is an independent document, not a cell in the
    /// current document. It has no checkpoint file to read and no engine to start.
    /// In particular do not call select() here: it performs synchronous history
    /// I/O that is unnecessary for a new document during SwiftUI's tab update.
    func newDocument() {
        guard !busy else {
            status = "Finish or stop the current calculation before creating a worksheet."
            return
        }
        let nextNumber = (documents.compactMap { document -> Int? in
            let prefix = "Untitled Worksheet "
            guard document.title.hasPrefix(prefix) else { return nil }
            return Int(document.title.dropFirst(prefix.count))
        }.max() ?? 0) + 1
        let doc = WorksheetDocument(title: "Untitled Worksheet \(nextNumber)", cells: [CalculationCell()])
        documents.append(doc)
        selectedID = doc.id
        editingCellID = nil
        selectedCellID = doc.cells.first?.id
        scientificInspection = nil
        identityReport = nil
        scientificCheckpoints = []
        scientificStatus = "New worksheet — independent symbolic session."
        status = "Created \(doc.title)"
        scheduleRecovery()
    }

    /// Callbacks from an NSTextView can arrive while SwiftUI is removing a
    /// previous tab. Never allow them to select a cell of another document.
    func endEditingCell(_ cellID: UUID, in documentID: UUID) {
        if selectedID == documentID && editingCellID == cellID { editingCellID = nil }
    }
    func focusCell(_ cellID: UUID, in documentID: UUID) {
        guard selectedID == documentID,
              documents.first(where: { $0.id == documentID })?.cells.contains(where: { $0.id == cellID }) == true else { return }
        if selectedCellID != cellID { selectedCellID = cellID }
        editingCellID = cellID
    }
    func closeDocument(_ id: UUID) {
        // Closing an editor while a request is in flight can leave callbacks
        // targeting a removed document. Finish/cancel the request first.
        guard !busy else {
            status = "Stop the current calculation before closing a worksheet."
            return
        }
        guard let i = documents.firstIndex(where: { $0.id == id }) else { return }
        if documents[i].modified {
            let alert = NSAlert()
            alert.messageText = "Close modified worksheet?"
            alert.informativeText = "Unsaved changes will be lost."
            alert.addButton(withTitle: "Cancel")
            alert.addButton(withTitle: "Discard Changes")
            if alert.runModal() != .alertSecondButtonReturn { return }
        }
        // Move selection to a surviving document *before* removing the old
        // SwiftUI/AppKit editor hierarchy. Avoid select(), which performs
        // synchronous checkpoint I/O during the view teardown.
        let wasSelected = selectedID == id
        let survivor = documents.count > 1
            ? documents[i == documents.count - 1 ? i - 1 : i + 1]
            : WorksheetDocument(title: "Untitled Worksheet 1", cells: [CalculationCell()])
        if wasSelected {
            selectedID = survivor.id
            editingCellID = nil
            selectedCellID = survivor.cells.first?.id
            cursorAtEndCellID = nil
            scientificInspection = nil
            identityReport = nil
            scientificCheckpoints = []
        }
        bridges[id]?.stop()
        bridges.removeValue(forKey: id)
        undoSnapshots.removeValue(forKey: id)
        documents.remove(at: i)
        if documents.isEmpty { documents.append(survivor) }
        if wasSelected { loadCheckpoints() }
        status = "Worksheet closed"
        scheduleRecovery()
    }
    func rename(_ title: String, document id: UUID) {
        guard let i = documents.firstIndex(where: { $0.id == id }) else { return }
        documents[i].title = title; documents[i].modified = true; scheduleRecovery()
    }
    // Copy an existing scalar result to a new calculation cell without changing
    // the source cell or evaluating the expression implicitly.
    func insertResultCell(after sourceID: UUID, expression: String, documentID: UUID) {
        guard !busy, selectedID == documentID,
              let i = selectedIndex,
              let j = documents[i].cells.firstIndex(where: { $0.id == sourceID }) else { return }
        let newCell = CalculationCell(source: expression)
        documents[i].cells.insert(newCell, at: j + 1)
        documents[i].modified = true
        selectedCellID = newCell.id
        invalidateSymbolicState(documentIndex: i)
        scheduleRecovery()
    }
    func addCell() { insertCell(above: false) }
    func insertCell(above: Bool, kind: WorksheetCellKind = .calculation) {
        guard !busy, let i = selectedIndex else { return }
        let cell = CalculationCell(kind: kind)
        let insertionIndex = selectedCellID.flatMap { selected in
            documents[i].cells.firstIndex(where: { $0.id == selected }).map { $0 + (above ? 0 : 1) }
        } ?? documents[i].cells.endIndex
        documents[i].cells.insert(cell, at: insertionIndex)
        documents[i].modified = true
        selectedCellID = cell.id
        // Cell indices and dependent definitions change: never reuse an old symbolic snapshot.
        invalidateSymbolicState(documentIndex: i)
        scheduleRecovery()
    }
    private func invalidateSymbolicState(documentIndex i: Int) {
        let id = documents[i].id
        bridges[id]?.stop(); bridges.removeValue(forKey: id)
        documents[i].symbolicState = nil
        documents[i].metricDetails = nil
        for j in documents[i].cells.indices where documents[i].cells[j].kind == .calculation {
            documents[i].cells[j].stale = true
        }
    }
    func convertSelectedCell(to kind: WorksheetCellKind) {
        guard !busy, let i = selectedIndex,
              let j = documents[i].cells.firstIndex(where: { $0.id == selectedCellID }) else { return }
        if documents[i].cells[j].kind == kind { return }
        documents[i].cells[j].kind = kind
        documents[i].cells[j].results = []
        documents[i].cells[j].error = nil
        documents[i].cells[j].collapsed = false
        documents[i].cells[j].stale = false
        documents[i].modified = true
        invalidateSymbolicState(documentIndex: i)
        status = kind == .text ? "Converted to text cell" : "Converted to calculation cell"
        scheduleRecovery()
    }
    func removeSelectedCell() {
        guard editingCellID == nil, let id = selectedCellID else { return }
        removeCell(id)
    }
    func removeCell(_ cellID: UUID) {
        guard !busy, let i = selectedIndex,
              let j = documents[i].cells.firstIndex(where: { $0.id == cellID }),
              documents[i].cells.count > 1 else { return }
        undoSnapshots[documents[i].id] = documents[i].cells
        documents[i].cells.remove(at: j)
        documents[i].modified = true
        editingCellID = nil
        selectedCellID = documents[i].cells[min(j, documents[i].cells.count - 1)].id
        invalidateSymbolicState(documentIndex: i)
        status = "Cell removed · Undo Cell Removal restores it."
        scheduleRecovery()
    }
    func updateSource(_ source: String, id: UUID) {
        guard let i = selectedIndex, let j = documents[i].cells.firstIndex(where: { $0.id == id }) else { return }
        if documents[i].cells[j].source == source { return }
        documents[i].cells[j].source = source
        documents[i].cells[j].stale = true
        documents[i].modified = true
        scheduleRecovery()
    }
    /// The binding owns its document ID. A recycled NSTextView must not read
    /// or write the newly selected worksheet simply because a cell ID changed.
    func sourceBinding(id: UUID, documentID: UUID) -> Binding<String> {
        Binding(
            get: { [weak self] in
                guard let self,
                      let doc = self.documents.first(where: { $0.id == documentID }) else { return "" }
                return doc.cells.first(where: { $0.id == id })?.source ?? ""
            },
            set: { [weak self] newValue in
                guard let self, self.selectedID == documentID else { return }
                self.updateSource(newValue, id: id)
            }
        )
    }

    func save(asNew: Bool = false) {
        guard let i = selectedIndex else { return }
        var target = asNew ? nil : documents[i].fileURL
        if target == nil {
            let panel = NSSavePanel()
            panel.allowedContentTypes = [twType]
            panel.canCreateDirectories = true
            panel.nameFieldStringValue = documents[i].title + ".tw"
            guard panel.runModal() == .OK else { return }
            target = panel.url
        }
        guard let target else { return }
        do {
            let encoder = JSONEncoder(); encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            // Encode the exact saved state, not the pre-save dirty snapshot.
            // Only update the live document after the atomic write succeeds.
            var savedDocument = documents[i]
            savedDocument.fileURL = target
            savedDocument.title = target.deletingPathExtension().lastPathComponent
            savedDocument.modified = false
            try encoder.encode(savedDocument).write(to: target, options: .atomic)
            documents[i] = savedDocument
            status = "Saved \(target.lastPathComponent)"
            createCheckpoint(label: "Saved " + target.lastPathComponent)
            NSDocumentController.shared.noteNewRecentDocumentURL(target)
            scheduleRecovery()
        } catch { showError(error) }
    }
    // Older v0.18 documents may already have a complete symbolic-state snapshot,
    // but no inspector metadata. Read the saved matrix without evaluating it.
    private func metricFromSavedState(_ snapshot: String?, cells: [CalculationCell]) -> MetricDetails? {
        guard let snapshot,
              let bytes = snapshot.data(using: .utf8),
              let packet = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
              let data = packet["data"] as? [String: Any],
              let kernel = data["kernel"] as? [String: Any],
              let geometry = kernel["geometry"] as? [String: Any],
              let matrix = geometry["matrix"] as? [[String]],
              let coordinates = kernel["coordinates"] as? [String],
              let dimension = kernel["dimension"] as? Int,
              let diagonal = geometry["diagonal"] as? Bool,
              matrix.count == dimension,
              coordinates.count == dimension,
              matrix.allSatisfy({ $0.count == dimension }) else { return nil }
        let expression = try? NSRegularExpression(pattern: #"\bloadmetric\s*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\)"#)
        let names = cells.flatMap { cell -> [String] in
            let str = cell.source as NSString
            return (expression?.matches(in: cell.source, range: NSRange(location: 0, length: str.length)) ?? []).map {
                str.substring(with: $0.range(at: 1))
            }
        }
        return MetricDetails(name: names.last, dimension: dimension,
                             coordinates: coordinates, matrix: matrix,
                             diagonal: diagonal, dependencies: [])
    }

    func open() {
        let panel = NSOpenPanel(); panel.allowedContentTypes = [twType]
        panel.allowsMultipleSelection = true
        guard panel.runModal() == .OK else { return }
        for url in panel.urls {
            do {
                var doc = try JSONDecoder().decode(WorksheetDocument.self, from: Data(contentsOf: url))
                guard doc.formatVersion == 1 else { throw NSError(domain: "Tensoria", code: 4, userInfo: [NSLocalizedDescriptionKey: "Unsupported worksheet file version."]) }
                if documents.contains(where: { $0.id == doc.id }) { doc.id = UUID() } // Distinct live session even when opening the same file twice
                if doc.metricDetails == nil { doc.metricDetails = metricFromSavedState(doc.symbolicState, cells: doc.cells) }
                doc.fileURL = url; doc.modified = false
                documents.append(doc); select(doc.id); scheduleRecovery()
                status = "Opened \(url.lastPathComponent) · saved results shown"
                NSDocumentController.shared.noteNewRecentDocumentURL(url)
                scheduleRecovery()
            } catch { showError(error) }
        }
    }
    func openRecent(_ url: URL) {
        do {
            var doc = try JSONDecoder().decode(WorksheetDocument.self, from: Data(contentsOf: url))
            guard doc.formatVersion == 1 else { throw NSError(domain: "Tensoria", code: 4, userInfo: [NSLocalizedDescriptionKey: "Unsupported document version."]) }
            if documents.contains(where: { $0.id == doc.id }) { doc.id = UUID() }
            if doc.metricDetails == nil { doc.metricDetails = metricFromSavedState(doc.symbolicState, cells: doc.cells) }
            doc.fileURL = url; doc.modified = false
            documents.append(doc); select(doc.id); scheduleRecovery()
            NSDocumentController.shared.noteNewRecentDocumentURL(url)
        } catch { showError(error) }
    }
    func exportLaTeX() {
        guard let document = current else { return }
        let panel = NSSavePanel(); panel.allowedContentTypes = [UTType(filenameExtension: "tex") ?? .plainText]
        panel.nameFieldStringValue = document.title + ".tex"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        let escape: (String) -> String = { value in
            value.replacingOccurrences(of: "\\", with: "\\textbackslash{}")
                .replacingOccurrences(of: "_", with: "\\_")
                .replacingOccurrences(of: "%", with: "\\%")
                .replacingOccurrences(of: "&", with: "\\&")
                .replacingOccurrences(of: "#", with: "\\#")
        }
        var lines = ["\\documentclass[11pt]{article}", "\\usepackage[margin=2cm]{geometry}", "\\usepackage{amsmath,amssymb}", "\\usepackage[T1]{fontenc}", "\\begin{document}", "\\section*{\(escape(document.title))}"]
        for (n, cell) in document.cells.enumerated() {
            lines.append("\\subsection*{Cell \(n+1)}")
            if cell.kind == .text {
                lines.append(escape(cell.source))
                continue
            }
            lines.append("\\begin{verbatim}\n\(cell.source)\n\\end{verbatim}")
            for result in cell.results {
                if !result.latex.isEmpty { lines.append("\\[\n\(result.latex)\n\\]") }
                else { lines.append("\\begin{verbatim}\n\(result.value)\n\\end{verbatim}") }
            }
            if let error = cell.error { lines.append("\\textbf{Error:} \(escape(error))") }
        }
        lines.append("\\end{document}")
        do { try lines.joined(separator: "\n").write(to: url, atomically: true, encoding: .utf8); status = "Exported LaTeX" }
        catch { showError(error) }
    }
    func exportPDF() {
        guard let document = current else { return }
        let panel = NSSavePanel(); panel.allowedContentTypes = [.pdf]
        panel.nameFieldStringValue = document.title + ".pdf"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        // AppKit print layout creates real, selectable text and paginates long worksheets.
        var text = document.title + "\n\n"
        for (index, cell) in document.cells.enumerated() {
            text += cell.kind == .text ? "[\(index + 1)] TEXT  \(cell.source)\n" : "[\(index + 1)]  \(cell.source)\n"
            for result in cell.results { text += "    \(result.value)\n" }
            if let error = cell.error { text += "    ERROR: \(error)\n" }
            text += "\n"
        }
        let view = NSTextView(frame: NSRect(x: 0, y: 0, width: 540, height: 750))
        view.string = text
        view.font = NSFont.monospacedSystemFont(ofSize: 11, weight: .regular)
        view.isVerticallyResizable = true
        view.textContainer?.widthTracksTextView = true
        let printInfo = NSPrintInfo.shared.copy() as! NSPrintInfo
        printInfo.jobDisposition = .save
        printInfo.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = url
        let op = NSPrintOperation(view: view, printInfo: printInfo)
        op.showsPrintPanel = false; op.showsProgressPanel = true
        if op.run() { status = "Exported PDF" }
    }
    func cancelCalculation() {
        guard busy else { return }
        let docID = runningDocument
        if let id = docID { bridges[id]?.stop(); bridges.removeValue(forKey: id) }
        if let id = activeRequest { requests.removeValue(forKey: id); pendingAdvance.removeValue(forKey: id) }
        activeRequest = nil; runningDocument = nil; startedAt = nil
        timeoutWork?.cancel(); timeoutWork = nil; activeCalculationIndex = nil
        busy = false; tick?.cancel(); status = "Calculation stopped · restart the worksheet to restore definitions"
        // Cancel terminates the process, so no partial results are considered valid.
    }
    func runAll() { run(index: nil) }
    func runAffected() {
        guard let index = currentCells.firstIndex(where: { $0.id == selectedCellID }) else { return }
        guard currentCells[index].kind == .calculation else {
            status = "Text cells are not executable"
            return
        }
        run(index: index, affected: true)
    }
    func replaceAll(find: String, with replacement: String) -> Int {
        guard !find.isEmpty, let i = selectedIndex else { return 0 }
        var total = 0
        for j in documents[i].cells.indices {
            let original = documents[i].cells[j].source
            let count = original.components(separatedBy: find).count - 1
            if count > 0 {
                documents[i].cells[j].source = original.replacingOccurrences(of: find, with: replacement)
                documents[i].cells[j].stale = true
                total += count
            }
        }
        if total > 0 { documents[i].modified = true; scheduleRecovery() }
        status = "Replaced \(total) occurrence(s)"
        return total
    }
    func findNext(_ query: String) {
        guard !query.isEmpty else { return }
        let cells = currentCells
        let start = cells.firstIndex(where: { $0.id == selectedCellID }).map { $0 + 1 } ?? 0
        for offset in 0..<cells.count {
            let cell = cells[(start + offset) % cells.count]
            if cell.source.localizedCaseInsensitiveContains(query) {
                selectedCellID = cell.id; status = "Found in cell \((start + offset) % cells.count + 1)"; return
            }
        }
        status = "No matches for \(query)"
    }
    func insertMetric(_ name: String) {
        guard let i = selectedIndex,
              let j = documents[i].cells.firstIndex(where: { $0.id == selectedCellID }) else { return }
        let previous = documents[i].cells[j].source
        documents[i].cells[j].source = previous.isEmpty ? "loadmetric(\(name));" : previous + "\nloadmetric(\(name));"
        documents[i].cells[j].stale = true
        documents[i].modified = true
        scheduleRecovery()
    }
    // ⌘Return completes a text cell and advances to the next cell without
    // sending Markdown to the symbolic engine. Enter remains a normal newline.
    func runSelectedCell() {
        guard !busy, let index = currentCells.firstIndex(where: { $0.id == selectedCellID }) else { return }
        if currentCells[index].kind == .text {
            finishTextCell(at: index)
            return
        }
        // Do not advance optimistically. Wait until the engine confirms success.
        run(index: index, advanceOnSuccess: true)
    }

    /// Navigation operates only on input cells, never on the output UI.
    func moveCellSelection(by offset: Int) {
        guard let i = selectedIndex,
              let currentIndex = documents[i].cells.firstIndex(where: { $0.id == selectedCellID }) else { return }
        let target = currentIndex + offset
        guard documents[i].cells.indices.contains(target) else { return }
        selectedCellID = documents[i].cells[target].id
    }

    private func advanceAfterExecution(from index: Int) {
        guard let i = selectedIndex else { return }
        if documents[i].cells.indices.contains(index + 1) {
            selectedCellID = documents[i].cells[index + 1].id
        } else {
            // A blank trailing cell has no symbolic definitions or dependencies.
            // In particular, don't stop the running bridge or erase the snapshot.
            let blank = CalculationCell(kind: .calculation)
            documents[i].cells.append(blank)
            documents[i].modified = true
            selectedCellID = blank.id
            scheduleRecovery()
        }
    }

    private func finishTextCell(at index: Int) {
        guard !busy else { return }
        advanceAfterExecution(from: index)
        status = "Text cell finished · moved to next cell"
    }
    private func run(index: Int?, affected: Bool = false, advanceOnSuccess: Bool = false) {
        guard !busy, let i = selectedIndex else { return }
        if index == nil && (UserDefaults.standard.object(forKey: "Tensoria.warnLongRunAll") as? Bool ?? true) {
            let count = documents[i].cells.filter { $0.kind == .calculation && !$0.source.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }.count
            if count > 20 {
                let alert = NSAlert()
                alert.messageText = "Run \(count) calculation cells?"
                alert.informativeText = "Long symbolic worksheets can require significant processing time."
                alert.addButton(withTitle: "Run All")
                alert.addButton(withTitle: "Cancel")
                guard alert.runModal() == .alertFirstButtonReturn else { return }
            }
        }
        let documentID = documents[i].id
        let bridge = bridges[documentID] ?? EngineBridge()
        bridges[documentID] = bridge
        bridge.onMessage = { [weak self] message in self?.handle(message, documentID: documentID) }
        do {
            try bridge.start()
            let requestID = UUID().uuidString
            requests[requestID] = (documentID, index == nil)
            if advanceOnSuccess, let index = index, documents[i].cells.indices.contains(index) {
                pendingAdvance[requestID] = documents[i].cells[index].id
            }
            activeRequest = requestID; runningDocument = documentID; startedAt = Date(); executionTime = 0
            activeCalculationIndex = index
            let cells = documents[i].cells.map { ["id": $0.id.uuidString, "source": $0.kind == .text ? "" : $0.source, "kind": $0.kind.rawValue] }
            if index == nil {
                // Do not erase successful outputs before Execute All. If a later
                // cell fails or the engine is cancelled, preserve previous
                // values for inspection, but mark them stale until recomputed.
                for j in documents[i].cells.indices where documents[i].cells[j].kind == .calculation {
                    documents[i].cells[j].error = nil
                    documents[i].cells[j].stale = true
                }
            }
            var payload: [String: Any] = ["id": requestID,
                                            "type": index == nil ? "runAll" : affected ? "runAffected" : "runCell",
                                            "cells": cells, "index": index ?? 0, "trackProgress": true]
            // New processes resume directly from serialized symbolic state, rather
            // than recomputing previous tensor/curvature expressions.
            if !customMetricPresets.isEmpty { payload["presets"] = customMetricPresets }
            if index != nil, let stored = documents[i].symbolicState {
                // Keep JSON byte-for-byte: the web engine uses an order-sensitive checksum.
                payload["snapshotString"] = stored
            }
            payload["defaultSimplification"] = UserDefaults.standard.string(forKey: "Tensoria.simplificationLevel") ?? "basic"
            try bridge.send(payload)
            busy = true; status = index == nil ? "Running worksheet…" : affected ? "Running affected cells…" : "Running cell \(index! + 1)…"
            timeoutWork?.cancel()
            let maxSeconds = min(1800, max(30, UserDefaults.standard.integer(forKey: "Tensoria.maxExecutionSeconds") == 0 ? 180 : UserDefaults.standard.integer(forKey: "Tensoria.maxExecutionSeconds")))
            let timeout = DispatchWorkItem { [weak self] in
                guard let self, self.busy, self.activeRequest == requestID else { return }
                let failingIndex = self.activeCalculationIndex
                self.cancelCalculation()
                if let j = failingIndex, let i = self.documents.firstIndex(where: { $0.id == documentID }),
                   self.documents[i].cells.indices.contains(j) {
                    self.documents[i].cells[j].error = "Execution exceeded \(maxSeconds) seconds. Engine process stopped."
                    self.selectedID = documentID
                    self.selectedCellID = self.documents[i].cells[j].id
                    self.cursorAtEndCellID = self.documents[i].cells[j].id
                }
                self.status = "Time limit reached (\(maxSeconds) s). Engine stopped; Run All to rebuild if necessary."
            }
            timeoutWork = timeout
            DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(maxSeconds), execute: timeout)
            tick?.cancel()
            tick = Timer.publish(every: 0.2, on: .main, in: .common).autoconnect().sink { [weak self] _ in
                guard let self, let started = self.startedAt else { return }
                self.executionTime = Date().timeIntervalSince(started)
            }
        } catch { showError(error) }
    }
    private func decodeMetric(_ raw: Any?) -> MetricDetails? {
        guard let raw = raw as? [String: Any],
              let dimension = raw["dimension"] as? Int,
              let coordinates = raw["coordinates"] as? [String],
              let matrix = raw["matrix"] as? [[String]],
              let diagonal = raw["diagonal"] as? Bool,
              dimension >= 2, dimension <= 4,
              coordinates.count == dimension,
              matrix.count == dimension,
              matrix.allSatisfy({ $0.count == dimension }) else { return nil }
        return MetricDetails(name: raw["name"] as? String,
                             dimension: dimension, coordinates: coordinates,
                             matrix: matrix, diagonal: diagonal,
                             dependencies: raw["dependencies"] as? [String] ?? [])
    }

    private func handle(_ message: [String: Any], documentID: UUID) {
        if message["type"] as? String == "progress" {
            guard runningDocument == documentID,
                  message["id"] as? String == activeRequest else { return }
            activeCalculationIndex = message["index"] as? Int
            if let index = activeCalculationIndex { status = "Running cell \(index + 1)…" }
            return
        }
        if message["type"] as? String == "ready" {
            status = "SymEngine \(message["version"] as? String ?? "") ready"
            return
        }
        if message["type"] as? String == "fatal" || message["type"] as? String == "terminated" {
            guard runningDocument == documentID else { return }
            if let id = activeRequest { pendingAdvance.removeValue(forKey: id); requests.removeValue(forKey: id) }
            busy = false; tick?.cancel(); timeoutWork?.cancel(); timeoutWork = nil; activeCalculationIndex = nil
            activeRequest = nil; runningDocument = nil; status = message["error"] as? String ?? "Engine failed"; return
        }
        if let toolID = message["id"] as? String,
           let requestedDocumentID = scientificRequests.removeValue(forKey: toolID),
           requestedDocumentID == documentID {
            consumeScientificMessage(message, documentID: documentID)
            return
        }
        guard let requestID = message["id"] as? String,
              let (requestedDocumentID, _) = requests.removeValue(forKey: requestID),
              requestedDocumentID == documentID,
              let i = documents.firstIndex(where: { $0.id == documentID }) else { return }
        busy = false; tick?.cancel(); timeoutWork?.cancel(); timeoutWork = nil; activeCalculationIndex = nil
        activeRequest = nil; runningDocument = nil; startedAt = nil
        let advanceID = pendingAdvance.removeValue(forKey: requestID)
        if message["ok"] as? Bool != true {
            status = message["error"] as? String ?? "Unknown engine error"
            if let cellID = advanceID { selectedID = documentID; selectedCellID = cellID; cursorAtEndCellID = cellID }
            return
        }
        // Persist completed savemetric() commands without tearing down the active bridge.
        // The worker reports only newly validated catalog entries from successful cells.
        if let additions = message["savedMetrics"] as? [[String: Any]], !additions.isEmpty {
            let builtins = Set(builtinMetricNames.map { $0.lowercased() })
            var next = customMetricPresets
            var names = Set(next.compactMap { ($0["name"] as? String)?.lowercased() })
            var rejected: [String] = []
            for candidate in additions {
                guard let name = candidate["name"] as? String,
                      !builtins.contains(name.lowercased()),
                      !names.contains(name.lowercased()),
                      candidate["label"] is String,
                      candidate["coordinates"] is [String],
                      candidate["metric"] is String,
                      candidate["dependencies"] is [[String: Any]],
                      next.count < 100 else {
                    rejected.append(candidate["name"] as? String ?? "invalid"); continue
                }
                next.append(candidate)
                names.insert(name.lowercased())
            }
            if let data = try? JSONSerialization.data(withJSONObject: next) {
                // UserDefaults is shared by subsequently opened worksheets.
                UserDefaults.standard.set(data, forKey: "TensoriaCustomMetrics")
                customMetricPresets = next
            } else { rejected.append("metric catalog write") }
            if !rejected.isEmpty {
                status = "Metric catalog could not save: " + rejected.joined(separator: ", ")
            }
        }
        let returnedOutputs = message["outputs"] as? [[String: Any]] ?? []
        let firstFailure = returnedOutputs.first { $0["error"] as? String != nil }
        for item in returnedOutputs {
            guard let j = item["index"] as? Int, documents[i].cells.indices.contains(j), documents[i].cells[j].kind == .calculation else { continue }
            documents[i].cells[j].error = item["error"] as? String
            documents[i].cells[j].results = (item["results"] as? [[String: Any]] ?? []).map { result in
                let conditions = (result["conditions"] as? [[String: Any]] ?? []).compactMap { $0["text"] as? String }
                return CalculationResult(input: result["input"] as? String ?? "",
                                         value: result["value"] as? String ?? "",
                                         latex: result["latex"] as? String ?? "",
                                         assignment: result["assignment"] as? String,
                                         milliseconds: result["ms"] as? Double,
                                         conditions: conditions)
            }
            documents[i].cells[j].stale = false
            documents[i].modified = true
        }
        // A missing metric is a legitimate state (e.g. restart or blank worksheet).
        // The bridge sends null when the kernel has no defined metric.
        if let details = decodeMetric(message["metric"]) {
            documents[i].metricDetails = details
        } else if message.keys.contains("metric") {
            documents[i].metricDetails = nil
        }
        if let value = message["snapshotString"] as? String,
           UserDefaults.standard.object(forKey: "Tensoria.saveSymbolicState") as? Bool ?? true {
            documents[i].symbolicState = value
            documents[i].modified = true
        }
        if let raw = message["inspection"] as? [String: Any],
           let data = try? JSONSerialization.data(withJSONObject: raw),
           let decoded = try? JSONDecoder().decode(ScientificInspection.self, from: data),
           selectedID == documentID { scientificInspection = decoded }
        // Keep web v0.9 dependency analysis visible in native worksheets.
        if let states = message["states"] as? [String] {
            for (j, state) in states.enumerated() where documents[i].cells.indices.contains(j) {
                documents[i].cells[j].stale = documents[i].cells[j].kind == .calculation && (state == "stale")
            }
        }
        if let failure = firstFailure, let index = failure["index"] as? Int,
           documents[i].cells.indices.contains(index) {
            let failedCell = documents[i].cells[index]
            selectedID = documentID
            selectedCellID = failedCell.id
            cursorAtEndCellID = failedCell.id
            status = "Stopped at cell \(index + 1): \(failure["error"] as? String ?? "Calculation error")"
            // An Execute All run never computes later cells after a failure.
            for next in documents[i].cells.indices where next > index && documents[i].cells[next].kind == .calculation {
                documents[i].cells[next].stale = true
            }
        } else {
            status = String(format: "Finished in %.2f s · symbolic state saved with worksheet", executionTime)
            if let cellID = advanceID, selectedID == documentID,
               let location = documents[i].cells.firstIndex(where: { $0.id == cellID }) {
                selectedCellID = cellID
                advanceAfterExecution(from: location)
            }
        }
        scheduleRecovery()
    }
    private func showError(_ error: Error) {
        status = error.localizedDescription
        let alert = NSAlert()
        alert.messageText = "Tensoria could not complete the operation"
        alert.informativeText = error.localizedDescription
        alert.addButton(withTitle: "OK")
        alert.runModal()
    }
}

@main struct TensoriaMacApp: App {
    @FocusedValue(\.activeWorkspace) private var model
    @StateObject private var shortcuts = ShortcutSettings()
    @AppStorage("Tensoria.interfaceLanguage") private var interfaceLanguage = "system"
    private func ui(_ english: String, _ spanish: String) -> String {
        TensoriaUILanguage.text(english, spanish, selection: interfaceLanguage)
    }
    var body: some Scene {
        WindowGroup("Tensoria") {
            WorkspaceHost()
                .environmentObject(shortcuts)
                .frame(minWidth: 1120, minHeight: 680)
        }
        .defaultSize(width: 1500, height: 940)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button(ui("New Worksheet", "Nuevo cuaderno")) { model?.newDocument() }.keyboardShortcut("n")
                Button(ui("New Tab", "Nueva pestaña")) { model?.newDocument() }.keyboardShortcut("t")
                Button(ui("Open Worksheet…", "Abrir cuaderno…")) { model?.open() }.keyboardShortcut("o")
                Divider()
                Button(ui("Save", "Guardar")) { model?.save() }.keyboardShortcut("s")
                Button(ui("Save As…", "Guardar como…")) { model?.save(asNew: true) }.keyboardShortcut("s", modifiers: [.command, .shift])
                Menu(ui("Open Recent", "Abrir reciente")) {
                    ForEach(NSDocumentController.shared.recentDocumentURLs, id: \.self) { url in
                        Button(url.lastPathComponent) { model?.openRecent(url) }
                    }
                }
                Divider()
                Button(ui("Export PDF…", "Exportar PDF…")) { model?.exportPDF() }
                Button(ui("Export LaTeX…", "Exportar LaTeX…")) { model?.exportLaTeX() }
            }
            CommandMenu(ui("Tabs", "Pestañas")) {
                ForEach(0..<9, id: \.self) { index in
                    Button("Select Tab \(index + 1)") { model?.selectTab(at: index) }
                        .keyboardShortcut(KeyEquivalent(Character(String(index + 1))), modifiers: .command)
                        .disabled(model?.documents.indices.contains(index) != true || model?.busy == true)
                }
            }
            CommandMenu(ui("Calculation", "Cálculo")) {
                Button("Run Cell") { model?.runSelectedCell() }.keyboardShortcut(shortcuts.keyboardShortcut("runCell"))
                Button("Run All") { model?.runAll() }.keyboardShortcut(shortcuts.keyboardShortcut("runAll"))
                Button("Run Affected") { model?.runAffected() }.keyboardShortcut(shortcuts.keyboardShortcut("runAffected"))
                Button("Stop Calculation") { model?.cancelCalculation() }.keyboardShortcut(shortcuts.keyboardShortcut("stop"))
                    .disabled(model?.busy != true)
                Divider()
                Button("Insert Cell Above") { model?.insertCell(above: true) }
                    .keyboardShortcut(shortcuts.keyboardShortcut("insertAbove"))
                    .disabled(model?.busy == true)
                Button("Insert Cell Below") { model?.insertCell(above: false) }
                    .keyboardShortcut(shortcuts.keyboardShortcut("insertBelow"))
                    .disabled(model?.busy == true)
                Divider()
                Button("Convert to Text Cell") { model?.convertSelectedCell(to: .text) }
                    .keyboardShortcut(shortcuts.keyboardShortcut("convertText"))
                    .disabled(model?.busy == true)
                Button("Convert to Calculation Cell") { model?.convertSelectedCell(to: .calculation) }
                    .keyboardShortcut(shortcuts.keyboardShortcut("convertCalculation"))
                    .disabled(model?.busy == true)
                Button("Delete Selected Cell") { model?.removeSelectedCell() }
                    .keyboardShortcut(shortcuts.keyboardShortcut("deleteCell"))
                    .disabled(model?.busy == true || model?.editingCellID != nil || model?.selectedCellID == nil || (model?.currentCells.count ?? 0) <= 1)
                Button("Undo Cell Removal") { model?.undoCellRemoval() }.disabled(model?.canUndoCellRemoval != true)
            }
            CommandMenu(ui("Workspace", "Espacio de trabajo")) {
                Button("Find and Replace…") { NotificationCenter.default.post(name: .showWorksheetFind, object: nil) }
                    .keyboardShortcut(shortcuts.keyboardShortcut("find"))
                Button("Keyboard Shortcuts…") { NotificationCenter.default.post(name: .showShortcutSettings, object: nil) }
                Button("Metric Studio…") { NotificationCenter.default.post(name: .showMetricStudio, object: nil) }
            }
            CommandMenu(ui("Popular Metrics", "Métricas populares")) {
                Button("Minkowski (Cartesian)") { model?.insertMetric("minkowskicart") }
                Button("Minkowski (Spherical)") { model?.insertMetric("minkowskispherical") }
                Button("Schwarzschild") { model?.insertMetric("schwarzschild") }
                Button("Flat FLRW") { model?.insertMetric("flrwflat") }
                Button("Two-sphere") { model?.insertMetric("sphere2") }
                Divider()
                Menu("Custom metrics") {
                    ForEach(model?.customMetricNames ?? [], id: \.self) { name in
                        let label = model?.customMetricDefinitions.first(where: { ($0["name"] as? String) == name })?["label"] as? String ?? name
                        Button("\(label) · loadmetric(\(name))") { model?.insertMetric(name) }
                    }
                }
                Button("Import custom metrics (JSON)…") { model?.importMetricPresets() }
                Button("Metric Studio…") { NotificationCenter.default.post(name: .showMetricStudio, object: nil) }
            }
        }
        Settings {
            TensoriaPreferencesView(shortcuts: shortcuts)
        }
    }
}

private struct WorkspaceHost: View {
    @StateObject private var model = WorkspaceModel()
    @Environment(\.scenePhase) private var scenePhase
    var body: some View {
        WorksheetWindow(model: model)
            .focusedSceneValue(\.activeWorkspace, model)
            .onChange(of: scenePhase) { _, phase in if phase != .active { model.flushRecovery() } }
    }
}

// MARK: - Tensoria's three-column chalkboard workspace
// The input editors intentionally remain cream for legibility; mathematical output
// and the surrounding workspace use the approved dark-green chalkboard treatment.
struct WorksheetWindow: View {
    @ObservedObject var model: WorkspaceModel
    @EnvironmentObject private var shortcuts: ShortcutSettings
    @Environment(\.openSettings) private var openSettings
    @AppStorage("Tensoria.interfaceLanguage") private var interfaceLanguage = "system"
    private func ui(_ english: String, _ spanish: String) -> String { TensoriaUILanguage.text(english, spanish, selection: interfaceLanguage) }
    @AppStorage("Tensoria.editorFontSize") private var editorFontSize = 16.0
    @AppStorage("Tensoria.editorTheme") private var editorTheme = "cream"
    @AppStorage("Tensoria.workspaceTheme") private var workspaceTheme = "green"
    @AppStorage("Tensoria.outputFontSize") private var outputFontSize = 19.0
    @AppStorage("Tensoria.showExecutionTime") private var showExecutionTime = true
    @AppStorage("Tensoria.collapseLongResults") private var collapseLongResults = true
    @AppStorage("Tensoria.maxResultCharacters") private var maxResultCharacters = 2000
    @AppStorage("Tensoria.mathOutput") private var mathOutput = true
    @AppStorage("Tensoria.showLineNumbers") private var showLineNumbers = false
    @State private var helpOpen = false
    @State private var scientificToolsOpen = false
    @State private var metricStudioOpen = false
    @State private var shortcutSettingsOpen = false
    @State private var nameEditID: UUID?
    @State private var editedName = ""
    @State private var searchOpen = false
    @State private var findText = ""
    @State private var replacementText = ""
    @State private var rightTab = 0
    @State private var showPopularMetrics = true
    @State private var showCommandReference = false
    @State private var showTemplates = false
    @State private var showShortcuts = false
    @State private var manuallyExpanded: Set<UUID> = []

    private var editorBackground: Color {
        switch editorTheme {
        case "white": return .white
        case "dark": return Color(red: 0.14, green: 0.17, blue: 0.16)
        default: return TensoriaPalette.cream
        }
    }
    private var chalk: Color {
        workspaceTheme == "green" ? TensoriaPalette.cream : Color(red: 0.13, green: 0.19, blue: 0.17)
    }
    private var green: Color {
        switch workspaceTheme {
        case "white": return Color.white
        case "cream": return Color(red: 0.96, green: 0.95, blue: 0.88)
        default: return TensoriaPalette.deepGreen
        }
    }
    private var forest: Color {
        switch workspaceTheme {
        case "white": return Color(red: 0.94, green: 0.95, blue: 0.93)
        case "cream": return Color(red: 0.91, green: 0.89, blue: 0.81)
        default: return TensoriaPalette.forest
        }
    }
    private var gold: Color {
        workspaceTheme == "green" ? TensoriaPalette.gold : Color(red: 0.42, green: 0.32, blue: 0.13)
    }
    private var line: Color {
        workspaceTheme == "green" ? TensoriaPalette.sage.opacity(0.37) : Color.black.opacity(0.18)
    }

    var body: some View {
        VStack(spacing: 0) {
            chalkboardHeader
            Divider().overlay(line)
            chalkboardToolbar
            Divider().overlay(line)
            HSplitView {
                sidebar
                    .frame(minWidth: 180, idealWidth: 238, maxWidth: 420)
                worksheetArea
                    .frame(minWidth: 400, maxWidth: .infinity, maxHeight: .infinity)
                inspector
                    .frame(minWidth: 240, idealWidth: 300, maxWidth: 500)
            }
            chalkboardStatus
        }
        .background(ChalkboardSurface(base: green, intensity: 0.60))
        .preferredColorScheme(workspaceTheme == "green" ? .dark : .light)
        .sheet(isPresented: $helpOpen) {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text(ui("Command Manual", "Manual de comandos")).font(.title2.bold())
                    Spacer()
                    Button(ui("Close", "Cerrar")) { helpOpen = false }
                }
                TensoriaHelpView(onInsertExample: { example in
                    guard let documentID = model.selectedID,
                          let lastCell = model.currentCells.last else { return }
                    model.insertResultCell(after: lastCell.id, expression: example, documentID: documentID)
                    helpOpen = false
                })
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
            .padding(22)
            .frame(minWidth: 660, idealWidth: 840, minHeight: 550, idealHeight: 670)
            .background(TensoriaPalette.forest)
            .preferredColorScheme(.dark)
        }
        .sheet(isPresented: $metricStudioOpen) { MetricStudioView(model: model).preferredColorScheme(.light) }
        .sheet(isPresented: $scientificToolsOpen) { TensoriaScientificToolsView(model: model).preferredColorScheme(.light) }
        .sheet(isPresented: $shortcutSettingsOpen) { ShortcutPreferencesView(settings: shortcuts).preferredColorScheme(.light) }
        .onReceive(NotificationCenter.default.publisher(for: .showMetricStudio)) { _ in metricStudioOpen = true }
        .onReceive(NotificationCenter.default.publisher(for: .showShortcutSettings)) { _ in shortcutSettingsOpen = true }
        .onReceive(NotificationCenter.default.publisher(for: .showWorksheetFind)) { _ in searchOpen = true }
        .alert("Rename Worksheet", isPresented: Binding(get: { nameEditID != nil }, set: { if !$0 { nameEditID = nil } })) {
            TextField("Worksheet name", text: $editedName)
            Button("Rename") { if let id = nameEditID { model.rename(editedName, document: id) }; nameEditID = nil }
            Button("Cancel", role: .cancel) { nameEditID = nil }
        }
    }

    private var chalkboardHeader: some View {
        HStack(spacing: 18) {
            Image(nsImage: NSApplication.shared.applicationIconImage ?? NSImage())
                .resizable().interpolation(.high)
                .frame(width: 72, height: 72)
                .accessibilityLabel("Tensoria chalkboard icon")
            Rectangle().fill(gold.opacity(0.7)).frame(width: 1, height: 58)
            VStack(alignment: .leading, spacing: 4) {
                Text("Tensoria")
                    .font(.system(size: 30, weight: .medium, design: .serif))
                    .foregroundStyle(chalk)
                Text("SYMBOLIC TENSOR CALCULUS · GENERAL RELATIVITY")
                    .font(.system(size: 10, weight: .medium, design: .monospaced))
                    .tracking(1.4)
                    .foregroundStyle(chalk.opacity(0.7))
            }
            Spacer(minLength: 12)
            fieldEquation
                .padding(.horizontal, 20)
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 12)
        .background(ChalkboardSurface(base: green, intensity: 0.85))
    }

    private var fieldEquation: some View {
        (Text("G")
            .font(.system(size: 33, weight: .regular, design: .serif))
        + Text("μν")
            .font(.system(size: 15, design: .serif)).baselineOffset(-9)
        + Text(" = 8πT")
            .font(.system(size: 33, weight: .regular, design: .serif))
        + Text("μν")
            .font(.system(size: 15, design: .serif)).baselineOffset(-9))
        .italic()
        .foregroundStyle(chalk)
        .accessibilityLabel("Einstein field equations: G mu nu equals 8 pi T mu nu; geometrized units")
    }

    private func toolbarButton(_ title: String, icon: String, emphasized: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.system(size: 12, weight: emphasized ? .semibold : .regular))
                .padding(.horizontal, emphasized ? 10 : 2)
                .padding(.vertical, 7)
                .foregroundStyle(emphasized ? green : chalk)
                .background(emphasized ? gold : Color.clear, in: RoundedRectangle(cornerRadius: 6))
        }
        .buttonStyle(.plain)
    }

    private var chalkboardToolbar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 16) {
                toolbarButton(ui("New", "Nuevo"), icon: "plus") { model.newDocument() }
                toolbarButton(ui("Open", "Abrir"), icon: "folder") { model.open() }
                toolbarButton(ui("Save", "Guardar"), icon: "square.and.arrow.down") { model.save() }
                toolbarButton(ui("Save As", "Guardar como"), icon: "doc.badge.plus") { model.save(asNew: true) }
                toolbarDivider
                toolbarButton(ui("Cell Below", "Celda abajo"), icon: "plus.square.on.square") { model.addCell() }
                toolbarButton(ui("Metrics", "Métricas"), icon: "square.grid.3x3") { metricStudioOpen = true }
                toolbarDivider
                toolbarButton(ui("Run Cell", "Ejecutar celda"), icon: "play") { model.runSelectedCell() }
                    .disabled(model.busy)
                toolbarButton(ui("Run Affected", "Ejecutar afectadas"), icon: "arrow.triangle.2.circlepath") { model.runAffected() }
                    .disabled(model.busy)
                toolbarButton(ui("Run All", "Ejecutar todo"), icon: "play.fill", emphasized: true) { model.runAll() }
                    .disabled(model.busy)
                if model.busy {
                    toolbarButton(ui("Stop", "Detener"), icon: "stop.fill") { model.cancelCalculation() }
                    ProgressView().controlSize(.small)
                    if showExecutionTime {
                        Text(String(format: "%.1fs", model.executionTime))
                            .font(.caption.monospacedDigit()).foregroundStyle(chalk)
                    }
                }
                toolbarDivider
                toolbarButton(ui("Scientific Tools", "Herramientas"), icon: "atom") { scientificToolsOpen = true }
                toolbarButton(ui("Find", "Buscar"), icon: "magnifyingglass") { searchOpen.toggle() }
                toolbarButton(ui("Help", "Ayuda"), icon: "book") { helpOpen = true }
                toolbarButton(ui("Settings", "Preferencias"), icon: "gearshape") {
                    openSettings()
                }
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 9)
        }
        .background(ChalkboardSurface(base: forest, intensity: 0.26))
    }

    private var toolbarDivider: some View {
        Rectangle().fill(line).frame(width: 1, height: 24)
    }

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("WORKSHEETS").font(.system(size: 11, weight: .semibold, design: .monospaced)).tracking(1)
                Spacer()
                Button { model.newDocument() } label: { Image(systemName: "plus") }
                    .buttonStyle(.plain).help("New worksheet")
            }
            .foregroundStyle(chalk)
            .padding(.horizontal, 17)
            .padding(.top, 22)
            .padding(.bottom, 12)
            ScrollView {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(model.documents) { doc in
                        Button { model.select(doc.id) } label: {
                            HStack(spacing: 9) {
                                Image(systemName: "doc.text").foregroundStyle(gold)
                                Text(doc.title + (doc.modified ? " •" : ""))
                                    .lineLimit(1)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .font(.system(size: 12))
                            .padding(.horizontal, 10).padding(.vertical, 10)
                            .foregroundStyle(chalk)
                            .background(doc.id == model.selectedID ? TensoriaPalette.sage.opacity(0.42) : .clear, in: RoundedRectangle(cornerRadius: 7))
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button("Rename") { nameEditID = doc.id; editedName = doc.title }
                            Button("Close") { model.closeDocument(doc.id) }
                        }
                    }
                    Divider().overlay(line).padding(.vertical, 10)
                    sidebarSection("Command Reference", icon: "chevron.right", expanded: $showCommandReference) {
                        VStack(alignment: .leading, spacing: 8) {
                            sidebarCommand("diff(expression, x)")
                            sidebarCommand("factor(expression)")
                            sidebarCommand("tensor(indices)")
                            sidebarCommand("output(n)")
                        }
                    }
                    sidebarSection("POPULAR METRICS", icon: "cube.transparent", expanded: $showPopularMetrics) {
                        VStack(alignment: .leading, spacing: 3) {
                            metricMenuEntry("minkowskicart", display: "Minkowski · Cartesian")
                            metricMenuEntry("minkowskispherical", display: "Minkowski · Spherical")
                            metricMenuEntry("schwarzschild", display: "Schwarzschild")
                            metricMenuEntry("flrwflat", display: "FLRW")
                            metricMenuEntry("sphere2", display: "Two-sphere")
                            ForEach(model.customMetricNames, id: \.self) { name in
                                let label = model.customMetricDefinitions.first(where: { ($0["name"] as? String) == name })?["label"] as? String ?? name
                                metricMenuEntry(name, display: label)
                            }
                            Button { metricStudioOpen = true } label: {
                                Label("Edit metric library…", systemImage: "square.and.pencil")
                                    .font(.system(size: 11))
                                    .foregroundStyle(gold)
                            }
                            .buttonStyle(.plain).padding(.top, 10)
                        }
                    }
                    Divider().overlay(line).padding(.vertical, 9)
                    sidebarSection("Templates", icon: "doc.on.doc", expanded: $showTemplates) {
                        Button("New blank worksheet") { model.newDocument() }
                            .buttonStyle(.plain).font(.caption)
                    }
                    sidebarSection("Shortcuts", icon: "keyboard", expanded: $showShortcuts) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Run Cell  ·  \(shortcuts.choice("runCell").display)")
                            Text("Run All  ·  \(shortcuts.choice("runAll").display)")
                            Button("Customize…") { shortcutSettingsOpen = true }
                                .buttonStyle(.plain).foregroundStyle(gold)
                        }.font(.caption)
                    }
                }
                .padding(.horizontal, 12)
            }
            Spacer(minLength: 4)
            HStack {
                Button { model.open() } label: { Label("Open", systemImage: "folder") }
                Spacer()
                Button { model.save() } label: { Label("Save", systemImage: "square.and.arrow.down") }
            }
            .buttonStyle(.plain)
            .font(.caption)
            .foregroundStyle(chalk)
            .padding(14)
            .background(forest)
        }
        .background(ChalkboardSurface(base: green, intensity: 0.58))
    }

    private func sidebarSection<Content: View>(_ title: String, icon: String, expanded: Binding<Bool>, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Button { expanded.wrappedValue.toggle() } label: {
                HStack {
                    Text(title).font(.system(size: 12, weight: .semibold))
                    Spacer()
                    Image(systemName: expanded.wrappedValue ? "chevron.down" : "chevron.right")
                        .font(.system(size: 10))
                }
                .foregroundStyle(chalk)
            }
            .buttonStyle(.plain)
            if expanded.wrappedValue { content().padding(.leading, 4) }
        }
        .padding(.vertical, 9)
    }
    private func sidebarCommand(_ command: String) -> some View {
        Text(command).font(.system(size: 10, design: .monospaced))
            .foregroundStyle(chalk.opacity(0.82))
    }
    private func metricMenuEntry(_ name: String, display: String) -> some View {
        Button { model.insertMetric(name) } label: {
            HStack(spacing: 9) {
                Image(systemName: "cube.transparent")
                    .frame(width: 18).foregroundStyle(gold)
                VStack(alignment: .leading, spacing: 2) {
                    Text(display).lineLimit(1)
                    Text("loadmetric(\(name))")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(chalk.opacity(0.68))
                        .lineLimit(1)
                }
            }
            .font(.system(size: 12))
            .foregroundStyle(chalk.opacity(0.92))
            .padding(.vertical, 5)
        }
        .buttonStyle(.plain)
        .help("Insert loadmetric(\(name)) into the current worksheet")
    }

    private var worksheetArea: some View {
        VStack(spacing: 0) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 5) {
                    ForEach(model.documents) { doc in
                        HStack(spacing: 8) {
                            Image(systemName: "doc.text")
                                .foregroundStyle(gold)
                            Button { model.select(doc.id) } label: {
                                Text(doc.title).lineLimit(1).font(.system(size: 12, weight: doc.id == model.selectedID ? .semibold : .regular))
                            }.buttonStyle(.plain)
                                .onTapGesture(count: 2) { nameEditID = doc.id; editedName = doc.title }
                            if doc.modified { Circle().fill(gold).frame(width: 5, height: 5) }
                            Button { model.closeDocument(doc.id) } label: { Image(systemName: "xmark").font(.system(size: 9)) }
                                .buttonStyle(.plain).help("Close worksheet")
                        }
                        .foregroundStyle(chalk)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 12)
                        .background(doc.id == model.selectedID ? forest : green, in: RoundedRectangle(cornerRadius: 8))
                    }
                    Button { model.newDocument() } label: { Image(systemName: "plus") }
                        .buttonStyle(.plain).foregroundStyle(chalk).padding(10)
                }
                .padding(.horizontal, 13)
            }
            .background(green)
            Divider().overlay(line)
            if searchOpen {
                HStack(spacing: 8) {
                    TextField("Find", text: $findText).textFieldStyle(.roundedBorder)
                        .onSubmit { model.findNext(findText) }
                    Button("Next") { model.findNext(findText) }.disabled(findText.isEmpty)
                    TextField("Replace with", text: $replacementText).textFieldStyle(.roundedBorder)
                    Button("Replace All") { _ = model.replaceAll(find: findText, with: replacementText) }.disabled(findText.isEmpty)
                    Button { searchOpen = false } label: { Image(systemName: "xmark.circle") }
                }
                .padding(10)
                .background(forest)
            }
            ScrollViewReader { scrollProxy in
            ScrollView {
                // Native editors and variable-height AppKit results can trigger repeated
                // SwiftUI lazy-subview measurement during fast trackpad scrolling.
                // For ordinary research worksheets, keep a stable, non-lazy layout.
                // Very large worksheets retain lazy virtualization to bound view count.
                Group {
                    if model.currentCells.count <= 32 {
                        VStack(alignment: .center, spacing: 11) {
                            worksheetCellRows
                        }
                    } else {
                        LazyVStack(alignment: .center, spacing: 11) {
                            worksheetCellRows
                        }
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 16)
                .frame(maxWidth: 960)
                .frame(maxWidth: .infinity)
            }
            .id(model.selectedID) // Don't reuse AppKit editors across worksheet tabs.
            .background(ChalkboardSurface(base: green, intensity: 0.80))
            .onChange(of: model.cursorAtEndCellID) { target in
                guard let target else { return }
                DispatchQueue.main.async {
                    withAnimation(.easeOut(duration: 0.18)) {
                        scrollProxy.scrollTo(target, anchor: .center)
                    }
                }
            }
            }
        }
    }

    @ViewBuilder private var worksheetCellRows: some View {
        if let documentID = model.selectedID {
            ForEach(Array(model.currentCells.enumerated()), id: \.element.id) { index, cell in
                worksheetCell(index: index, cell: cell, documentID: documentID)
            }
        }
        Button { model.insertCell(above: false) } label: {
            Label("Insert calculation cell", systemImage: "plus")
                .font(.system(size: 12))
                .padding(.vertical, 10).padding(.horizontal, 16)
                .foregroundStyle(chalk)
                .background(forest, in: RoundedRectangle(cornerRadius: 7))
        }
        .buttonStyle(.plain)
    }

    private func isOutputCollapsed(_ cell: CalculationCell) -> Bool {
        if manuallyExpanded.contains(cell.id) { return false }
        return cell.collapsed || (collapseLongResults && maxResultCharacters > 0 && cell.results.contains(where: { $0.value.count > maxResultCharacters }))
    }

    private func worksheetCell(index: Int, cell: CalculationCell, documentID: UUID) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 9) {
                RoundedRectangle(cornerRadius: 2).fill(TensoriaPalette.sage).frame(width: 4, height: 21)
                Text("[\(index + 1)]")
                    .font(.system(size: 12, design: .monospaced))
                    .foregroundStyle(chalk.opacity(0.75))
                if cell.kind == .text {
                    Text("TEXT · Markdown").font(.system(size: 10, weight: .semibold)).foregroundStyle(gold)
                }
                if cell.stale {
                    Text(ui("Edited · results may be outdated", "Editada · resultados posiblemente desactualizados"))
                        .font(.system(size: 10)).foregroundStyle(gold)
                }
                Spacer()
                if !cell.results.isEmpty {
                    Button {
                        if isOutputCollapsed(cell) { manuallyExpanded.insert(cell.id); model.setCollapsed(false, cellID: cell.id) }
                        else { manuallyExpanded.remove(cell.id); model.setCollapsed(true, cellID: cell.id) }
                    } label: {
                        Image(systemName: isOutputCollapsed(cell) ? "chevron.down" : "chevron.up")
                    }.help(isOutputCollapsed(cell) ? "Show output" : "Hide output")
                }
                if cell.kind == .text {
                    Text("⌘↩ Next")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(chalk.opacity(0.7))
                } else {
                    Button { model.selectedCellID = cell.id; model.runSelectedCell() } label: { Image(systemName: "play.fill") }
                        .help("Run this cell").disabled(model.busy)
                }
                Button(role: .destructive) { model.removeCell(cell.id) } label: { Image(systemName: "trash") }
                    .help("Remove cell")
            }
            .buttonStyle(.plain)
            .font(.system(size: 11))
            .foregroundStyle(chalk.opacity(0.75))
            if cell.kind == .text {
                SyntaxEditor(text: model.sourceBinding(id: cell.id, documentID: documentID),
                             onFocus: { model.focusCell(cell.id, in: documentID) },
                             onBlur: { model.endEditingCell(cell.id, in: documentID) },
                             onMoveBetweenCells: { if model.selectedID == documentID { model.moveCellSelection(by: $0) } },
                             isSelected: model.selectedCellID == cell.id,
                             moveCaretToEnd: model.cursorAtEndCellID == cell.id,
                             onCaretMoved: { if model.cursorAtEndCellID == cell.id { model.cursorAtEndCellID = nil } },
                             fontSize: CGFloat(editorFontSize), theme: editorTheme, showLineNumbers: showLineNumbers)
                    .frame(minHeight: max(76, min(300, CGFloat(cell.source.components(separatedBy: "\n").count) * CGFloat(editorFontSize * 1.5) + 27)))
                    .background(editorBackground, in: RoundedRectangle(cornerRadius: 7))
                    .clipShape(RoundedRectangle(cornerRadius: 7))
                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(gold.opacity(0.16), lineWidth: 1))
                if !cell.source.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("MARKDOWN PREVIEW")
                            .font(.system(size: 10, weight: .semibold, design: .monospaced))
                            .foregroundStyle(gold)
                        Text(.init(cell.source))
                            .font(.system(size: CGFloat(editorFontSize)))
                            .foregroundStyle(chalk)
                            .textSelection(.enabled)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .padding(10)
                    .background(green.opacity(0.45), in: RoundedRectangle(cornerRadius: 7))
                }
            } else {
                SyntaxEditor(text: model.sourceBinding(id: cell.id, documentID: documentID),
                             onFocus: { model.focusCell(cell.id, in: documentID) },
                             onBlur: { model.endEditingCell(cell.id, in: documentID) },
                             onMoveBetweenCells: { if model.selectedID == documentID { model.moveCellSelection(by: $0) } },
                             isSelected: model.selectedCellID == cell.id,
                             moveCaretToEnd: model.cursorAtEndCellID == cell.id,
                             onCaretMoved: { if model.cursorAtEndCellID == cell.id { model.cursorAtEndCellID = nil } },
                             fontSize: CGFloat(editorFontSize), theme: editorTheme, showLineNumbers: showLineNumbers)
                    .frame(minHeight: max(62, min(300, CGFloat(cell.source.components(separatedBy: "\n").count) * CGFloat(editorFontSize * 1.5) + 27)))
                    .background(editorBackground, in: RoundedRectangle(cornerRadius: 7))
                    .clipShape(RoundedRectangle(cornerRadius: 7))
                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(gold.opacity(0.16), lineWidth: 1))
            }
            if let error = cell.error {
                Label(error, systemImage: "exclamationmark.triangle")
                    .font(.callout).foregroundStyle(Color(red: 1, green: 0.60, blue: 0.50))
                    .textSelection(.enabled)
            }
            if isOutputCollapsed(cell) && !cell.results.isEmpty {
                Text("\(cell.results.count) result(s) hidden · click to expand")
                    .font(.caption).foregroundStyle(chalk.opacity(0.7))
            }
            if !isOutputCollapsed(cell) {
                ForEach(cell.results) { result in
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(result.assignment.map { "DEFINED \($0)" } ?? "RESULT")
                                .font(.system(size: 10, weight: .semibold, design: .monospaced))
                                .tracking(1.0).foregroundStyle(gold)
                            Spacer()
                            if showExecutionTime, let ms = result.milliseconds {
                                Text(String(format: "%.1f ms", ms)).font(.caption2).foregroundStyle(chalk.opacity(0.6))
                            }
                            Button(ui("Copy Expression", "Copiar expresión")) { copy(result.value) }
                            Button(ui("Copy LaTeX", "Copiar LaTeX")) { copy(result.latex) }
                            Button(ui("Copy Cell Reference", "Copiar referencia de celda")) {
                                let cellKey = "c_" + cell.id.uuidString.replacingOccurrences(of: "-", with: "").lowercased()
                                copy("outputid(\(cellKey))")
                            }
                            Button(ui("Send to New Cell", "Enviar a nueva celda")) {
                                model.insertResultCell(after: cell.id, expression: result.value, documentID: documentID)
                            }.disabled(model.busy || result.value.isEmpty || result.value.contains("\n"))
                        }
                        .buttonStyle(.plain)
                        .font(.caption2)
                        .foregroundStyle(chalk.opacity(0.75))
                        if mathOutput && !result.latex.isEmpty {
                            NativeMathView(latex: result.latex, fontSize: CGFloat(outputFontSize), darkInk: workspaceTheme != "green")
                                .foregroundStyle(chalk)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .accessibilityLabel("Mathematical result. Use Copy Output or Copy LaTeX for its full expression.")
                        } else {
                            ScrollView([.horizontal, .vertical]) {
                                Text(result.value)
                                    .font(.system(size: outputFontSize, design: .monospaced))
                                    .foregroundStyle(chalk)
                                    .textSelection(.enabled)
                                    .fixedSize(horizontal: true, vertical: true)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .frame(maxHeight: 460)
                        }
                        ForEach(result.conditions, id: \.self) { condition in
                            Text("Requires: \(condition)").font(.caption)
                                .foregroundStyle(chalk.opacity(0.65))
                                .textSelection(.enabled)
                        }
                    }
                    .padding(.leading, 14)
                    .padding(.vertical, 6)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .padding(12)
        .background(forest.opacity(0.75), in: RoundedRectangle(cornerRadius: 9))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(line, lineWidth: 1))
    }

    private var inspector: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                inspectorTab(ui("Metric", "Métrica"), index: 0)
                inspectorTab(ui("Symbols", "Símbolos"), index: 1)
                inspectorTab(ui("Session", "Sesión"), index: 2)
            }
            .padding(.top, 8)
            .background(green)
            Divider().overlay(line)
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    switch rightTab {
                    case 0: metricInspector
                    case 1: symbolInspector
                    case 2: sessionInspector
                    default: metricInspector
                    }
                }
                .padding(17)
            }
            Spacer(minLength: 0)
        }
        .background(ChalkboardSurface(base: forest, intensity: 0.45))
    }

    private func inspectorTab(_ title: String, index: Int) -> some View {
        Button { rightTab = index } label: {
            Text(title)
                .font(.system(size: 12, weight: rightTab == index ? .semibold : .regular))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .foregroundStyle(rightTab == index ? chalk : chalk.opacity(0.75))
                .overlay(alignment: .bottom) {
                    if rightTab == index { Rectangle().fill(TensoriaPalette.sage).frame(height: 3) }
                }
        }
        .buttonStyle(.plain)
    }

    private var metricInspector: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let detail = model.current?.metricDetails {
                HStack(spacing: 11) {
                    Image(systemName: "cube.transparent")
                        .font(.system(size: 25)).foregroundStyle(gold)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(detail.name ?? "Defined metric")
                            .font(.system(size: 17, weight: .semibold, design: .serif))
                        Text("LIVE METRIC · FROM ENGINE")
                            .font(.system(size: 10, design: .monospaced))
                            .tracking(0.8).foregroundStyle(gold)
                    }
                }
                inspectorBlock {
                    VStack(alignment: .leading, spacing: 9) {
                        Text("LINE ELEMENT  ds²")
                            .font(.system(size: 10, weight: .semibold, design: .monospaced))
                            .tracking(1).foregroundStyle(gold)
                        ScrollView(.horizontal) {
                            Text(lineElement(detail))
                                .font(.system(size: 13, design: .serif))
                                .foregroundStyle(chalk)
                                .textSelection(.enabled)
                                .fixedSize(horizontal: true, vertical: false)
                                .padding(.vertical, 4)
                        }
                    }
                }
                Text("METRIC COMPONENTS  gμν")
                    .font(.system(size: 11, weight: .semibold, design: .monospaced))
                    .tracking(0.6).foregroundStyle(gold)
                inspectorBlock {
                    ScrollView(.horizontal) {
                        VStack(alignment: .leading, spacing: 6) {
                            ForEach(0..<detail.dimension, id: \.self) { row in
                                HStack(spacing: 7) {
                                    ForEach(0..<detail.dimension, id: \.self) { col in
                                        Text(metricDisplay(detail.matrix[row][col]))
                                            .font(.system(size: 11, design: .monospaced))
                                            .foregroundStyle(row == col ? chalk : gold)
                                            .padding(.horizontal, 6)
                                            .padding(.vertical, 5)
                                            .frame(minWidth: 32)
                                            .background(green.opacity(0.8), in: RoundedRectangle(cornerRadius: 4))
                                            .textSelection(.enabled)
                                    }
                                }
                            }
                        }
                        .padding(.vertical, 3)
                    }
                }
                inspectorInfo("Dimensions", value: "\(detail.dimension)")
                inspectorInfo("Coordinates", value: detail.coordinates.joined(separator: ", "))
                inspectorInfo("Structure", value: detail.diagonal ? "Diagonal" : "Non-diagonal · symmetric")
                inspectorInfo("Functions", value: detail.dependencies.isEmpty ? "None declared" : detail.dependencies.joined(separator: ", "))
                Text("Signature is not inferred; it can depend on parameter ranges and coordinates.")
                    .font(.system(size: 10)).foregroundStyle(chalk.opacity(0.63))
            } else {
                HStack(spacing: 11) {
                    Image(systemName: "cube.transparent").font(.system(size: 25)).foregroundStyle(gold)
                    VStack(alignment: .leading, spacing: 3) {
                        Text("No active metric").font(.system(size: 16, weight: .semibold))
                        Text("Execute loadmetric(...) or metric(...)")
                            .font(.system(size: 11)).foregroundStyle(chalk.opacity(0.7))
                    }
                }
                inspectorBlock {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("gμν — awaiting metric definition")
                            .font(.system(size: 15, design: .serif))
                        Text("Only evaluated metrics are displayed here.")
                            .font(.caption2).foregroundStyle(chalk.opacity(0.7))
                    }
                }
            }
            Divider().overlay(line)
            Text("POPULAR METRICS").font(.system(size: 11, weight: .semibold, design: .monospaced))
                .tracking(0.7).foregroundStyle(gold)
            ForEach(["minkowskicart", "schwarzschild", "flrwflat", "sphere2"], id: \.self) { name in
                Button { model.insertMetric(name) } label: {
                    Label(name, systemImage: "cube.transparent")
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(ChalkboardCommandButtonStyle())
            }
            Button { metricStudioOpen = true } label: {
                Label("Metric Studio · custom matrix", systemImage: "square.grid.3x3")
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(ChalkboardCommandButtonStyle())
            Divider().overlay(line)
            Text("QUICK COMMANDS")
                .font(.system(size: 11, weight: .semibold, design: .monospaced))
                .tracking(1).foregroundStyle(gold)
            ForEach(["Ricci{_a _b}", "Einstein{_a _b}", "scalar()", "kretschmann()"], id: \.self) { command in
                Button { insertCommand(command) } label: {
                    HStack(spacing: 9) {
                        Image(systemName: "chevron.left.forwardslash.chevron.right")
                            .frame(width: 18)
                        Text(command).font(.system(size: 11, design: .monospaced))
                            .lineLimit(1).minimumScaleFactor(0.85)
                        Spacer(minLength: 0)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }.buttonStyle(ChalkboardCommandButtonStyle())
            }
        }
        .foregroundStyle(chalk)
    }

    // Decode engine-internal jets in older saved metric metadata for display only.
    // Never rewrite metricDetails, geometry or the order-sensitive symbolic snapshot.
    private func metricDisplay(_ raw: String) -> String {
        var displayed = raw.replacingOccurrences(of: "**", with: "^")
        guard displayed.contains("TWJET"),
              let snapshot = model.current?.symbolicState,
              let bytes = snapshot.data(using: .utf8),
              let packet = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
              let data = packet["data"] as? [String: Any],
              let kernel = data["kernel"] as? [String: Any],
              let jets = kernel["jets"] as? [String: Any],
              let entries = jets["values"] as? [[Any]] else { return displayed }
        for entry in entries.reversed() {
            guard entry.count == 2, let id = entry[0] as? String,
                  let jet = entry[1] as? [String: Any],
                  let name = jet["name"] as? String,
                  let coords = jet["coords"] as? [String],
                  let orders = jet["orders"] as? [Int] else { continue }
            let args = coords.joined(separator: ",")
            let derivativeArgs = zip(coords, orders).flatMap { pair in
                Array(repeating: pair.0, count: max(0, min(pair.1, 32)))
            }
            let replacement = derivativeArgs.isEmpty ? "\(name)(\(args))" : "diff(\(name)(\(args)),\(derivativeArgs.joined(separator: ",")))"
            displayed = displayed.replacingOccurrences(of: id, with: replacement,
                options: .literal, range: nil)
        }
        return displayed
    }

    // g_(ij) dx^i dx^j with 2*g_(ij) for off-diagonal terms.
    // Display strings from the actual engine, not a prewritten Schwarzschild formula.
    private func lineElement(_ detail: MetricDetails) -> String {
        var terms: [String] = []
        for i in 0..<detail.dimension {
            for j in i..<detail.dimension {
                let component = metricDisplay(detail.matrix[i][j]).trimmingCharacters(in: .whitespaces)
                if component == "0" { continue }
                let differential = i == j ? "d\(detail.coordinates[i])²" : "d\(detail.coordinates[i])d\(detail.coordinates[j])"
                let coefficient = i == j ? "(\(component))" : "2(\(component))"
                terms.append("\(coefficient)\(differential)")
            }
        }
        return terms.isEmpty ? "No nonzero components" : "ds² = " + terms.joined(separator: " + ")
    }

    private var symbolInspector: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("SYMBOLIC OPERATIONS").font(.system(.caption, design: .monospaced, weight: .semibold)).foregroundStyle(gold)
            ForEach(["diff(f,r)", "simplify(expr)", "expand(expr)", "factor(expr)", "output(1)"], id: \.self) { command in
                Button { insertCommand(command) } label: { Text(command).font(.system(size: 12, design: .monospaced)).frame(maxWidth: .infinity, alignment: .leading) }
                    .buttonStyle(ChalkboardCommandButtonStyle())
            }
            Text("COMMAND REFERENCE").font(.caption.weight(.semibold)).foregroundStyle(gold)
            Text("Partial derivatives: comma (,)\nLevi-Civita derivatives: semicolon (;)")
                .font(.system(size: 12)).foregroundStyle(chalk.opacity(0.80))
            Text("Other affine connections will be supported in a future version.")
                .font(.caption2).foregroundStyle(chalk.opacity(0.65))
        }
    }

    private var sessionInspector: some View {
        VStack(alignment: .leading, spacing: 15) {
            Text("SESSION").font(.system(size: 11, weight: .semibold, design: .monospaced)).foregroundStyle(gold)
            inspectorInfo("Worksheet", value: model.current?.title ?? "None")
            inspectorInfo("Cells", value: "\(model.currentCells.count)")
            inspectorInfo("Symbolic state", value: model.current?.symbolicState == nil ? "Not saved" : "Saved in .tw")
            inspectorInfo("Calculation", value: model.busy ? "Running" : "Idle")
            Button { scientificToolsOpen = true } label: {
                Label("Scientific Tools · History / Objects / Performance / Identity", systemImage: "atom")
                    .frame(maxWidth: .infinity, alignment: .leading)
            }.buttonStyle(ChalkboardCommandButtonStyle())
            if model.busy { ProgressView().tint(gold) }
            Divider().overlay(line)
            Button { model.runAll() } label: { Label("Run All", systemImage: "play.fill").frame(maxWidth: .infinity, alignment: .leading) }
                .buttonStyle(ChalkboardCommandButtonStyle()).disabled(model.busy)
            Button { model.exportLaTeX() } label: { Label("Export LaTeX", systemImage: "doc.text").frame(maxWidth: .infinity, alignment: .leading) }
                .buttonStyle(ChalkboardCommandButtonStyle())
            Button { model.exportPDF() } label: { Label("Export PDF", systemImage: "doc.richtext").frame(maxWidth: .infinity, alignment: .leading) }
                .buttonStyle(ChalkboardCommandButtonStyle())
        }
    }

    private func inspectorBlock<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        content().padding(12).frame(maxWidth: .infinity, alignment: .leading)
            .background(green.opacity(0.56), in: RoundedRectangle(cornerRadius: 7))
            .overlay(RoundedRectangle(cornerRadius: 7).stroke(line, lineWidth: 1))
    }
    private func inspectorInfo(_ label: String, value: String) -> some View {
        HStack(alignment: .top) {
            Text(label).foregroundStyle(chalk.opacity(0.7))
            Spacer()
            Text(value).multilineTextAlignment(.trailing).foregroundStyle(chalk)
        }
        .font(.system(size: 12))
        .padding(.vertical, 8)
        .overlay(alignment: .bottom) { Rectangle().fill(line).frame(height: 1) }
    }
    private func insertCommand(_ text: String) {
        // Reuse the existing engine API and cell insertion behavior.
        guard let id = model.selectedCellID,
              let cell = model.currentCells.first(where: { $0.id == id }) else {
            model.addCell()
            if let id = model.selectedCellID { model.updateSource(text + ";", id: id) }
            return
        }
        let newSource = cell.source.isEmpty ? text + ";" : cell.source + "\n" + text + ";"
        model.updateSource(newSource, id: id)
    }
    private var chalkboardStatus: some View {
        HStack(spacing: 8) {
            Circle().fill(model.busy ? gold : Color.green).frame(width: 8, height: 8)
            Text(model.status).lineLimit(1)
            Spacer()
            Text("SymEngine WASM  ·  Levi-Civita ∇  ·  .tw")
        }
        .font(.system(size: 11))
        .foregroundStyle(chalk.opacity(0.85))
        .padding(.horizontal, 18)
        .padding(.vertical, 10)
        .background(green)
    }
    private func copy(_ text: String) {
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
    }
}

private struct ChalkboardCommandButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 12))
            .foregroundStyle(TensoriaPalette.cream)
            .padding(.horizontal, 11)
            .padding(.vertical, 10)
            .background(TensoriaPalette.deepGreen.opacity(configuration.isPressed ? 0.95 : 0.55), in: RoundedRectangle(cornerRadius: 7))
            .overlay(RoundedRectangle(cornerRadius: 7).stroke(TensoriaPalette.sage.opacity(0.5), lineWidth: 1))
    }
}

// MARK: - Native mathematics rendering (SwiftUI, no embedded browser)
// A small, deliberately bounded LaTeX interpreter for the output produced by
// the existing Tensoria engine. Unrecognized commands remain visible.
private indirect enum MathNode {
    case text(String)
    case group([MathNode])
    case fraction([MathNode], [MathNode])
    case matrix([[ [MathNode] ]], String)
    case radical([MathNode])
    case scripted(MathNode, upper: [MathNode]?, lower: [MathNode]?)
}

private struct MathParser {
    private let characters: [Character]
    private var position = 0
    init(_ source: String) { characters = Array(source) }

    mutating func parse() -> [MathNode] { parseSequence() }

    private mutating func parseSequence(until end: Character? = nil) -> [MathNode] {
        var nodes: [MathNode] = []
        while position < characters.count {
            let char = characters[position]
            if let end, char == end { position += 1; break }
            if char == "}" { position += 1; continue }
            if char == "^" || char == "_" {
                position += 1
                let argument = parseArgument()
                let base = nodes.popLast() ?? .text("")
                switch base {
                case let .scripted(inner, upper, lower):
                    nodes.append(.scripted(inner,
                                           upper: char == "^" ? argument : upper,
                                           lower: char == "_" ? argument : lower))
                default:
                    nodes.append(.scripted(base,
                                           upper: char == "^" ? argument : nil,
                                           lower: char == "_" ? argument : nil))
                }
                continue
            }
            nodes.append(parseAtom())
        }
        return nodes
    }

    private mutating func parseArgument() -> [MathNode] {
        guard position < characters.count else { return [] }
        if characters[position] == "{" {
            position += 1
            return parseSequence(until: "}")
        }
        return [parseAtom()]
    }

    private mutating func plainArgument() -> String {
        guard position < characters.count, characters[position] == "{" else { return "" }
        position += 1
        let start = position
        while position < characters.count && characters[position] != "}" { position += 1 }
        let output = String(characters[start..<position])
        if position < characters.count { position += 1 }
        return output
    }

    private mutating func parseAtom() -> MathNode {
        guard position < characters.count else { return .text("") }
        let char = characters[position]
        position += 1
        if char == "{" { return .group(parseSequence(until: "}")) }
        if char != "\\" { return .text(String(char)) }
        guard position < characters.count else { return .text("\\") }
        var command = ""
        while position < characters.count && characters[position].isLetter {
            command.append(characters[position]); position += 1
        }
        if command.isEmpty {
            let literal = characters[position]
            position += 1
            return .text(literal == "," ? " " : String(literal))
        }
        switch command {
        case "begin":
            // Support SymEngine's matrix environments without embedding a web view.
            let environment = plainArgument()
            let available = ["matrix", "pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix", "aligned", "align", "cases"]
            guard available.contains(environment) else { return .text("\\begin{" + environment + "}") }
            let closeToken = "\\end{" + environment + "}"
            let remainder = String(characters[position...])
            guard let range = remainder.range(of: closeToken) else { return .text("\\begin{" + environment + "}") }
            let contents = String(remainder[..<range.lowerBound])
            position += Array(contents).count + Array(closeToken).count
            let rows = contents.components(separatedBy: "\\\\").map { row in
                row.split(separator: "&", omittingEmptySubsequences: false).map { value -> [MathNode] in
                    var parser = MathParser(String(value).trimmingCharacters(in: .whitespacesAndNewlines))
                    return parser.parse()
                }
            }
            return .matrix(rows, environment)
        case "frac", "dfrac", "tfrac":
            let numerator = parseArgument()
            let denominator = parseArgument()
            return .fraction(numerator, denominator)
        case "sqrt": return .radical(parseArgument())
        case "mathrm", "mathit", "mathbf", "operatorname", "text", "mathsf":
            return .group(parseArgument())
        case "left", "right":
            // \left and \right only control delimiters, not content.
            return .text("")
        case "cdot": return .text("·")
        case "times": return .text("×")
        case "pm": return .text("±")
        case "mp": return .text("∓")
        case "neq", "ne": return .text("≠")
        case "leq", "le": return .text("≤")
        case "geq", "ge": return .text("≥")
        case "infty": return .text("∞")
        case "partial": return .text("∂")
        case "nabla": return .text("∇")
        case "sum": return .text("∑")
        case "prod": return .text("∏")
        case "int": return .text("∫")
        case "langle": return .text("⟨")
        case "rangle": return .text("⟩")
        case "otimes": return .text("⊗")
        case "wedge": return .text("∧")
        case "oplus": return .text("⊕")
        case "propto": return .text("∝")
        case "subseteq": return .text("⊆")
        case "supseteq": return .text("⊇")
        case "bigoplus": return .text("⨁")
        case "cdots": return .text("⋯")
        case "vdots": return .text("⋮")
        case "ddots": return .text("⋱")
        case "rightarrow", "to": return .text("→")
        case "mapsto": return .text("↦")
        case "ldots": return .text("…")
        case "quad": return .text("  ")
        case "qquad": return .text("    ")
        case "sin", "cos", "tan", "log", "ln", "exp", "sinh", "cosh", "tanh", "det", "lim", "max", "min":
            return .text(command)
        default:
            let symbols: [String: String] = [
                "alpha":"α", "beta":"β", "gamma":"γ", "delta":"δ", "epsilon":"ϵ",
                "varepsilon":"ε", "zeta":"ζ", "eta":"η", "theta":"θ", "vartheta":"ϑ",
                "iota":"ι", "kappa":"κ", "lambda":"λ", "mu":"μ", "nu":"ν", "xi":"ξ",
                "pi":"π", "rho":"ρ", "sigma":"σ", "tau":"τ", "upsilon":"υ",
                "phi":"ϕ", "varphi":"φ", "chi":"χ", "psi":"ψ", "omega":"ω",
                "Gamma":"Γ", "Delta":"Δ", "Theta":"Θ", "Lambda":"Λ", "Xi":"Ξ",
                "Pi":"Π", "Sigma":"Σ", "Upsilon":"Υ", "Phi":"Φ", "Psi":"Ψ", "Omega":"Ω",
                "ell":"ℓ", "hbar":"ℏ", "Re":"ℜ", "Im":"ℑ", "approx":"≈",
                "equiv":"≡", "prime":"′", "in":"∈", "notin":"∉", "forall":"∀", "exists":"∃"
            ]
            return .text(symbols[command] ?? "\\" + command)
        }
    }
}

// MARK: - Cached AppKit math drawing (v0.31c)
// Mathematical output used to build one SwiftUI view per token, nested recursively
// inside LazyVStack. Scrolling a tall worksheet triggered repeated ViewList layout.
// This renderer instead measures the parsed expression once and draws it in one
// lightweight flipped NSView. No new SwiftUI layout tree is built on scrolling.
private struct MathDrawText {
    let value: String
    let position: CGPoint
    let fontSize: CGFloat
}

private enum MathDrawCommand {
    case text(MathDrawText)
    case line(CGPoint, CGPoint, CGFloat)
    case delimiter(CGRect, String, Bool)

    func offsetBy(dx: CGFloat, dy: CGFloat) -> MathDrawCommand {
        switch self {
        case .text(let item):
            return .text(MathDrawText(value: item.value,
                                      position: CGPoint(x: item.position.x + dx, y: item.position.y + dy),
                                      fontSize: item.fontSize))
        case .line(let a, let b, let thickness):
            return .line(CGPoint(x: a.x + dx, y: a.y + dy),
                         CGPoint(x: b.x + dx, y: b.y + dy), thickness)
        case .delimiter(let rect, let environment, let leading):
            return .delimiter(rect.offsetBy(dx: dx, dy: dy), environment, leading)
        }
    }
}

private struct MathDrawing {
    var size: CGSize
    var commands: [MathDrawCommand]
    func moved(_ x: CGFloat, _ y: CGFloat) -> [MathDrawCommand] {
        commands.map { $0.offsetBy(dx: x, dy: y) }
    }
}

private enum MathDrawingBuilder {
    static func sequence(_ nodes: [MathNode], font: CGFloat) -> MathDrawing {
        // Merge adjacent plain tokens before measuring/drawing. This eliminates
        // thousands of tiny text objects for long symbolic polynomials.
        var flattened: [MathNode] = []
        for node in nodes {
            if case .text(let value) = node, let last = flattened.last,
               case .text(let previous) = last {
                flattened[flattened.count - 1] = .text(previous + value)
            } else { flattened.append(node) }
        }
        let children = flattened.map { atom($0, font: font) }
        let height = max(font * 1.35, children.map(\.size.height).max() ?? 0)
        var x: CGFloat = 0
        var commands: [MathDrawCommand] = []
        for child in children {
            commands.append(contentsOf: child.moved(x, (height - child.size.height) / 2))
            x += child.size.width
        }
        return MathDrawing(size: CGSize(width: x, height: height), commands: commands)
    }

    private static func atom(_ node: MathNode, font: CGFloat) -> MathDrawing {
        switch node {
        case .text(let value):
            let typeface = NSFont(name: "Times New Roman", size: font) ?? NSFont.systemFont(ofSize: font)
            let size = (value as NSString).size(withAttributes: [.font: typeface])
            return MathDrawing(size: CGSize(width: max(0, ceil(size.width)), height: max(ceil(size.height), font * 1.3)),
                               commands: [.text(MathDrawText(value: value, position: .zero, fontSize: font))])
        case .group(let nodes):
            return sequence(nodes, font: font)
        case .fraction(let numerator, let denominator):
            let above = sequence(numerator, font: max(11, font * 0.88))
            let below = sequence(denominator, font: max(11, font * 0.88))
            let width = max(above.size.width, below.size.width) + 10
            let height = above.size.height + below.size.height + 8
            var commands = above.moved((width - above.size.width) / 2, 0)
            commands.append(.line(CGPoint(x: 1, y: above.size.height + 4),
                                  CGPoint(x: width - 1, y: above.size.height + 4), 1))
            commands += below.moved((width - below.size.width) / 2, above.size.height + 8)
            return MathDrawing(size: CGSize(width: width, height: height), commands: commands)
        case .matrix(let rows, let environment):
            let children = rows.map { $0.map { sequence($0, font: font * 0.88) } }
            let columns = children.map(\.count).max() ?? 0
            var widths = Array(repeating: CGFloat(0), count: columns)
            var heights: [CGFloat] = []
            for row in children {
                heights.append(max(font * 1.2, row.map(\.size.height).max() ?? 0))
                for (col, item) in row.enumerated() { widths[col] = max(widths[col], item.size.width) }
            }
            let enclosed = !["matrix", "aligned", "align"].contains(environment)
            let margin: CGFloat = enclosed ? 19 : 0
            let gapX: CGFloat = 14, gapY: CGFloat = 5
            let innerWidth = widths.reduce(0, +) + CGFloat(max(0, columns - 1)) * gapX
            let innerHeight = heights.reduce(0, +) + CGFloat(max(0, rows.count - 1)) * gapY
            let height = innerHeight + 12
            let width = innerWidth + 2 * margin
            var commands: [MathDrawCommand] = []
            var y: CGFloat = 6
            for (rowIndex, row) in children.enumerated() {
                var x = margin
                for (col, child) in row.enumerated() {
                    let alignment = (widths[col] - child.size.width) / 2
                    commands += child.moved(x + alignment, y + (heights[rowIndex] - child.size.height) / 2)
                    x += widths[col] + gapX
                }
                y += heights[rowIndex] + gapY
            }
            if enclosed {
                commands.append(.delimiter(CGRect(x: 0, y: 0, width: 13, height: height), environment, true))
                if ["pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix"].contains(environment) {
                    commands.append(.delimiter(CGRect(x: width - 13, y: 0, width: 13, height: height), environment, false))
                }
            }
            return MathDrawing(size: CGSize(width: width, height: height), commands: commands)
        case .radical(let contents):
            let child = sequence(contents, font: font)
            let sign = atom(.text("√"), font: font * 1.4)
            let height = max(sign.size.height, child.size.height + 3)
            var commands = sign.moved(0, 0)
            commands += child.moved(sign.size.width, height - child.size.height)
            commands.append(.line(CGPoint(x: sign.size.width, y: height - child.size.height),
                                  CGPoint(x: sign.size.width + child.size.width, y: height - child.size.height), 1))
            return MathDrawing(size: CGSize(width: sign.size.width + child.size.width, height: height), commands: commands)
        case .scripted(let base, let upper, let lower):
            let main = atom(base, font: font)
            let small = max(10, font * 0.7)
            let sup = upper.map { sequence($0, font: small) }
            let sub = lower.map { sequence($0, font: small) }
            let extra = max(sup?.size.width ?? 0, sub?.size.width ?? 0)
            let height = max(main.size.height + small * 0.6,
                             (sup?.size.height ?? 0) + (sub?.size.height ?? 0))
            let mainY = max(0, (height - main.size.height) * 0.55)
            var commands = main.moved(0, mainY)
            if let sup { commands += sup.moved(main.size.width, 0) }
            if let sub { commands += sub.moved(main.size.width, height - sub.size.height) }
            return MathDrawing(size: CGSize(width: main.size.width + extra + 1, height: height), commands: commands)
        }
    }
}

private final class MathDrawingCache {
    static let shared = MathDrawingCache()
    private let cache = NSCache<NSString, DrawingBox>()
    private final class DrawingBox: NSObject {
        let drawing: MathDrawing
        init(_ drawing: MathDrawing) { self.drawing = drawing }
    }
    private init() {
        cache.countLimit = 48
        cache.totalCostLimit = 12 * 1024 * 1024
    }
    func drawing(latex: String, size: CGFloat) -> MathDrawing {
        let key = "\(size)|\(latex)" as NSString
        if let hit = cache.object(forKey: key) { return hit.drawing }
        var parser = MathParser(latex)
        let drawing = MathDrawingBuilder.sequence(parser.parse(), font: size)
        // Approximate retained draw-command memory. Cache bounds are intentionally small.
        let cost = drawing.commands.count * 100 + latex.utf16.count * 2
        if cost < 2_000_000 { cache.setObject(DrawingBox(drawing), forKey: key, cost: cost) }
        return drawing
    }
}

private final class MathCanvasView: NSView {
    var darkInk = false { didSet { if darkInk != oldValue { needsDisplay = true } } }
    var drawing: MathDrawing = MathDrawing(size: .zero, commands: []) {
        didSet {
            frame.size = CGSize(width: max(1, drawing.size.width + 12), height: max(1, drawing.size.height + 12))
            needsDisplay = true
        }
    }
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        let ink = darkInk
            ? NSColor(calibratedRed: 0.13, green: 0.19, blue: 0.17, alpha: 1)
            : NSColor(calibratedRed: 0.96, green: 0.95, blue: 0.87, alpha: 1)
        for command in drawing.commands {
            switch command {
            case .text(let item):
                let font = NSFont(name: "Times New Roman", size: item.fontSize) ?? NSFont.systemFont(ofSize: item.fontSize)
                let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: ink]
                (item.value as NSString).draw(at: CGPoint(x: item.position.x + 6, y: item.position.y + 6),
                                              withAttributes: attributes)
            case .line(let start, let end, let thickness):
                let line = NSBezierPath()
                line.lineWidth = thickness
                line.move(to: CGPoint(x: start.x + 6, y: start.y + 6))
                line.line(to: CGPoint(x: end.x + 6, y: end.y + 6))
                ink.setStroke(); line.stroke()
            case .delimiter(let rect, let environment, let leading):
                let r = rect.offsetBy(dx: 6, dy: 6)
                let line = NSBezierPath()
                line.lineWidth = 1.75
                let x = leading ? r.maxX - 2 : r.minX + 2
                let sign: CGFloat = leading ? 1 : -1
                if environment == "vmatrix" || environment == "Vmatrix" {
                    let mid = (r.minX + r.maxX) / 2
                    line.move(to: CGPoint(x: mid, y: r.minY))
                    line.line(to: CGPoint(x: mid, y: r.maxY))
                    if environment == "Vmatrix" {
                        line.move(to: CGPoint(x: mid + 3, y: r.minY))
                        line.line(to: CGPoint(x: mid + 3, y: r.maxY))
                    }
                } else if ["bmatrix", "Bmatrix", "cases"].contains(environment) {
                    line.move(to: CGPoint(x: x - sign * 9, y: r.minY + 1))
                    line.line(to: CGPoint(x: x, y: r.minY + 1))
                    line.line(to: CGPoint(x: x, y: r.maxY - 1))
                    line.line(to: CGPoint(x: x - sign * 9, y: r.maxY - 1))
                } else {
                    line.move(to: CGPoint(x: x, y: r.minY + 1))
                    line.curve(to: CGPoint(x: x, y: r.maxY - 1),
                               controlPoint1: CGPoint(x: x - sign * 13, y: r.minY + r.height * 0.22),
                               controlPoint2: CGPoint(x: x - sign * 13, y: r.minY + r.height * 0.78))
                }
                ink.setStroke(); line.stroke()
            }
        }
    }
}

private struct NativeMathView: NSViewRepresentable {
    let latex: String
    var fontSize: CGFloat = 19
    var darkInk = false
    func makeNSView(context: Context) -> NSScrollView {
        let scroll = NSScrollView()
        scroll.drawsBackground = false
        scroll.hasHorizontalScroller = true
        scroll.hasVerticalScroller = true
        scroll.autohidesScrollers = true
        scroll.documentView = MathCanvasView()
        return scroll
    }
    func updateNSView(_ scroll: NSScrollView, context: Context) {
        guard let canvas = scroll.documentView as? MathCanvasView else { return }
        canvas.darkInk = darkInk
        let key = "\(fontSize)|\(latex)"
        guard context.coordinator.lastKey != key else { return }
        context.coordinator.lastKey = key
        canvas.drawing = MathDrawingCache.shared.drawing(latex: latex, size: fontSize)
    }
    func sizeThatFits(_ proposal: ProposedViewSize, nsView: NSScrollView, context: Context) -> CGSize? {
        // The outer worksheet receives a bounded and stable height. The AppKit
        // scrollview handles oversized content without creating nested SwiftUI views.
        let drawing = MathDrawingCache.shared.drawing(latex: latex, size: fontSize)
        let offeredWidth = proposal.width ?? .nan
        let viewportWidth = offeredWidth.isFinite && offeredWidth > 0
            ? offeredWidth : min(800, max(120, drawing.size.width + 12))
        return CGSize(width: viewportWidth,
                      height: min(460, max(32, drawing.size.height + 12)))
    }
    func makeCoordinator() -> Coordinator { Coordinator() }
    final class Coordinator { var lastKey = "" }
}

// MARK: - AppKit syntax-highlighted native input (no WebView)
private struct SyntaxEditor: NSViewRepresentable {
    @Binding var text: String
    var onFocus: () -> Void
    var onBlur: () -> Void
    var onMoveBetweenCells: (Int) -> Void
    var isSelected: Bool
    var moveCaretToEnd: Bool = false
    var onCaretMoved: () -> Void = {}
    var fontSize: CGFloat = 16
    var theme: String = "cream"
    var showLineNumbers: Bool = false

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeNSView(context: Context) -> NSScrollView {
        let scroll = NSTextView.scrollableTextView()
        scroll.hasVerticalScroller = true
        scroll.drawsBackground = true
        scroll.backgroundColor = backgroundColor
        guard let view = scroll.documentView as? NSTextView else { return scroll }
        view.isRichText = false
        view.isAutomaticQuoteSubstitutionEnabled = false
        view.isAutomaticDashSubstitutionEnabled = false
        view.isAutomaticTextReplacementEnabled = false
        view.allowsUndo = true
        view.font = NSFont.monospacedSystemFont(ofSize: fontSize, weight: .regular)
        view.insertionPointColor = theme == "dark" ? .white : .black
        view.textContainerInset = NSSize(width: 9, height: 8)
        view.delegate = context.coordinator
        let gutter = WorksheetLineRuler(scrollView: scroll, orientation: .verticalRuler)
        gutter.clientView = view
        scroll.verticalRulerView = gutter
        scroll.hasVerticalRuler = showLineNumbers
        scroll.rulersVisible = showLineNumbers
        view.string = text
        context.coordinator.highlight(view)
        context.coordinator.appliedStyle = "\(fontSize)|\(theme)"
        context.coordinator.appliedTheme = theme
        context.coordinator.appliedLineNumbers = showLineNumbers
        return scroll
    }

    func updateNSView(_ scroll: NSScrollView, context: Context) {
        context.coordinator.parent = self
        #if DEBUG
        if ProcessInfo.processInfo.environment["TENSORIA_PROFILE_UI"] == "1" {
            context.coordinator.updateCount += 1
            if context.coordinator.updateCount % 200 == 0 {
                NSLog("Tensoria editor: updateNSView called %d times for one native editor", context.coordinator.updateCount)
            }
        }
        #endif
        guard let view = scroll.documentView as? NSTextView else { return }
        // Only change native view properties when the preference actually changes.
        // Reassigning colors on every SwiftUI graph pass needlessly invalidates AppKit.
        if context.coordinator.appliedTheme != theme {
            scroll.backgroundColor = backgroundColor
            view.backgroundColor = backgroundColor
            view.insertionPointColor = theme == "dark" ? .white : .black
            context.coordinator.appliedTheme = theme
        }
        if context.coordinator.appliedLineNumbers != showLineNumbers {
            scroll.hasVerticalRuler = showLineNumbers
            scroll.rulersVisible = showLineNumbers
            scroll.verticalRulerView?.needsDisplay = true
            context.coordinator.appliedLineNumbers = showLineNumbers
        }
        let style = "\(fontSize)|\(theme)"
        if context.coordinator.appliedStyle != style {
            context.coordinator.highlight(view)
            context.coordinator.appliedStyle = style
        }
        if isSelected && !context.coordinator.wasSelected {
            // Dispatch after the SwiftUI/AppKit update has attached the scroll view.
            DispatchQueue.main.async { [weak view, weak coordinator = context.coordinator] in
                guard let view, view.window != nil,
                      coordinator?.parent.isSelected == true else { return }
                view.window?.makeFirstResponder(view)
            }
        }
        context.coordinator.wasSelected = isSelected
        if view.string != text {
            let selection = view.selectedRanges
            view.string = text
            view.selectedRanges = selection.filter {
                $0.rangeValue.location + $0.rangeValue.length <= (text as NSString).length
            }
            context.coordinator.highlight(view)
        }
        if moveCaretToEnd && !context.coordinator.caretPlacementScheduled {
            context.coordinator.caretPlacementScheduled = true
            DispatchQueue.main.async { [weak view, weak coordinator = context.coordinator] in
                guard let coordinator else { return }
                coordinator.caretPlacementScheduled = false
                guard let view, coordinator.parent.moveCaretToEnd, view.window != nil else { return }
                let length = (view.string as NSString).length
                view.window?.makeFirstResponder(view)
                view.setSelectedRange(NSRange(location: length, length: 0))
                view.scrollRangeToVisible(NSRange(location: length, length: 0))
                coordinator.parent.onCaretMoved()
            }
        }
    }

    private var backgroundColor: NSColor {
        switch theme {
        case "dark": return NSColor(calibratedRed: 0.14, green: 0.17, blue: 0.16, alpha: 1)
        case "white": return .white
        default: return NSColor(calibratedRed: 0.96, green: 0.95, blue: 0.87, alpha: 1)
        }
    }

    final class Coordinator: NSObject, NSTextViewDelegate {
        var parent: SyntaxEditor
        var wasSelected = false
        var caretPlacementScheduled = false
        var appliedStyle = ""
        var updateCount = 0
        var appliedTheme = ""
        var appliedLineNumbers = false
        init(_ parent: SyntaxEditor) { self.parent = parent }
        func textView(_ textView: NSTextView, doCommandBy commandSelector: Selector) -> Bool {
            // Arrow keys navigate within multiline source normally. Only when
            // the caret is already in the first/last logical line do they move
            // to a neighboring input cell; outputs are never keyboard targets.
            if commandSelector == #selector(NSResponder.moveUp(_:)) || commandSelector == #selector(NSResponder.moveDown(_:)) {
                let range = textView.selectedRange()
                if range.length == 0 {
                    let source = textView.string as NSString
                    let prefix = source.substring(to: min(range.location, source.length))
                    let suffix = source.substring(from: min(range.location, source.length))
                    let up = commandSelector == #selector(NSResponder.moveUp(_:))
                    if (up && !prefix.contains("\n")) || (!up && !suffix.contains("\n")) {
                        parent.onMoveBetweenCells(up ? -1 : 1)
                        return true
                    }
                }
                return false
            }
            guard commandSelector == #selector(NSResponder.insertNewline(_:)),
                  UserDefaults.standard.object(forKey: "Tensoria.autoIndent") as? Bool ?? true else { return false }
            let location = textView.selectedRange().location
            let content = textView.string as NSString
            let prefix = content.substring(to: min(location, content.length))
            let preceding = String(prefix.split(separator: "\n", omittingEmptySubsequences: false).last ?? "")
            let indent = String(preceding.prefix(while: { $0 == " " || $0 == "\t" }))
            textView.insertText("\n" + indent, replacementRange: textView.selectedRange())
            return true
        }
        func textDidBeginEditing(_ notification: Notification) { parent.onFocus() }
        func textDidEndEditing(_ notification: Notification) { parent.onBlur() }
        func textDidChange(_ notification: Notification) {
            guard let view = notification.object as? NSTextView else { return }
            let newText = view.string
            if parent.text != newText { parent.text = newText }
            highlight(view)
            view.enclosingScrollView?.verticalRulerView?.needsDisplay = true
        }
        func highlight(_ view: NSTextView) {
            guard let storage = view.textStorage else { return }
            let source = storage.string as NSString
            let full = NSRange(location: 0, length: source.length)
            // Attribute-only changes do not replace text and preserve the editing cursor/undo stack.
            storage.beginEditing()
            storage.setAttributes([
                .font: NSFont.monospacedSystemFont(ofSize: parent.fontSize, weight: .regular),
                .foregroundColor: parent.theme == "dark" ? NSColor.white : NSColor.black
            ], range: full)
            // Plain editor ink by design: no multicolored syntax highlighting.
            storage.endEditing()
        }
    }
}

// AppKit line-number gutter. Draws numbers alongside logical source lines,
// using the text system for actual line positions rather than guessing from font size.
private final class WorksheetLineRuler: NSRulerView {
    override var requiredThickness: CGFloat { 43 }
    override func drawHashMarksAndLabels(in rect: NSRect) {
        super.drawHashMarksAndLabels(in: rect)
        guard let view = clientView as? NSTextView,
              let layout = view.layoutManager else { return }
        let source = view.string as NSString
        let visible = view.visibleRect
        if source.length == 0 {
            ("1" as NSString).draw(at: NSPoint(x: 20, y: 7), withAttributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: 10, weight: .regular), .foregroundColor: NSColor.secondaryLabelColor])
            return
        }
        let attributes: [NSAttributedString.Key: Any] = [
            .font: NSFont.monospacedDigitSystemFont(ofSize: 10, weight: .regular),
            .foregroundColor: NSColor.secondaryLabelColor
        ]
        let width = bounds.width - 8
        var offset = 0
        var line = 1
        while offset <= source.length {
            let range = source.lineRange(for: NSRange(location: min(offset, source.length), length: 0))
            let glyph = layout.glyphIndexForCharacter(at: min(offset, max(0, source.length - 1)))
            let pos = layout.lineFragmentRect(forGlyphAt: glyph, effectiveRange: nil)
            let y = pos.minY + view.textContainerInset.height - visible.minY
            if y > visible.height + 40 { break }
            if y >= -20 {
                let string = String(line) as NSString
                let size = string.size(withAttributes: attributes)
                string.draw(at: NSPoint(x: width - size.width, y: y), withAttributes: attributes)
            }
            if NSMaxRange(range) <= offset || NSMaxRange(range) >= source.length { break }
            offset = NSMaxRange(range)
            line += 1
        }
    }
}

// MARK: - Subtle chalkboard grain, tiled asset. Avoids almost-invisible micro-strokes.
private struct ChalkboardSurface: View {
    let base: Color
    var intensity: Double = 0.6
    var body: some View {
        // The optional texture remains deferred. A plain color avoids an extra
        // GeometryReader and image-layout dependency on every scrolling pass.
        base.accessibilityHidden(true)
    }
}
