import SwiftUI
import AppKit

// MARK: - UI localization (never changes mathematical commands or saved worksheet data)
enum TensoriaUILanguage {
    static func code(_ selection: String) -> String {
        if ["es", "en", "fr", "hi"].contains(selection) { return selection }
        let preferred = Locale.preferredLanguages.first?.lowercased() ?? "en"
        let prefix = String(preferred.prefix(2))
        return ["es", "en", "fr", "hi"].contains(prefix) ? prefix : "en"
    }
    static func isSpanish(_ selection: String) -> Bool { code(selection) == "es" }
    static func spanish(_ selection: String) -> Bool { isSpanish(selection) }
    // Review of French/Hindi scientific terminology is deferred; translations
    // currently cover common controls and fallback to English for unknown labels.
    private static let french: [String: String] = [
        "Help":"Aide", "Settings":"Paramètres", "General":"Général", "Appearance":"Apparence",
        "Calculations":"Calculs", "Notation":"Notation", "Files":"Fichiers",
        "Shortcuts":"Raccourcis", "Language":"Langue", "Interface language":"Langue de l’interface",
        "System default":"Langue du système", "Run All":"Tout exécuter", "Run Cell":"Exécuter la cellule",
        "Stop Calculation":"Arrêter le calcul", "Open":"Ouvrir", "Save":"Enregistrer",
        "Close":"Fermer", "Cancel":"Annuler", "Insert":"Insérer", "Search":"Rechercher",
        "Performance":"Performances", "History":"Historique", "Scientific Tools":"Outils scientifiques",
        "Results":"Résultats", "Geometry":"Géométrie", "Algebra":"Algèbre",
        "Default simplification":"Simplification par défaut", "None":"Aucune",
        "Basic (recommended)":"Basique (recommandée)", "Advanced":"Avancée",
        "Execution":"Exécution", "Mathematical output":"Affichage mathématique",
        "Workspace background":"Fond de l’espace de travail", "Output presentation":"Affichage des résultats",
        "Copy Expression":"Copier l’expression", "Copy LaTeX":"Copier le LaTeX",
        "Send to New Cell":"Envoyer vers une nouvelle cellule", "Metric":"Métrique",
        "Symbols":"Symboles", "Session":"Session", "Defined Objects":"Objets définis"
    ]
    private static let hindi: [String: String] = [
        "Help":"सहायता", "Settings":"सेटिंग्स", "General":"सामान्य", "Appearance":"रूप-रंग",
        "Calculations":"गणनाएँ", "Notation":"संकेतन", "Files":"फ़ाइलें", "Shortcuts":"शॉर्टकट",
        "Language":"भाषा", "Interface language":"इंटरफ़ेस की भाषा", "System default":"सिस्टम की भाषा",
        "Run All":"सभी चलाएँ", "Run Cell":"सेल चलाएँ", "Stop Calculation":"गणना रोकें",
        "Open":"खोलें", "Save":"सहेजें", "Close":"बंद करें", "Cancel":"रद्द करें",
        "Insert":"डालें", "Search":"खोजें", "Performance":"प्रदर्शन", "History":"इतिहास",
        "Scientific Tools":"वैज्ञानिक उपकरण", "Results":"परिणाम", "Geometry":"ज्यामिति",
        "Algebra":"बीजगणित", "Default simplification":"डिफ़ॉल्ट सरलीकरण",
        "None":"कोई नहीं", "Basic (recommended)":"मूल (अनुशंसित)", "Advanced":"उन्नत",
        "Execution":"निष्पादन", "Mathematical output":"गणितीय आउटपुट",
        "Workspace background":"कार्यस्थान की पृष्ठभूमि", "Output presentation":"परिणाम प्रस्तुति",
        "Copy Expression":"व्यंजक कॉपी करें", "Copy LaTeX":"LaTeX कॉपी करें",
        "Send to New Cell":"नए सेल में भेजें", "Metric":"मेट्रिक",
        "Symbols":"प्रतीक", "Session":"सत्र", "Defined Objects":"परिभाषित ऑब्जेक्ट"
    ]
    static func text(_ english: String, _ spanish: String, selection: String) -> String {
        switch code(selection) {
        case "es": return spanish
        case "fr": return french[english] ?? english
        case "hi": return hindi[english] ?? english
        default: return english
        }
    }
}

// MARK: - Tensoria chalkboard palette

enum TensoriaPalette {
    static let deepGreen = Color(red: 0.065, green: 0.20, blue: 0.16)
    static let forest = Color(red: 0.10, green: 0.27, blue: 0.22)
    static let sage = Color(red: 0.33, green: 0.48, blue: 0.39)
    static let gold = Color(red: 0.87, green: 0.72, blue: 0.39)
    static let cream = Color(red: 0.96, green: 0.95, blue: 0.87)
    static let canvas = Color(red: 0.94, green: 0.95, blue: 0.91)
    static let paper = Color(red: 0.995, green: 0.995, blue: 0.97)
}

extension Notification.Name {
    static let showMetricStudio = Notification.Name("Tensoria.showMetricStudio")
    static let showShortcutSettings = Notification.Name("Tensoria.showShortcutSettings")
    static let showWorksheetFind = Notification.Name("Tensoria.showWorksheetFind")
}

// MARK: - User-configurable menu shortcuts

struct ShortcutChoice: Codable, Equatable {
    var key: String
    var modifier: String
    var signature: String { modifier + ":" + key.lowercased() }
    var display: String {
        let prefix: String
        switch modifier {
        case "cmdShift": prefix = "⌘⇧"
        case "cmdOption": prefix = "⌘⌥"
        case "cmdControl": prefix = "⌘⌃"
        default: prefix = "⌘"
        }
        return prefix + (key == "return" ? "↩" : key == "delete" ? "⌫" : key.uppercased())
    }
}

@MainActor final class ShortcutSettings: ObservableObject {
    static let actions: [(id: String, title: String)] = [
        ("runCell", "Run Cell"), ("runAll", "Run All"),
        ("runAffected", "Run Affected"), ("stop", "Stop Calculation"),
        ("insertAbove", "Insert Cell Above"), ("insertBelow", "Insert Cell Below"),
        ("convertText", "Convert to Text Cell"), ("convertCalculation", "Convert to Calculation Cell"),
        ("find", "Find and Replace"), ("deleteCell", "Delete Selected Cell")
    ]
    static let defaults: [String: ShortcutChoice] = [
        "runCell": ShortcutChoice(key: "return", modifier: "cmd"),
        "runAll": ShortcutChoice(key: "return", modifier: "cmdShift"),
        "runAffected": ShortcutChoice(key: "r", modifier: "cmdShift"),
        "stop": ShortcutChoice(key: ".", modifier: "cmd"),
        "insertAbove": ShortcutChoice(key: "k", modifier: "cmd"),
        "insertBelow": ShortcutChoice(key: "j", modifier: "cmd"),
        "convertText": ShortcutChoice(key: "y", modifier: "cmd"),
        "convertCalculation": ShortcutChoice(key: "m", modifier: "cmdShift"),
        "find": ShortcutChoice(key: "f", modifier: "cmd"),
        "deleteCell": ShortcutChoice(key: "delete", modifier: "cmd")
    ]
    @Published private(set) var choices: [String: ShortcutChoice]

    init() {
        if let data = UserDefaults.standard.data(forKey: "TensoriaKeyboardShortcuts"),
           let saved = try? JSONDecoder().decode([String: ShortcutChoice].self, from: data) {
            choices = Self.defaults.merging(saved) { _, override in override }
        } else { choices = Self.defaults }
    }
    func choice(_ action: String) -> ShortcutChoice {
        choices[action] ?? Self.defaults[action] ?? ShortcutChoice(key: "x", modifier: "cmdOption")
    }
    func keyboardShortcut(_ action: String) -> KeyboardShortcut {
        let value = choice(action)
        let key: KeyEquivalent = value.key == "return" ? .return : value.key == "delete" ? KeyEquivalent("\u{7F}") : KeyEquivalent(Character(value.key))
        let flags: EventModifiers
        switch value.modifier {
        case "cmdShift": flags = [.command, .shift]
        case "cmdOption": flags = [.command, .option]
        case "cmdControl": flags = [.command, .control]
        default: flags = [.command]
        }
        return KeyboardShortcut(key, modifiers: flags)
    }
    // Fixed macOS document actions may not be overridden by worksheet shortcuts.
    func validate(_ pending: [String: ShortcutChoice]) -> String? {
        let system = Set(["cmd:t", "cmd:1", "cmd:2", "cmd:3", "cmd:4", "cmd:5", "cmd:6", "cmd:7", "cmd:8", "cmd:9", "cmd:n", "cmd:o", "cmd:s", "cmdShift:s", "cmd:q", "cmd:w", "cmd:h", "cmd:m", "cmd:,", "cmd:z", "cmdShift:z", "cmd:c", "cmd:v", "cmd:x", "cmd:a", "cmd:p"])
        var used = Set<String>()
        for action in Self.actions {
            guard let item = pending[action.id] else { return "Missing shortcut for \(action.title)." }
            let validKey = item.key == "return" || item.key == "delete" || (item.key.count == 1 && item.key.first?.isASCII == true && item.key.first?.isWhitespace == false)
            guard validKey else { return "Use one character, 'return', or 'delete' for \(action.title)." }
            guard ["cmd", "cmdShift", "cmdOption", "cmdControl"].contains(item.modifier) else { return "Invalid modifier." }
            let signature = item.signature
            if system.contains(signature) { return "\(item.display) conflicts with a reserved macOS document shortcut." }
            if !used.insert(signature).inserted { return "Duplicate shortcut: \(item.display)." }
        }
        return nil
    }
    func save(_ pending: [String: ShortcutChoice]) -> String? {
        if let problem = validate(pending) { return problem }
        choices = pending
        if let encoded = try? JSONEncoder().encode(pending) {
            UserDefaults.standard.set(encoded, forKey: "TensoriaKeyboardShortcuts")
        }
        return nil
    }
}

