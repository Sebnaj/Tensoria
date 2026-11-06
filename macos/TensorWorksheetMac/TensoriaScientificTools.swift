import SwiftUI

// Saved per document ID in Application Support/Tensoria/History.
// Full worksheet copies include source, rendered outputs and optional symbolic snapshot.
struct WorksheetCheckpoint: Codable, Identifiable {
    var id = UUID()
    var date = Date()
    var label: String
    var document: WorksheetDocument
}
struct ScientificTensor: Codable, Identifiable {
    var name: String
    var rank: Int
    var variance: String
    var symmetries: [String]
    var lazy: Bool
    var cached: Int
    var components: Int
    var id: String { name }
}
struct ScientificSymbol: Codable, Identifiable {
    var name: String
    var value: String
    var id: String { name }
}
struct ScientificFunction: Codable, Identifiable {
    var name: String
    var args: [String]
    var id: String { name }
}
struct ScientificPerformance: Codable {
    var rss: Int
    var heapUsed: Int
    var cachedTensorComponents: Int
    var evaluatedCells: Int
    var recordedOutputs: Int
}
struct ScientificInspection: Codable {
    var tensors: [ScientificTensor]
    var symbols: [ScientificSymbol]
    var functions: [ScientificFunction]
    var dimension: Int?
    var coordinates: [String]
    var performance: ScientificPerformance
}
struct IdentityFailure: Codable, Identifiable {
    var indices: [Int]
    var residual: String
    var id: String { indices.map(String.init).joined(separator: ",") + ":" + residual }
}
struct IdentityVerification: Codable {
    var verified: Bool
    var tested: Int
    var rank: Int
    var failures: [IdentityFailure]
    var limitations: String
}