struct ShortcutPreferencesView: View {
    @ObservedObject var settings: ShortcutSettings
    @Environment(\.dismiss) private var dismiss
    @State private var pending: [String: ShortcutChoice] = [:]
    @State private var errorMessage = ""
    private let modifiers = [
        ("cmd", "⌘ Command"), ("cmdShift", "⌘ Shift"),
        ("cmdOption", "⌘ Option"), ("cmdControl", "⌘ Control")
    ]
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Image(systemName: "keyboard").font(.title2)
                Text("Keyboard Shortcuts").font(.title2.bold())
                Spacer()
            }
            Text("Edit the key and modifier for each worksheet action. Type delete for ⌫. ⌘T and ⌘1–⌘9 are reserved for tabs. Menu shortcuts update after Save.")
                .font(.callout).foregroundStyle(.secondary)
            Form {
                ForEach(ShortcutSettings.actions, id: \.id) { action in
                    HStack {
                        Text(action.title).frame(width: 170, alignment: .leading)
                        Picker("Modifier", selection: Binding(
                            get: { pending[action.id]?.modifier ?? "cmd" },
                            set: { pending[action.id, default: ShortcutChoice(key: "x", modifier: "cmd")].modifier = $0 }
                        )) {
                            ForEach(modifiers, id: \.0) { item in Text(item.1).tag(item.0) }
                        }.labelsHidden().frame(width: 150)
                        TextField("Key", text: Binding(
                            get: { pending[action.id]?.key ?? "" },
                            set: { pending[action.id, default: ShortcutChoice(key: "x", modifier: "cmd")].key = $0.lowercased() }
                        )).textFieldStyle(.roundedBorder).frame(width: 85)
                        Text(pending[action.id]?.display ?? "").font(.system(.callout, design: .monospaced))
                            .frame(width: 75, alignment: .trailing)
                    }
                }
            }.formStyle(.grouped)
            if !errorMessage.isEmpty { Label(errorMessage, systemImage: "exclamationmark.triangle").foregroundStyle(.red) }
            HStack {
                Button("Restore Defaults") { pending = ShortcutSettings.defaults; errorMessage = "" }
                Spacer()
                Button("Cancel") { dismiss() }
                Button("Save Shortcuts") {
                    if let error = settings.save(pending) { errorMessage = error }
                    else { dismiss() }
                }.buttonStyle(.borderedProminent).tint(TensoriaPalette.forest)
            }
        }
        .padding(24)
        .frame(width: 700, height: 610)
        .background(TensoriaPalette.canvas)
        .onAppear { pending = Dictionary(uniqueKeysWithValues: ShortcutSettings.actions.map { ($0.id, settings.choice($0.id)) }) }
    }
}

// MARK: - Editable symmetric metric matrices

struct MetricDraft {
    var originalName: String? = nil
    var name = "mymetric"
    var label = "My metric"
    var dimensions = 4
    var coordinateText = "t,r,theta,phi"
    var matrix: [[String]] = []
    var dependencyText = ""

    init() { resize(to: 4) }
    init(preset: [String: Any]) {
        name = preset["name"] as? String ?? "mymetric"
        label = preset["label"] as? String ?? name
        originalName = name
        let coords = preset["coordinates"] as? [String] ?? ["t", "r"]
        dimensions = coords.count
        coordinateText = coords.joined(separator: ",")
        let rows = preset["matrixComponents"] as? [[String]]
        if let rows, rows.count == dimensions, rows.allSatisfy({ $0.count == dimensions }) {
            matrix = rows
        } else {
            matrix = Array(repeating: Array(repeating: "0", count: dimensions), count: dimensions)
            // Files imported before the graphical editor retain the complete metric expression.
            let metric = (preset["metric"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let flat = Self.stripBrackets(metric)
            let values = Self.splitTopLevel(flat)
            if values.count == dimensions && values.allSatisfy({ !$0.hasPrefix("[") }) {
                for i in 0..<dimensions { matrix[i][i] = values[i] }
            } else if values.count == dimensions && values.allSatisfy({ $0.hasPrefix("[") }) {
                let parsedRows = values.map { Self.splitTopLevel(Self.stripBrackets($0)) }
                if parsedRows.allSatisfy({ $0.count == dimensions }) { matrix = parsedRows }
            }
        }
        let functions = (preset["dependencies"] as? [[String: Any]]) ?? []
        dependencyText = functions.compactMap { item in
            guard let name = item["name"] as? String, let args = item["args"] as? [String] else { return nil }
            return name + "(" + args.joined(separator: ",") + ")"
        }.joined(separator: "; ")
    }
    private static func stripBrackets(_ s: String) -> String {
        let trimmed = s.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.hasPrefix("[") && trimmed.hasSuffix("]") { return String(trimmed.dropFirst().dropLast()) }
        return trimmed
    }
    private static func splitTopLevel(_ input: String) -> [String] {
        var fields: [String] = [], buffer = "", squareDepth = 0, roundDepth = 0
        for ch in input {
            if ch == "," && squareDepth == 0 && roundDepth == 0 {
                fields.append(buffer.trimmingCharacters(in: .whitespacesAndNewlines))
                buffer = ""
                continue
            }
            buffer.append(ch)
            if ch == "[" { squareDepth += 1 }
            if ch == "]" { squareDepth -= 1 }
            if ch == "(" { roundDepth += 1 }
            if ch == ")" { roundDepth -= 1 }
        }
        fields.append(buffer.trimmingCharacters(in: .whitespacesAndNewlines))
        return fields
    }
    mutating func resize(to n: Int) {
        let old = matrix
        dimensions = n
        matrix = Array(repeating: Array(repeating: "0", count: n), count: n)
        for i in 0..<min(n, old.count) {
            for j in 0..<min(n, old[i].count) { matrix[i][j] = old[i][j] }
        }
    }
    mutating func put(_ value: String, row: Int, col: Int) {
        guard row < dimensions, col < dimensions else { return }
        matrix[row][col] = value
        matrix[col][row] = value
    }
    func makePreset() throws -> [String: Any] {
        func invalid(_ text: String) -> NSError { NSError(domain: "TensoriaMetricStudio", code: 1, userInfo: [NSLocalizedDescriptionKey: text]) }
        let coords = coordinateText.split(separator: ",", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
        guard coords.count == dimensions, Set(coords).count == dimensions,
              coords.allSatisfy({ $0.range(of: "^[A-Za-z][A-Za-z0-9_]*$", options: .regularExpression) != nil }) else {
            throw invalid("Enter exactly \(dimensions) distinct coordinate names separated by commas.")
        }
        guard name.range(of: "^[A-Za-z][A-Za-z0-9_]*$", options: .regularExpression) != nil else {
            throw invalid("Metric name must begin with a letter and contain letters, digits, or underscores.")
        }
        guard matrix.allSatisfy({ $0.allSatisfy({ !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) }) else {
            throw invalid("All metric components must contain an expression, including zeros.")
        }
        guard matrix.flatMap({ $0 }).contains(where: { $0.trimmingCharacters(in: .whitespacesAndNewlines) != "0" }) else {
            throw invalid("The zero matrix is degenerate. Enter a nonzero metric.")
        }
        var functions: [[String: Any]] = []
        let declarations = dependencyText.split(separator: ";").map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        for declaration in declarations {
            guard let left = declaration.firstIndex(of: "("), declaration.hasSuffix(")") else {
                throw invalid("Declare functions as A(t,r); B(t,r).")
            }
            let function = String(declaration[..<left]).trimmingCharacters(in: .whitespaces)
            let contents = declaration[declaration.index(after: left)..<declaration.index(before: declaration.endIndex)]
            let args = contents.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }
            guard function.range(of: "^[A-Za-z][A-Za-z0-9_]*$", options: .regularExpression) != nil,
                  !args.isEmpty, Set(args).count == args.count, args.allSatisfy({ coords.contains($0) }),
                  !functions.contains(where: { ($0["name"] as? String) == function }) else {
                throw invalid("Invalid function or dependencies: \(declaration).")
            }
            functions.append(["name": function, "args": args])
        }
        let rows = matrix.map { "[" + $0.joined(separator: ",") + "]" }
        return ["name": name, "label": label, "coordinates": coords,
                "metric": "[" + rows.joined(separator: ",") + "]", "matrixComponents": matrix,
                "dependencies": functions]
    }
}

struct MetricStudioView: View {
    @ObservedObject var model: WorkspaceModel
    @Environment(\.dismiss) private var dismiss
    @State private var draft = MetricDraft()
    @State private var errorMessage = ""
    @State private var selectedPreset = ""
    @State private var selectedBuiltin = ""
    private func editableBuiltin(_ name: String) {
        guard let item = model.builtinMetricDefinitions.first(where: { ($0["name"] as? String) == name }) else { return }
        var copy = MetricDraft(preset: item)
        var proposed = name + "_custom"
        var index = 2
        let reserved = Set((model.customMetricNames + model.builtinMetricNames).map { $0.lowercased() })
        while reserved.contains(proposed.lowercased()) {
            proposed = name + "_custom_\(index)"
            index += 1
        }
        copy.name = proposed
        copy.label = (item["label"] as? String ?? name) + " (custom)"
        copy.originalName = nil
        draft = copy
        selectedPreset = ""
        selectedBuiltin = name
        errorMessage = ""
    }
    var body: some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 10) {
                Text("METRIC LIBRARY").font(.caption.weight(.bold)).foregroundStyle(TensoriaPalette.cream)
                Button { draft = MetricDraft(); selectedPreset = ""; selectedBuiltin = ""; errorMessage = "" } label: {
                    Label("New metric", systemImage: "plus.square")
                }.buttonStyle(.borderless).foregroundStyle(TensoriaPalette.cream)
                ScrollView(.vertical) {
                    VStack(alignment: .leading, spacing: 10) {
                Text("BUILT-IN METRICS").font(.system(size: 10, weight: .bold))
                    .foregroundStyle(TensoriaPalette.sage)
                ForEach(model.builtinMetricNames, id: \.self) { name in
                    Button { editableBuiltin(name) } label: {
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: "cube.transparent").padding(.top, 3)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(model.builtinMetricDefinitions.first(where: { ($0["name"] as? String) == name })?["label"] as? String ?? name)
                                    .font(.system(size: 13, weight: .medium)).lineLimit(2)
                                Text("loadmetric(\(name))")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundStyle(TensoriaPalette.cream.opacity(0.75)).lineLimit(2)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(name == selectedBuiltin ? TensoriaPalette.gold : TensoriaPalette.cream)
                }
                Divider().overlay(TensoriaPalette.sage)
                Text("MY SAVED METRICS").font(.system(size: 10, weight: .bold))
                    .foregroundStyle(TensoriaPalette.sage)
                ForEach(model.customMetricNames, id: \.self) { name in
                    Button {
                        if let item = model.customMetricDefinitions.first(where: { ($0["name"] as? String) == name }) {
                            draft = MetricDraft(preset: item); selectedPreset = name; selectedBuiltin = ""; errorMessage = ""
                        }
                    } label: {
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: "square.grid.3x3").padding(.top, 3)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(model.customMetricDefinitions.first(where: { ($0["name"] as? String) == name })?["label"] as? String ?? name)
                                    .font(.system(size: 13, weight: .medium))
                                    .lineLimit(2)
                                Text("loadmetric(\(name))")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundStyle(TensoriaPalette.cream.opacity(0.75))
                                    .lineLimit(2)
                            }
                        }
                    }.buttonStyle(.plain).foregroundStyle(name == selectedPreset ? TensoriaPalette.gold : TensoriaPalette.cream)
                }
                    }
                }
                if !selectedPreset.isEmpty {
                    Button(role: .destructive) {
                        model.deleteMetricPreset(selectedPreset)
                        draft = MetricDraft(); selectedPreset = ""; selectedBuiltin = ""
                    } label: { Label("Delete metric", systemImage: "trash") }
                }
            }
            .padding(20)
            .frame(width: 245).frame(maxHeight: .infinity, alignment: .topLeading)
            .background(TensoriaPalette.deepGreen)
            ScrollView {
                VStack(alignment: .leading, spacing: 15) {
                    HStack {
                        Text("Metric Studio").font(.system(.title, design: .serif, weight: .bold)).foregroundStyle(TensoriaPalette.forest)
                        Spacer()
                        Text("gμν = gνμ").font(.system(.title3, design: .serif)).foregroundStyle(TensoriaPalette.sage)
                    }
                    Text("Select any saved metric to edit its name, coordinates, symmetric matrix components, and function dependencies. Save to update that metric in your library.")
                        .font(.callout).foregroundStyle(.secondary)
                    if !selectedPreset.isEmpty {
                        Text("Editing saved metric: loadmetric(\(selectedPreset))")
                            .font(.system(.caption, design: .monospaced))
                            .foregroundStyle(TensoriaPalette.forest)
                    }
                    if !selectedBuiltin.isEmpty {
                        Label("Editing a copy of built-in loadmetric(\(selectedBuiltin)). The original remains unchanged; save this copy under a new command name.", systemImage: "doc.on.doc")
                            .font(.caption).foregroundStyle(TensoriaPalette.forest)
                    }
                    HStack {
                        VStack(alignment: .leading) {
                            Text("Command name").font(.caption)
                            TextField("mymetric", text: $draft.name).textFieldStyle(.roundedBorder)
                        }
                        VStack(alignment: .leading) {
                            Text("Display name").font(.caption)
                            TextField("My metric", text: $draft.label).textFieldStyle(.roundedBorder)
                        }
                    }
                    if let previous = draft.originalName, previous != draft.name {
                        Label("Changing the load name will not rewrite existing worksheet commands. Update loadmetric(\(previous)) to loadmetric(\(draft.name)) in affected worksheets.", systemImage: "exclamationmark.triangle")
                            .font(.caption)
                            .foregroundStyle(.orange)
                    }
                    HStack {
                        Text("Dimension")
                        Picker("Dimension", selection: Binding(
                            get: { draft.dimensions }, set: { draft.resize(to: $0) }
                        )) {
                            ForEach(2...4, id: \.self) { n in Text("\(n)D").tag(n) }
                        }.labelsHidden().frame(width: 90)
                        Text("Coordinates")
                        TextField("t,r,theta,phi", text: $draft.coordinateText).textFieldStyle(.roundedBorder)
                    }
                    HStack {
                        Text("Metric components").font(.headline)
                        Spacer()
                        Text("Editable gμν matrix").font(.caption).foregroundStyle(.secondary)
                    }
                    Text("Enter expressions such as -A(t,r), B(t,r), r^2 or 0. Upper and lower triangles stay synchronized.")
                        .font(.caption).foregroundStyle(.secondary)
                    Grid(horizontalSpacing: 8, verticalSpacing: 8) {
                        ForEach(0..<draft.dimensions, id: \.self) { row in
                            GridRow {
                                ForEach(0..<draft.dimensions, id: \.self) { col in
                                    TextField("g[\(row),\(col)]", text: Binding(
                                        get: { draft.matrix[row][col] },
                                        set: { draft.put($0, row: row, col: col) }
                                    ))
                                    .textFieldStyle(.roundedBorder)
                                    .font(.system(.callout, design: .monospaced))
                                    .frame(minWidth: 100)
                                    .help("g[\(row),\(col)]")
                                }
                            }
                        }
                    }
                    Text("Function dependencies").font(.headline)
                    TextField("A(t,r); B(t,r)", text: $draft.dependencyText)
                        .textFieldStyle(.roundedBorder)
                    Text("Declare each function of the coordinates explicitly; leave blank for constant or coordinate-only metrics.")
                        .font(.caption).foregroundStyle(.secondary)
                    if !errorMessage.isEmpty { Label(errorMessage, systemImage: "exclamationmark.triangle").foregroundStyle(.red) }
                    HStack {
                        Button("Close") { dismiss() }
                        Spacer()
                        Button("Save to library") {
                            do {
                                try model.saveMetricPreset(draft.makePreset(), replacing: draft.originalName)
                                selectedPreset = draft.name
                                selectedBuiltin = ""
                                draft.originalName = draft.name
                                errorMessage = ""
                            } catch { errorMessage = error.localizedDescription }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(TensoriaPalette.forest)
                        Button("Save & Insert") {
                            do {
                                try model.saveMetricPreset(draft.makePreset(), replacing: draft.originalName)
                                model.insertMetric(draft.name)
                                dismiss()
                            } catch { errorMessage = error.localizedDescription }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(TensoriaPalette.forest)
                    }
                }
                .padding(24)
                .frame(minWidth: 640, alignment: .leading)
            }
            .background(TensoriaPalette.canvas)
        }
        .frame(minWidth: 900, minHeight: 660)
    }
}