struct TensoriaScientificToolsView: View {
    @ObservedObject var model: WorkspaceModel
    @AppStorage("Tensoria.interfaceLanguage") private var interfaceLanguage = "system"
    private func ui(_ en: String, _ es: String) -> String { TensoriaUILanguage.text(en, es, selection: interfaceLanguage) }
    @Environment(\.dismiss) private var dismiss
    @State private var selection = 0
    @State private var checkpointLabel = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Label(ui("Tensoria · Scientific Tools", "Tensoria · Herramientas científicas"), systemImage: "atom")
                    .font(.title2.bold())
                Spacer()
                Button(ui("Refresh session", "Actualizar sesión")) { model.refreshScientificInspection() }
                    .disabled(model.busy)
                Button { dismiss() } label: { Label(ui("Close", "Cerrar"), systemImage: "xmark.circle") }
                    .keyboardShortcut(.cancelAction)
            }
            Picker(ui("Tool", "Herramienta"), selection: $selection) {
                Text(ui("History", "Historial")).tag(0)
                Text(ui("Objects", "Objetos")).tag(1)
                Text(ui("Performance", "Rendimiento")).tag(2)
                Text(ui("Algebra Trail", "Historial algebraico")).tag(3)
            }.pickerStyle(.segmented)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    switch selection {
                    case 0: historyView
                    case 1: objectsView
                    case 2: performanceView
                    case 3: algebraTrail
                    default: historyView
                    }
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
            Divider()
            Text(model.scientificStatus)
                .foregroundStyle(.secondary).font(.caption).lineLimit(2)
        }
        .padding(24)
        .frame(minWidth: 650, idealWidth: 760, minHeight: 500, idealHeight: 600)
        .onAppear { model.refreshScientificInspection() }
    }

    private var historyView: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(ui("Worksheet checkpoints", "Puntos de recuperación")).font(.headline)
            Text("Restore earlier versions of the entire worksheet, including results and mathematical state. Tensoria creates a checkpoint when you save a document; you can create one at any time.")
                .foregroundStyle(.secondary)
            HStack {
                TextField(ui("Checkpoint name", "Nombre del punto de recuperación"), text: $checkpointLabel)
                Button(ui("Create checkpoint", "Crear punto de recuperación")) {
                    model.createCheckpoint(label: checkpointLabel.isEmpty ? "Manual checkpoint" : checkpointLabel)
                    checkpointLabel = ""
                }
            }
            if model.scientificCheckpoints.isEmpty { Text(ui("No checkpoints yet.", "Aún no hay puntos de recuperación.")).foregroundStyle(.secondary) }
            ForEach(model.scientificCheckpoints) { point in
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(point.label).fontWeight(.medium)
                        Text(point.date.formatted(date: .abbreviated, time: .standard))
                            .font(.caption).foregroundStyle(.secondary)
                        Text("\(point.document.cells.count) cells · \(point.document.symbolicState == nil ? "No symbolic snapshot" : "Symbolic state saved")")
                            .font(.caption2).foregroundStyle(.secondary)
                    }
                    Spacer()
                    Button(ui("Restore", "Restaurar")) { model.restoreCheckpoint(point.id) }
                        .disabled(model.busy)
                }.padding(10).background(Color.gray.opacity(0.10), in: RoundedRectangle(cornerRadius: 8))
            }
        }
    }

    // Displays executed transformations from durable calculation results; this is
    // a visual audit trail of commands, not a claim to show internal CAS steps.
    private var algebraTrail: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(ui("Algebra transformation history", "Historial de transformaciones")).font(.headline)
            Text("Executed expression transformations in worksheet order. Each entry shows the actual command and returned result; internal simplifier steps are not recorded.")
                .font(.caption).foregroundStyle(.secondary)
            if let doc = model.current {
                let transformations = doc.cells.enumerated().flatMap { entry in
                    let index = entry.offset
                    let cell = entry.element
                    return cell.results.compactMap { result -> (Int, CalculationResult)? in
                        let operations = ["collect(","factor(","expand(","combine(","normal(","cancel(","numer(","denom(","coeff(","simplify(","subs(","subs_simultaneous("]
                        let input = result.input.lowercased()
                        return operations.contains(where: input.contains) ? (index+1,result) : nil
                    }
                }
                if transformations.isEmpty {
                    Text(ui("No algebra transformations have been executed yet.", "Aún no se han ejecutado transformaciones algebraicas.")).foregroundStyle(.secondary)
                }
                ForEach(Array(transformations.enumerated()), id: \.offset) { indexed in
                    let item = indexed.element
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Cell \(item.0)").font(.caption.bold()).foregroundStyle(.secondary)
                        Text(item.1.input).font(.system(.body, design: .monospaced)).textSelection(.enabled)
                        Image(systemName: "arrow.down").foregroundStyle(.secondary)
                        Text(item.1.value).font(.system(.body, design: .monospaced)).textSelection(.enabled)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        HStack(spacing: 12) {
                            Button(ui("Reuse input", "Reutilizar entrada")) {
                                model.insertResultCell(after: doc.cells[item.0 - 1].id, expression: item.1.input, documentID: doc.id)
                            }
                            Button(ui("Reuse result", "Reutilizar resultado")) {
                                model.insertResultCell(after: doc.cells[item.0 - 1].id, expression: item.1.value, documentID: doc.id)
                            }
                        }.buttonStyle(.borderless)
                        if let ms = item.1.milliseconds { Text(String(format: "%.1f ms", ms)).font(.caption2).foregroundStyle(.secondary) }
                    }.padding(11).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.gray.opacity(0.09), in: RoundedRectangle(cornerRadius: 8))
                }
            }
        }
    }

    private var objectsView: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(ui("Defined objects", "Objetos definidos")).font(.headline)
            if let data = model.scientificInspection {
                Text("Dimension: \(data.dimension.map(String.init) ?? "Not defined") · Coordinates: \(data.coordinates.joined(separator: ", "))")
                    .foregroundStyle(.secondary)
                Text("Tensors (\(data.tensors.count))").font(.subheadline.bold())
                if data.tensors.isEmpty { Text(ui("No defined tensors", "No hay tensores definidos")).foregroundStyle(.secondary) }
                ForEach(data.tensors) { tensor in
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\(tensor.name) · rank \(tensor.rank) · \(tensor.variance)").font(.system(.body, design: .monospaced))
                        Text("\(tensor.lazy ? "Lazy" : "Materialized") · \(tensor.components) possible components · \(tensor.cached) cached")
                            .font(.caption).foregroundStyle(.secondary)
                        if !tensor.symmetries.isEmpty {
                            Text("Verified symmetries: " + tensor.symmetries.joined(separator: ", "))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }.padding(8).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.gray.opacity(0.10), in: RoundedRectangle(cornerRadius: 7))
                }
                Text("Scalars / assigned symbols (\(data.symbols.count))").font(.subheadline.bold())
                ForEach(data.symbols) { symbol in
                    HStack(alignment: .top) {
                        Text(symbol.name).font(.system(.body, design: .monospaced))
                        Spacer()
                        Text(symbol.value).font(.system(.caption, design: .monospaced))
                            .textSelection(.enabled).lineLimit(3)
                    }
                }
                Text("Declared functions (\(data.functions.count))").font(.subheadline.bold())
                ForEach(data.functions) { f in Text(f.name + "(" + f.args.joined(separator: ", ") + ")").textSelection(.enabled) }
            } else {
                Text("Press Refresh session to inspect the live or saved symbolic state.").foregroundStyle(.secondary)
            }
        }
    }

    private var performanceView: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(ui("Symbolic engine performance", "Rendimiento del motor simbólico")).font(.headline)
            if let perf = model.scientificInspection?.performance {
                LabeledContent("Node process resident memory", value: ByteCountFormatter.string(fromByteCount: Int64(perf.rss), countStyle: .memory))
                LabeledContent("JavaScript heap in use", value: ByteCountFormatter.string(fromByteCount: Int64(perf.heapUsed), countStyle: .memory))
                LabeledContent("Evaluated cells", value: String(perf.evaluatedCells))
                LabeledContent("Stored outputs", value: String(perf.recordedOutputs))
                LabeledContent("Lazy tensor components cached", value: String(perf.cachedTensorComponents))
                LabeledContent("Most recent execution", value: String(format: "%.2f s", model.executionTime))
                Text("Memory values measure the Node calculation process, not the entire macOS application. Refresh to update.")
                    .font(.caption).foregroundStyle(.secondary)
            } else { Text("Run a calculation or refresh the session to obtain measurements.").foregroundStyle(.secondary) }
        }
    }


}