// MARK: - Unified native Preferences window (live UserDefaults bindings)
struct TensoriaPreferencesView: View {
    @ObservedObject var shortcuts: ShortcutSettings
    @AppStorage("Tensoria.interfaceLanguage") private var interfaceLanguage = "system"
    @AppStorage("Tensoria.editorFontSize") private var editorFontSize = 16.0
    @AppStorage("Tensoria.outputFontSize") private var outputFontSize = 19.0
    @AppStorage("Tensoria.editorTheme") private var editorTheme = "cream"
    @AppStorage("Tensoria.workspaceTheme") private var workspaceTheme = "green"
    @AppStorage("Tensoria.autoIndent") private var autoIndent = true
    @AppStorage("Tensoria.showLineNumbers") private var showLineNumbers = false
    @AppStorage("Tensoria.showExecutionTime") private var showExecutionTime = true
    @AppStorage("Tensoria.collapseLongResults") private var collapseLongResults = true
    @AppStorage("Tensoria.maxResultCharacters") private var maxResultCharacters = 2000
    @AppStorage("Tensoria.mathOutput") private var mathOutput = true
    @AppStorage("Tensoria.warnLongRunAll") private var warnLongRunAll = true
    @AppStorage("Tensoria.maxExecutionSeconds") private var maxExecutionSeconds = 180
    @AppStorage("Tensoria.simplificationLevel") private var simplificationLevel = "basic"
    @AppStorage("Tensoria.recoveryEnabled") private var recoveryEnabled = true
    @AppStorage("Tensoria.restoreOnLaunch") private var restoreOnLaunch = true
    @AppStorage("Tensoria.saveSymbolicState") private var saveSymbolicState = true
    @AppStorage("Tensoria.autosaveInterval") private var autosaveInterval = 30.0

    private func ui(_ english: String, _ spanish: String) -> String { TensoriaUILanguage.text(english, spanish, selection: interfaceLanguage) }

    var body: some View {
        TabView {
            general.tabItem { Label(TensoriaUILanguage.text("General", "General", selection: interfaceLanguage), systemImage: "globe") }
            appearance.tabItem { Label(ui("Appearance", "Apariencia"), systemImage: "paintbrush") }
            calculations.tabItem { Label(ui("Calculations", "Cálculos"), systemImage: "function") }
            notation.tabItem { Label(ui("Notation", "Notación"), systemImage: "sum") }
            files.tabItem { Label(ui("Files", "Archivos"), systemImage: "folder") }
            ShortcutPreferencesView(settings: shortcuts)
                .tabItem { Label(ui("Shortcuts", "Atajos"), systemImage: "keyboard") }
        }
        .frame(width: 770, height: 670)
        .preferredColorScheme(.light)
    }

    private var general: some View {
        Form {
            Section(TensoriaUILanguage.text("Language", "Idioma", selection: interfaceLanguage)) {
                Picker(TensoriaUILanguage.text("Interface language", "Idioma de la interfaz", selection: interfaceLanguage), selection: $interfaceLanguage) {
                    Text(TensoriaUILanguage.text("System default", "Automático (sistema)", selection: interfaceLanguage)).tag("system")
                    Text("Español").tag("es")
                    Text("English").tag("en")
                    Text("Français").tag("fr")
                    Text("हिन्दी").tag("hi")
                }
                Text(TensoriaUILanguage.text("Changes apply immediately to supported UI. Commands and .tw documents remain unchanged.", "La interfaz se actualiza al instante. Los comandos y documentos .tw no cambian.", selection: interfaceLanguage))
                    .font(.caption).foregroundStyle(.secondary)
            }
        }.formStyle(.grouped)
    }

    private var appearance: some View {
        Form {
            Section(ui("Workspace background", "Fondo de la interfaz")) {
                Picker(ui("Workspace color", "Color de fondo"), selection: $workspaceTheme) {
                    Text(ui("Forest green (default)", "Verde pizarrón (predeterminado)")).tag("green")
                    Text(ui("Cream", "Crema")).tag("cream")
                    Text(ui("White", "Blanco")).tag("white")
                }
                Text(ui("Changes the workspace and sidebars, not mathematical expressions, commands or saved worksheets.", "Cambia el área de trabajo y los paneles, no las expresiones, comandos ni los documentos guardados."))
                    .font(.caption).foregroundStyle(.secondary)
            }
            Section(ui("Editor", "Editor")) {
                HStack { Text(ui("Input font size", "Tamaño de entrada")); Slider(value: $editorFontSize, in: 12...24, step: 1); Text("\(Int(editorFontSize)) pt").monospacedDigit().frame(width: 55) }
                Picker(ui("Cell background", "Fondo de celda"), selection: $editorTheme) {
                    Text(ui("Cream with black text", "Crema con texto negro")).tag("cream")
                    Text(ui("White with black text", "Blanco con texto negro")).tag("white")
                    Text(ui("Dark with white text", "Oscuro con texto blanco")).tag("dark")
                }
                Text(ui("All input uses a single ink color; syntax highlighting is disabled.", "La entrada usa un solo color de texto, sin resaltado de sintaxis."))
                    .font(.caption).foregroundStyle(.secondary)
                Toggle(ui("Automatic indentation in calculation cells", "Sangría automática en celdas de cálculo"), isOn: $autoIndent)
                Toggle(ui("Show line numbers", "Mostrar números de línea"), isOn: $showLineNumbers)
            }
            Section(ui("Mathematical output", "Salida matemática")) {
                HStack { Text(ui("Equation font size", "Tamaño de ecuaciones")); Slider(value: $outputFontSize, in: 12...30, step: 1); Text("\(Int(outputFontSize)) pt").monospacedDigit().frame(width: 55) }
            }
            Section(ui("Live preview", "Vista previa")) {
                Text("T{^a _b} := R{^a _c}*S{^c _b};")
                    .font(.system(size: editorFontSize, design: .monospaced))
                    .foregroundStyle(editorTheme == "dark" ? Color.white : Color.black)
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(editorTheme == "dark" ? Color(red: 0.14, green: 0.17, blue: 0.16) : (editorTheme == "white" ? Color.white : TensoriaPalette.cream), in: RoundedRectangle(cornerRadius: 8))
                Text("Rᵃ₍ᵦ₎ = 0").font(.system(size: outputFontSize, design: .serif)).foregroundStyle(TensoriaPalette.forest)
            }
        }.formStyle(.grouped)
    }

    private var calculations: some View {
        Form {
            Section(ui("Execution", "Ejecución")) {
                Picker(ui("Default simplification", "Simplificación predeterminada"), selection: $simplificationLevel) {
                    Text(ui("None", "Ninguna")).tag("none")
                    Text(ui("Basic (recommended)", "Básica (recomendada)")).tag("basic")
                    Text(ui("Advanced", "Avanzada")).tag("advanced")
                }
                Text(ui("Basic is the default. This preference is applied to new worksheets or when you run the whole worksheet again. An explicit simplification(...) command in a worksheet can override it for subsequent cells.", "Basic es el valor inicial. Se aplica a nuevos cuadernos o al ejecutar toda la hoja. Un comando simplification(...) explícito puede cambiarlo para las celdas siguientes."))
                    .font(.caption).foregroundStyle(.secondary)
                Stepper(value: $maxExecutionSeconds, in: 30...1800, step: 30) {
                    Text("\(ui("Maximum execution time", "Tiempo máximo de ejecución")): \(maxExecutionSeconds) s")
                }
                Text(ui("A timeout stops the isolated engine process; a worksheet restart may be needed before continuing.", "Al vencer el tiempo se detiene el proceso aislado; quizá sea necesario reconstruir el estado matemático."))
                    .font(.caption).foregroundStyle(.secondary)
                Toggle(ui("Show calculation time", "Mostrar tiempo de cálculo"), isOn: $showExecutionTime)
                Toggle(ui("Warn before running more than 20 calculation cells", "Advertir antes de ejecutar más de 20 celdas"), isOn: $warnLongRunAll)
                Text("Each worksheet has its own symbolic state. The simplification preference supplies its default level. Use simplification(...) within a worksheet to override it, and algebralimits(characters,terms) to set limits. Stop Calculation terminates the engine process; the execution timeout also terminates it.")
                    .font(.caption).foregroundStyle(.secondary)
            }
            Section(ui("Results", "Resultados")) {
                Toggle(ui("Automatically collapse long results", "Contraer resultados largos automáticamente"), isOn: $collapseLongResults)
                HStack {
                    Text(ui("Maximum result length", "Longitud máxima del resultado"))
                    TextField("Characters", value: $maxResultCharacters, format: .number)
                        .frame(width: 100)
                    Text(ui("characters", "caracteres"))
                }.disabled(!collapseLongResults)
                Text("Default: 2,000 characters. Length is measured from the plain-text result; collapsing never deletes data. Click a result's disclosure arrow to expand it.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }.formStyle(.grouped)
    }

    private var notation: some View {
        Form {
            Section(ui("Output presentation", "Presentación")) {
                Toggle(ui("Typeset mathematical output", "Mostrar salida matemática tipografiada"), isOn: $mathOutput)
                Text("When disabled, results are displayed as plain symbolic text; Copy LaTeX is still available.")
                    .font(.caption).foregroundStyle(.secondary)
            }
            Section(ui("Conventions", "Convenciones")) {
                Text("The existing metric and curvature conventions remain fixed by the engine. The semicolon (;) denotes the Levi-Civita covariant derivative.")
                    .font(.callout)
                Text("Alternative Riemann sign conventions, derivative styles, and advanced tensor symmetries will appear here only after the engine supports and verifies them.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }.formStyle(.grouped)
    }

    private var files: some View {
        Form {
            Section(ui("Automatic recovery", "Recuperación automática")) {
                Toggle(ui("Save recovery snapshots", "Guardar copias de recuperación"), isOn: $recoveryEnabled)
                Picker(ui("Recovery interval", "Intervalo de recuperación"), selection: $autosaveInterval) {
                    Text("After changes (1 second)").tag(1.0)
                    Text("Every 30 seconds after changes").tag(30.0)
                    Text("Every 2 minutes after changes").tag(120.0)
                }.disabled(!recoveryEnabled)
                Toggle(ui("Restore most recent worksheets on launch", "Restaurar cuadernos al iniciar"), isOn: $restoreOnLaunch)
                Text("Recovery snapshots are independent of Save (⌘S). Existing snapshots are not deleted when this setting is turned off.")
                    .font(.caption).foregroundStyle(.secondary)
            }
            Section(ui("Worksheet files", "Archivos de cuaderno")) {
                Toggle(ui("Include symbolic engine state with saved results", "Guardar estado simbólico junto a los resultados"), isOn: $saveSymbolicState)
                Text("Symbolic state allows previous definitions to be restored without recalculating. The .tw format and PDF/LaTeX export remain available.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }.formStyle(.grouped)
    }
}


// A browsable reference to implemented commands. Keep this catalog in sync with engine tests.
private struct TensoriaCommand: Identifiable {
    let command: String
    let summary: String
    let category: String
    var id: String { command }
}

struct TensoriaHelpView: View {
    var onInsertExample: ((String) -> Void)? = nil
    @AppStorage("Tensoria.interfaceLanguage") private var interfaceLanguage = "system"
    @State private var search = ""
    private var es: Bool { TensoriaUILanguage.spanish(interfaceLanguage) }
    private var language: String { TensoriaUILanguage.code(interfaceLanguage) }
    private func manualText(_ english: String, _ spanish: String, french: String, hindi: String) -> String {
        switch language { case "es": return spanish; case "fr": return french; case "hi": return hindi; default: return english }
    }
    private let translations: [String: String] = [
        "covariantlaplacian(T{^a})": "Aplica g^{bc}∇_b∇_c a un tensor por componentes; admite rango 1 o 2 y escalares.",
        "geodesics()": "Construye las ecuaciones geodésicas con parámetro afín; v_x y acc_x representan derivadas.",
        "liederivative([1,0],g{_a _b})": "Derivada de Lie respecto de un campo vectorial dado por sus componentes contravariantes.",
        "killingequations([1,0])": "Devuelve los componentes de la derivada de Lie de la métrica.",
        "checkkilling([1,0])": "Comprueba por componentes si el campo proporcionado satisface las ecuaciones de Killing.",
        "paralleltransport([1,0],[t,x])": "Calcula la derivada covariante del segundo vector a lo largo del primero; no integra trayectorias.",
        "geodesicdeviation([1,0],[0,1])": "Calcula R^a_bcd U^b ξ^c U^d con la convención de curvatura del motor.",
        "savemetric(mygeometry)": "Guarda la métrica activa en la biblioteca; prohíbe nombres duplicados.",
        "listmetrics()": "Muestra los nombres de las métricas disponibles.",
        "riccisquared()": "Calcula la contracción R_ab R^ab.",
        "weylsquared()": "Calcula C_abcd C^abcd para dimensiones 3 y 4; no disponible en 2D.",
        "dalembertian(expr)": "Calcula el operador de onda covariante sobre un escalar.",
        "laplacian(expr)": "Calcula el operador de Laplace–Beltrami escalar.",
        "divergence(T{^a _b})": "Contrae la derivada covariante sobre el primer índice superior de un tensor.",
        "checkcontractedbianchi()": "Comprueba por componentes la identidad de Bianchi contraída.",

        "loadmetric(flrwflat)": "Carga una métrica conocida con coordenadas y funciones declaradas.",
        "metric([t,r],[gtt,grr])": "Define una métrica diagonal para las coordenadas seleccionadas.",
        "restart()": "Reinicia el estado simbólico de este cuaderno.",
        "difalias(t,a)": "Declara la función arbitraria a(t) antes de utilizarla.",
        "diff(expr,t)": "Deriva una expresión respecto a la coordenada t.",
        "simplify(expr)": "Simplifica una expresión utilizando el nivel activo.",
        "simplification(basic)": "Define la simplificación: none, basic o advanced. El valor inicial está en Preferencias.",
        "expand(expr)": "Desarrolla productos y potencias con límites de complejidad.",
        "factor(expr)": "Intenta factorizar y extraer factores comunes.",
        "collect(expr,x)": "Agrupa términos polinómicos por una variable; acepta también [x,y].",
        "normal(expr)": "Normaliza expresiones racionales sin garantizar una forma canónica universal.",
        "cancel(expr)": "Cancela factores racionales compatibles, conservando restricciones del dominio.",
        "numer(expr)": "Extrae el numerador de una expresión racional.",
        "denom(expr)": "Extrae el denominador de una expresión racional.",
        "coeff(expr,x,2)": "Extrae el coeficiente de x al cuadrado.",
        "subs(x=2,expr)": "Sustituye expresiones de forma secuencial.",
        "subs_simultaneous([x=y,y=x],expr)": "Sustituye expresiones simultáneamente, sin cambios encadenados.",
        "subs_equiv(x+y=H,expr)": "Reemplaza subexpresiones equivalentes comprobables, con límites de complejidad.",
        "checkbianchi()": "Comprueba la primera identidad de Bianchi por componentes.",
        "checkbianchi2()": "Comprueba la identidad diferencial de Bianchi por componentes.",
        "checkgeometry()": "Verifica compatibilidad métrica y simetría de Ricci en la métrica activa.",
        "checkmetriccompatibility()": "Comprueba por componentes que la derivada covariante de la métrica es cero.",
        "checkriccisymmetry()": "Comprueba por componentes que Ricci es simétrico.",
        "tensorproduct(expr1,expr2)": "Multiplica expresiones con ámbitos independientes de índices mudos.",
        "expand(expr,x)": "Expansión selectiva respecto al objetivo, con límites de complejidad.",
        "factor(expr,x)": "Agrupación orientada a un objetivo; no garantiza factorización completa.",
        "combine(expr,productrule)": "Reconoce la regla del producto en dos términos con funciones de una coordenada.",
        "assume(x,positive)": "Registra una hipótesis de signo real para un símbolo libre; también negative, nonzero y real.",
        "assumptions()": "Enumera las hipótesis registradas en este cuaderno.",
        "clearassumptions()": "Borra las hipótesis de signo del cuaderno.",
        "part(x+2,[1])": "Extrae una subexpresión según posiciones del árbol algebraico normalizado.",
        "replacepart(x+2,[1],y)": "Reemplaza una parte seleccionada; no garantiza equivalencia matemática."
    ]
    private let frenchDescriptions: [String: String] = [
        "covariantlaplacian(T{^a})": "Applique le Laplacien covariant aux tenseurs de rang 1 ou 2.",
        "geodesics()": "Construit les équations géodésiques avec un paramètre affine.",
        "liederivative([1,0],g{_a _b})": "Calcule la dérivée de Lie selon les composantes contravariantes du champ.",
        "killingequations([1,0])": "Retourne les composantes de la dérivée de Lie de la métrique.",
        "checkkilling([1,0])": "Vérifie les équations de Killing pour le champ fourni.",
        "paralleltransport([1,0],[t,x])": "Calcule la dérivée covariante du deuxième vecteur le long du premier.",
        "geodesicdeviation([1,0],[0,1])": "Calcule R^a_bcd U^b ξ^c U^d avec la convention du moteur.",
        "savemetric(mygeometry)": "Enregistre la métrique active sans écraser un nom existant.",
        "listmetrics()": "Affiche les métriques disponibles.",
        "riccisquared()": "Calcule la contraction R_ab R^ab.",
        "weylsquared()": "Calcule C_abcd C^abcd en 3D ou 4D.",
        "dalembertian(expr)": "Calcule l’opérateur d’onde covariant sur un scalaire.",
        "laplacian(expr)": "Calcule l’opérateur de Laplace–Beltrami sur un scalaire.",
        "divergence(T{^a _b})": "Calcule la divergence par contraction du premier indice supérieur.",
        "checkcontractedbianchi()": "Vérifie l’identité de Bianchi contractée.",

        "loadmetric(flrwflat)": "Charge une métrique nommée avec ses coordonnées et fonctions.",
        "metric([t,r],[gtt,grr])": "Définit une métrique diagonale dans les coordonnées choisies.",
        "restart()": "Réinitialise les définitions symboliques du cahier.",
        "difalias(t,a)": "Déclare la fonction arbitraire a(t).",
        "diff(expr,t)": "Dérive une expression par rapport à t.",
        "simplify(expr)": "Simplifie selon le niveau choisi.",
        "simplification(basic)": "Définit le niveau de simplification : none, basic ou advanced.",
        "expand(expr)": "Développe produits et puissances sous limites de complexité.",
        "expand(expr,x)": "Développement sélectif avec limites de taille.",
        "factor(expr)": "Recherche des facteurs communs et factorise si possible.",
        "factor(expr,x)": "Regroupement selon une cible ; non exhaustif.",
        "collect(expr,x)": "Regroupe les puissances de x, ou de plusieurs variables.",
        "normal(expr)": "Normalise une expression rationnelle.",
        "cancel(expr)": "Simplifie des facteurs rationnels avec conditions de domaine.",
        "numer(expr)": "Extrait le numérateur.",
        "denom(expr)": "Extrait le dénominateur.",
        "coeff(expr,x,2)": "Extrait le coefficient de x au carré.",
        "subs(x=2,expr)": "Applique les substitutions de manière séquentielle.",
        "subs_simultaneous([x=y,y=x],expr)": "Effectue des substitutions simultanées.",
        "combine(expr,productrule)": "Reconnaît un cas simple de la règle du produit.",
        "isolate(equation,x)": "Isole une inconnue ou une dérivée dans une équation affine.",
        "solve(equation,x)": "Résout une équation prise en charge.",
        "solve([x+y=3,2*x-y=0],[x,y])": "Résout un système linéaire de deux équations à solution unique.",
        "output(1)": "Rappelle un résultat par numéro de cellule (position variable).",
        "outputid(c_CELL_ID)": "Rappelle une cellule grâce à son identifiant permanent.",
        "checkbianchi()": "Vérifie la première identité de Bianchi par composantes.",
        "checkbianchi2()": "Vérifie la deuxième identité de Bianchi par composantes.",
        "checkgeometry()": "Vérifie la compatibilité métrique et la symétrie de Ricci.",
        "checkmetriccompatibility()": "Vérifie par composantes que la dérivée covariante de la métrique s’annule.",
        "checkriccisymmetry()": "Vérifie la symétrie du tenseur de Ricci par composantes.",
        "Ricci{_a _b}": "Calcule les composantes du tenseur de Ricci.",
        "Einstein{_a _b}": "Calcule les composantes du tenseur d’Einstein.",
        "kretschmann()": "Calcule le scalaire de Kretschmann de la métrique active.",
        "latex(expr)": "Produit une représentation LaTeX.",
        "algebralimits(10000,128)": "Configure les limites de taille et de nombre de termes.",
        "assume(x,positive)": "Enregistre une hypothèse de signe réel sur un symbole libre.",
        "assumptions()": "Affiche les hypothèses de ce cahier.",
        "clearassumptions()": "Efface les hypothèses symboliques.",
        "part(x+2,[1])": "Extrait une partie de l'expression sous sa forme normalisée.",
        "replacepart(x+2,[1],y)": "Remplace une sous-expression sans garantir d'équivalence.",
    ]
    private let hindiDescriptions: [String: String] = [
        "covariantlaplacian(T{^a})": "रैंक 1 या 2 के टेंसर पर सहपरिवर्ती लाप्लासियन लागू करता है।",
        "geodesics()": "एफ़ाइन पैरामीटर के लिए जियोडेसिक समीकरण बनाता है।",
        "liederivative([1,0],g{_a _b})": "दिए गए वेक्टर क्षेत्र के सापेक्ष लाई अवकलज निकालता है।",
        "killingequations([1,0])": "मीट्रिक के लाई अवकलज के घटक देता है।",
        "checkkilling([1,0])": "जाँचता है कि दिया गया क्षेत्र किलिंग समीकरणों को पूरा करता है या नहीं।",
        "paralleltransport([1,0],[t,x])": "पहले वेक्टर के साथ दूसरे वेक्टर का सहपरिवर्ती अवकलज निकालता है।",
        "geodesicdeviation([1,0],[0,1])": "इंजन की वक्रता परिपाटी में R^a_bcd U^b ξ^c U^d निकालता है।",
        "savemetric(mygeometry)": "सक्रिय मेट्रिक सहेजता है; पहले से मौजूद नाम को नहीं बदलता।",
        "listmetrics()": "उपलब्ध मेट्रिक नाम दिखाता है।",
        "riccisquared()": "R_ab R^ab संकुचन निकालता है।",
        "weylsquared()": "3D या 4D में C_abcd C^abcd निकालता है।",
        "dalembertian(expr)": "अदिश पर सहपरिवर्ती तरंग ऑपरेटर लागू करता है।",
        "laplacian(expr)": "अदिश पर लाप्लास–बेल्ट्रामी ऑपरेटर लागू करता है।",
        "divergence(T{^a _b})": "पहले ऊपरी सूचकांक पर सहपरिवर्ती अपसरण निकालता है।",
        "checkcontractedbianchi()": "संकुचित बियांकी सर्वसमिका जाँचता है।",

        "loadmetric(flrwflat)": "निर्देशांकों और फलनों के साथ एक ज्ञात मेट्रिक लोड करता है।",
        "metric([t,r],[gtt,grr])": "चुने हुए निर्देशांकों में विकर्ण मेट्रिक परिभाषित करता है।",
        "restart()": "वर्कशीट की प्रतीकात्मक स्थिति रीसेट करता है।",
        "difalias(t,a)": "स्वतंत्र फलन a(t) घोषित करता है।",
        "diff(expr,t)": "t के सापेक्ष अवकलन करता है।",
        "simplify(expr)": "वर्तमान स्तर के अनुसार सरलीकरण करता है।",
        "simplification(basic)": "सरलीकरण स्तर चुनता है: none, basic, advanced।",
        "expand(expr)": "सीमाओं के भीतर गुणनफल और घातें फैलाता है।",
        "expand(expr,x)": "चुने गए लक्ष्य के सापेक्ष सीमित विस्तार।",
        "factor(expr)": "सामान्य गुणनखंड निकालने की कोशिश करता है।",
        "factor(expr,x)": "लक्ष्य के अनुसार समूह बनाता है; पूर्ण गुणनखंडन नहीं।",
        "collect(expr,x)": "x अथवा कई चरों की घातों के अनुसार पद समूहित करता है।",
        "normal(expr)": "परिमेय व्यंजक का सामान्य रूप बनाता है।",
        "cancel(expr)": "डोमेन शर्तें रखते हुए सामान्य गुणनखंड हटाता है।",
        "numer(expr)": "अंश निकालता है।",
        "denom(expr)": "हर निकालता है।",
        "coeff(expr,x,2)": "x के वर्ग का गुणांक निकालता है।",
        "subs(x=2,expr)": "प्रतिस्थापन क्रम से लागू करता है।",
        "subs_simultaneous([x=y,y=x],expr)": "प्रतिस्थापन एक साथ लागू करता है।",
        "combine(expr,productrule)": "गुणनफल अवकलन नियम का सरल रूप पहचानता है।",
        "isolate(equation,x)": "रैखिक समीकरण में चर या अवकलज अलग करता है।",
        "solve(equation,x)": "समर्थित समीकरण हल करता है।",
        "solve([x+y=3,2*x-y=0],[x,y])": "अद्वितीय हल वाली दो रैखिक समीकरणों की प्रणाली हल करता है।",
        "output(1)": "सेल क्रमांक से परिणाम लेता है; क्रम बदल सकता है।",
        "outputid(c_CELL_ID)": "स्थायी सेल पहचान से परिणाम लेता है।",
        "checkbianchi()": "घटकों से पहली बियांकी सर्वसमिका जाँचता है।",
        "checkbianchi2()": "घटकों से दूसरी बियांकी सर्वसमिका जाँचता है।",
        "checkgeometry()": "सक्रिय मीट्रिक की संगतता और रिक्की टेन्सर की सममिति जाँचता है।",
        "checkmetriccompatibility()": "मीट्रिक का सहपरिवर्ती अवकलज शून्य है या नहीं, घटकों से जाँचता है।",
        "checkriccisymmetry()": "रिक्की टेन्सर की सममिति घटकों से जाँचता है।",
        "Ricci{_a _b}": "रिक्की टेंसर के घटक निकालता है।",
        "Einstein{_a _b}": "आइंस्टीन टेंसर के घटक निकालता है।",
        "kretschmann()": "सक्रिय मेट्रिक का क्रेशमान स्केलर निकालता है।",
        "latex(expr)": "LaTeX संकेतन बनाता है।",
        "algebralimits(10000,128)": "व्यंजक और पदों की सीमा निर्धारित करता है।",
        "assume(x,positive)": "मुक्त प्रतीक के लिए वास्तविक चिह्न की धारणा दर्ज करता है।",
        "assumptions()": "वर्कशीट की धारणाओं की सूची दिखाता है।",
        "clearassumptions()": "धारणाएँ हटाता है।",
        "part(x+2,[1])": "सामान्यीकृत व्यंजक का एक भाग चुनता है।",
        "replacepart(x+2,[1],y)": "चुना हुआ भाग बदलता है; समतुल्यता की गारंटी नहीं।",
    ]
    private func commandDescription(_ entry: TensoriaCommand) -> String {
        switch language {
        case "es": return translations[entry.command] ?? entry.summary
        case "fr": return frenchDescriptions[entry.command] ?? entry.summary
        case "hi": return hindiDescriptions[entry.command] ?? entry.summary
        default: return entry.summary
        }
    }
    private let commands: [TensoriaCommand] = [
        .init(command:"covariantlaplacian(T{^a})",summary:"Compute the rough covariant Laplacian g^{bc}∇_b∇_c on rank 1–2 tensors (or a scalar).",category:"Geometry"),
        .init(command:"geodesics()",summary:"Generate affine-parameter geodesic equations; v_x and acc_x denote first and second derivatives.",category:"Geometry"),
        .init(command:"liederivative([1,0],g{_a _b})",summary:"Compute a Lie derivative along a coordinate vector field; scalar or rank 1–3 tensor.",category:"Geometry"),
        .init(command:"killingequations([1,0])",summary:"Produce the component matrix of the Killing equations Lie_X(g).",category:"Geometry"),
        .init(command:"checkkilling([1,0])",summary:"Verify the supplied vector field is Killing; does not solve for all Killing vectors.",category:"Geometry"),
        .init(command:"paralleltransport([1,0],[t,x])",summary:"Compute ∇_U V, not an integrated parallel transport solution.",category:"Geometry"),
        .init(command:"geodesicdeviation([1,0],[0,1])",summary:"Compute R^a_bcd U^b ξ^c U^d, not an integrated deviation equation.",category:"Geometry"),
        .init(command:"loadmetric(flrwflat)",summary:"Load a named metric with coordinates and declared functions.",category:"Geometry"),
        .init(command:"metric([t,r],[gtt,grr])",summary:"Define a diagonal metric for chosen coordinates.",category:"Geometry"),
        .init(command:"restart()",summary:"Reset the worksheet's symbolic engine state.",category:"Session"),
        .init(command:"dim := 4",summary:"Set the coordinate dimension before declaring components or a metric.",category:"Geometry"),
        .init(command:"coord := (t,r,theta,phi)",summary:"Declare coordinate names for the current geometry.",category:"Geometry"),
        .init(command:"g{_a _b}",summary:"Read the protected metric tensor with lowered indices.",category:"Geometry"),
        .init(command:"christoffel(1,2,2)",summary:"Compute a Christoffel component; numeric slots start at 1.",category:"Geometry"),
        .init(command:"scalar()",summary:"Compute the Ricci scalar of the active metric.",category:"Geometry"),
        .init(command:"ricci(1,2)",summary:"Calculate a component of the Ricci tensor.",category:"Geometry"),
        .init(command:"einstein(1,2)",summary:"Calculate a component of the Einstein tensor.",category:"Geometry"),
        .init(command:"components(T{^a _b})",summary:"Expand components of a tensor, subject to size safeguards.",category:"Tensors"),
        .init(command:"D(f,[1],[t])",summary:"Describe a partial derivative of a declared function.",category:"Calculus"),
        .init(command:"lhs(equation)",summary:"Extract the left-hand side of an equation.",category:"Algebra"),
        .init(command:"rhs(equation)",summary:"Extract the right-hand side of an equation.",category:"Algebra"),
        .init(command:"latex(expr)",summary:"Produce LaTeX notation for an expression.",category:"Output"),
        .init(command:"sin(x), cos(x), exp(x)",summary:"Mathematical functions: trig, inverse trig, hyperbolic, exp, log, sqrt, abs and gamma.",category:"Algebra"),

        .init(command:"difalias(t,a)",summary:"Declare the arbitrary function a(t) before using it.",category:"Symbols"),
        .init(command:"diff(expr,t)",summary:"Differentiate with respect to a coordinate.",category:"Calculus"),
        .init(command:"simplify(expr)",summary:"Simplify an expression using the current level.",category:"Algebra"),
        .init(command:"simplification(basic)",summary:"Set the active worksheet simplification level: none, basic or advanced. Default in Preferences.",category:"Algebra"),
        .init(command:"expand(expr)",summary:"Expand products and powers, subject to complexity limits.",category:"Algebra"),
        .init(command:"expand(expr,x)",summary:"Selectively distribute sums containing the target, with expression size guards.",category:"Algebra"),
        .init(command:"factor(expr,x)",summary:"Targeted grouping; not a guarantee of complete polynomial factorization.",category:"Algebra"),
        .init(command:"combine(expr,productrule)",summary:"Recognize a simple two-term Leibniz rule for one-coordinate arbitrary functions.",category:"Calculus"),
        .init(command:"factor(expr)",summary:"Attempt factorization and extraction of common factors.",category:"Algebra"),
        .init(command:"collect(expr,x)",summary:"Collect polynomial terms by a target; also accepts [x,y].",category:"Algebra"),
        .init(command:"normal(expr)",summary:"Normalize a rational expression; not a universal canonical form.",category:"Algebra"),
        .init(command:"cancel(expr)",summary:"Attempt to cancel common rational factors while tracking domain restrictions.",category:"Algebra"),
        .init(command:"numer(expr)",summary:"Extract the numerator of an algebraic rational expression.",category:"Algebra"),
        .init(command:"denom(expr)",summary:"Extract the denominator of an algebraic rational expression.",category:"Algebra"),
        .init(command:"coeff(expr,x,2)",summary:"Extract the coefficient of x squared in a polynomial.",category:"Algebra"),
        .init(command:"subs(x=2,expr)",summary:"Substitute expressions, applying rules sequentially.",category:"Algebra"),
        .init(command:"subs_simultaneous([x=y,y=x],expr)",summary:"Perform simultaneous substitutions without cascading replacements.",category:"Algebra"),
        .init(command:"subs_equiv(x+y=H,expr)",summary:"Replace algebraically equivalent whole expressions or bounded subexpressions; limited to supported scalar algebra.",category:"Algebra"),
        .init(command:"algebralimits(10000,128)",summary:"Set expression-character and algebraic-term limits.",category:"Performance"),
        .init(command:"isolate(equation,x)",summary:"Try to isolate a symbol in an equation.",category:"Algebra"),
        .init(command:"solve(equation,x)",summary:"Try to solve an equation for x.",category:"Algebra"),
        .init(command:"output(1)",summary:"Recall the last result from the indicated worksheet cell (position-based).",category:"Session"),
        .init(command:"outputid(c_CELL_ID)",summary:"Recall a result through a persistent UUID-based cell reference. Copy it from the output menu.",category:"Session"),
        .init(command:"assume(x,positive)",summary:"Record a conservative real sign assumption about an unassigned symbol; also negative, nonzero, real.",category:"Algebra"),
        .init(command:"assumptions()",summary:"List symbolic assumptions recorded in this worksheet.",category:"Algebra"),
        .init(command:"clearassumptions()",summary:"Clear all symbolic sign assumptions in the current worksheet.",category:"Algebra"),
        .init(command:"part(x+2,[1])",summary:"Extract one branch of a scalar expression using its canonical AST positions.",category:"Algebra"),
        .init(command:"replacepart(x+2,[1],y)",summary:"Replace an explicitly selected scalar subexpression; this is not an equivalence assertion.",category:"Algebra"),
        .init(command:"solve([x+y=3,2*x-y=0],[x,y])",summary:"Solve a nonsingular 2×2 linear system and record determinant conditions.",category:"Algebra"),
        .init(command:"kretschmann()",summary:"Compute Riemann squared for the active metric.",category:"Geometry"),
        .init(command:"Ricci{_a _b}",summary:"Calculate Ricci tensor components.",category:"Geometry"),
        .init(command:"Einstein{_a _b}",summary:"Calculate Einstein tensor components.",category:"Geometry"),
        .init(command:"g{^a ^b}",summary:"Access the inverse of the reserved metric tensor.",category:"Geometry"),
        .init(command:"checksymmetry(T,1,2)",summary:"Verify component symmetry without registering an abstract rule.",category:"Tensors"),
        .init(command:"checkantisymmetry(F,1,2)",summary:"Verify component antisymmetry.",category:"Tensors"),
        .init(command:"checkbianchi()",summary:"Check the algebraic Bianchi identity by components.",category:"Tensors"),
        .init(command:"checkbianchi2()",summary:"Check the differential Bianchi identity by components.",category:"Tensors"),
        .init(command:"savemetric(mygeometry)",summary:"Register the active metric in the local metric library; duplicate names are rejected, case-insensitively.",category:"Metrics"),
        .init(command:"listmetrics()",summary:"List built-in and custom metric names available to loadmetric().",category:"Metrics"),
        .init(command:"riccisquared()",summary:"Compute R_ab R^ab for the active metric.",category:"Geometry"),
        .init(command:"weylsquared()",summary:"Compute C_abcd C^abcd in 3D/4D; 2D is unsupported.",category:"Geometry"),
        .init(command:"dalembertian(expr)",summary:"Compute g^ab nabla_a nabla_b of a scalar (Lorentzian wave operator).",category:"Geometry"),
        .init(command:"laplacian(expr)",summary:"Compute the metric Laplace–Beltrami operator on a scalar; same contraction as dalembertian().",category:"Geometry"),
        .init(command:"divergence(T{^a _b})",summary:"Contract the covariant derivative with the first upper index of a rank 1–3 component tensor.",category:"Tensors"),
        .init(command:"checkcontractedbianchi()",summary:"Check nabla_a G^a_b = 0 componentwise; simplifier may fail to verify difficult metrics.",category:"Geometry"),
        .init(command:"checkgeometry()",summary:"Check metric compatibility and Ricci symmetry on the active metric; not an Einstein equation test.",category:"Geometry"),
        .init(command:"checkmetriccompatibility()",summary:"Check every independent metric-compatibility component of the Levi-Civita connection.",category:"Geometry"),
        .init(command:"checkriccisymmetry()",summary:"Check pairwise Ricci symmetry on the active metric.",category:"Geometry"),
        .init(command:"tensorproduct(expr1,expr2)",summary:"Combine expressions with independent dummy-index scopes.",category:"Tensors"),
    ]
    // Verified examples stay in mathematical command syntax, regardless of UI language.
    private func example(for command: String) -> String? {
        switch command {
        case "covariantlaplacian(T{^a})": return "metric([t,x],[-1,1]);\nV{^a}:=[t^2,x^2];\ncovariantlaplacian(V{^a});"
        case "geodesics()": return "metric([t,x],[-1,1]);\ngeodesics();"
        case "liederivative([1,0],g{_a _b})": return "metric([t,x],[-1,1]);\nliederivative([1,0],g{_a _b});"
        case "killingequations([1,0])": return "metric([t,x],[-1,1]);\nkillingequations([1,0]);"
        case "checkkilling([1,0])": return "metric([t,x],[-1,1]);\ncheckkilling([1,0]);"
        case "paralleltransport([1,0],[t,x])": return "metric([t,x],[-1,1]);\nparalleltransport([1,0],[t,x]);"
        case "geodesicdeviation([1,0],[0,1])": return "metric([t,x],[-1,1]);\ngeodesicdeviation([1,0],[0,1]);"
        case "expand(expr)": return "expand((x+1)*(x+2));"
        case "factor(expr)": return "factor(x^2-1);"
        case "collect(expr,x)": return "collect(a*x^2+b*x+c*x^2,x);"
        case "normal(expr)": return "normal((x^2-1)/(x-1));"
        case "cancel(expr)": return "cancel((x^2-1)/(x-1));"
        case "solve(equation,x)": return "solve(x^2-5*x+6=0,x);"
        case "solve([x+y=3,2*x-y=0],[x,y])": return "solve([x+y=3,2*x-y=0],[x,y]);"
        case "isolate(equation,x)": return "isolate(2*x+3=0,x);"
        case "subs(x=2,expr)": return "subs(x=2,x^2+1);"
        case "subs_equiv(x+y=H,expr)": return "subs_equiv(x+y=H,y+x);"
        case "diff(expr,t)": return "diff(t^3,t);"
        case "loadmetric(flrwflat)": return "loadmetric(flrwflat);"
        case "savemetric(mygeometry)": return "loadmetric(sphere2); savemetric(mygeometry);"
        case "listmetrics()": return "listmetrics();"
        case "riccisquared()": return "loadmetric(sphere2); riccisquared();"
        case "weylsquared()": return "loadmetric(minkowskicart); weylsquared();"
        case "dalembertian(expr)": return "loadmetric(minkowskicart); dalembertian(t^2-x^2);"
        case "laplacian(expr)": return "loadmetric(sphere2); laplacian(cos(theta));"
        case "divergence(T{^a _b})": return "loadmetric(minkowskicart); divergence(g{^a ^b});"
        case "checkcontractedbianchi()": return "loadmetric(sphere2); checkcontractedbianchi();"
        case "checkgeometry()": return "loadmetric(sphere2); checkgeometry();"
        case "checkmetriccompatibility()": return "loadmetric(sphere2); checkmetriccompatibility();"
        case "checkriccisymmetry()": return "loadmetric(sphere2); checkriccisymmetry();"
        case "kretschmann()": return "loadmetric(flrwflat);\nkretschmann();"
        case "simplification(basic)": return "simplification(basic);"
        case "assume(x,positive)": return "assume(x,positive);\nsimplify(abs(x));\nsimplify(sqrt(x^2));"
        case "assumptions()": return "assumptions();"
        case "clearassumptions()": return "clearassumptions();"
        case "part(x+2,[1])": return "part(x+2,[1]);"
        case "replacepart(x+2,[1],y)": return "replacepart(x+2,[1],y);"
        default: return nil
        }
    }
    private var categories: [String] { Array(Set(commands.map(\.category))).sorted() }
    private func categoryLabel(_ category: String) -> String {
        if language == "fr" {
            return ["Algebra":"Algèbre", "Calculus":"Calcul différentiel", "Geometry":"Géométrie",
                    "Tensors":"Tenseurs et indices", "Symbols":"Fonctions et symboles", "Performance":"Performances",
                    "Session":"Cahiers et fichiers", "Output":"Résultats"][category] ?? category
        }
        if language == "hi" {
            return ["Algebra":"बीजगणित", "Calculus":"अवकलन", "Geometry":"ज्यामिति",
                    "Tensors":"टेंसर और सूचकांक", "Symbols":"फलन और प्रतीक", "Performance":"प्रदर्शन",
                    "Session":"वर्कशीट और फ़ाइलें", "Output":"परिणाम"][category] ?? category
        }
        guard es else { return category }
        switch category {
        case "Algebra": return "Álgebra"
        case "Calculus": return "Cálculo diferencial"
        case "Geometry": return "Geometría"
        case "Tensors": return "Tensores e índices"
        case "Symbols": return "Funciones y símbolos"
        case "Performance": return "Rendimiento"
        case "Session": return "Cuadernos y archivos"
        case "Output": return "Resultados"
        default: return category
        }
    }
    var body: some View {
        ScrollViewReader { proxy in
            VStack(alignment: .leading, spacing: 10) {
                Text(manualText("COMMAND MANUAL", "MANUAL DE COMANDOS", french: "MANUEL DES COMMANDES", hindi: "कमांड मैनुअल"))
                    .font(.system(size: 12, weight: .semibold, design: .monospaced))
                    .foregroundStyle(TensoriaPalette.gold)
                Text(manualText("Jump to a section or search by command and description", "Elige una sección o busca por comando o descripción", french: "Choisissez une section ou recherchez une commande", hindi: "अनुभाग चुनें या कमांड खोजें"))
                    .font(.caption).foregroundStyle(TensoriaPalette.cream.opacity(0.72))
                TextField(manualText("Search commands or descriptions", "Buscar comandos o descripciones", french: "Rechercher des commandes", hindi: "कमांड खोजें"), text: $search)
                    .textFieldStyle(.roundedBorder)
                // Keep quick navigation visible while the manual content scrolls.
                ScrollView(.horizontal, showsIndicators: true) {
                    HStack(spacing: 7) {
                        ForEach(categories, id: \.self) { category in
                            Button(categoryLabel(category)) {
                                withAnimation(.easeInOut(duration: 0.2)) { proxy.scrollTo(category, anchor: .top) }
                            }
                            .buttonStyle(.bordered)
                            .disabled(!search.isEmpty && !commands.contains { $0.category == category && ($0.command.localizedCaseInsensitiveContains(search) || $0.summary.localizedCaseInsensitiveContains(search) || (translations[$0.command] ?? "").localizedCaseInsensitiveContains(search)) })
                        }
                    }
                }
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 12) {
                        ForEach(categories, id: \.self) { category in
                            let matching = commands.filter { $0.category == category && (search.isEmpty || $0.command.localizedCaseInsensitiveContains(search) || $0.summary.localizedCaseInsensitiveContains(search) || (translations[$0.command] ?? "").localizedCaseInsensitiveContains(search)) }
                            if !matching.isEmpty {
                                VStack(alignment: .leading, spacing: 6) {
                                    HStack {
                                        Text(categoryLabel(category)).font(.headline)
                                            .foregroundStyle(TensoriaPalette.gold)
                                        Spacer()
                                        Button(manualText("Top", "Inicio", french: "Haut", hindi: "शीर्ष")) {
                                            withAnimation { proxy.scrollTo("manualTop", anchor: .top) }
                                        }.font(.caption).buttonStyle(.borderless)
                                    }
                                    ForEach(matching) { entry in
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(entry.command).font(.system(size: 12, design: .monospaced))
                                                .foregroundStyle(TensoriaPalette.cream).textSelection(.enabled)
                                            Text(commandDescription(entry))
                                                .font(.system(size: 12))
                                                .foregroundStyle(TensoriaPalette.cream.opacity(0.85))
                                                .fixedSize(horizontal: false, vertical: true)
                                            if let sample = example(for: entry.command) {
                                                HStack(alignment: .top, spacing: 10) {
                                                    Text(sample)
                                                        .font(.system(size: 11, design: .monospaced))
                                                        .foregroundStyle(TensoriaPalette.cream.opacity(0.7))
                                                        .textSelection(.enabled)
                                                    Spacer(minLength: 4)
                                                    if onInsertExample != nil {
                                                        Button(manualText("Insert", "Insertar", french: "Insérer", hindi: "डालें")) {
                                                            onInsertExample?(sample)
                                                        }.buttonStyle(.bordered).controlSize(.small)
                                                    }
                                                }
                                            }
                                        }
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .padding(.vertical, 5)
                                        Divider().overlay(TensoriaPalette.sage.opacity(0.25))
                                    }
                                }.id(category)
                            }
                        }
                        Text(es ? "El módulo abstracto, Verify Identity, el dual de Hodge y Levi-Civita siguen pendientes." : "Abstract mode, Verify Identity, Hodge dual and Levi-Civita tensors remain pending.")
                            .font(.caption2).foregroundStyle(TensoriaPalette.cream.opacity(0.65))
                    }
                    .id("manualTop")
                }
            }
        }
    }
}
