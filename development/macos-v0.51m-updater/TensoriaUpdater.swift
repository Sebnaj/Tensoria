import SwiftUI
import AppKit
import CryptoKit

// Tensoria experimental channel: user-approved updates from public GitHub Releases.
// No silent installation, no authentication, no access to private GitHub Actions artifacts.
// An unsigned development build is NOT equivalent to a notarized Developer ID release.
private struct TensoriaUpdateRelease: Decodable, Identifiable {
    struct Asset: Decodable {
        let name: String
        let browser_download_url: URL
        let size: Int?
    }
    let tag_name: String
    let name: String?
    let body: String?
    let prerelease: Bool
    let draft: Bool
    let html_url: URL
    let assets: [Asset]
    var id: String { tag_name }
    var display: String { tag_name.replacingOccurrences(of: "v", with: "", range: tag_name.startIndex..<tag_name.index(after: tag_name.startIndex)) }
    var dmg: Asset? { assets.first { $0.name.hasSuffix(".dmg") && $0.name.contains("experimental") } }
    var checksum: Asset? { assets.first { $0.name == dmg?.name.appending(".sha256") } }
}
private extension String { func appending(_ suffix: String) -> String { self + suffix } }

@MainActor
final class TensoriaUpdateManager: ObservableObject {
    @Published var available: TensoriaUpdateRelease?
    @Published var checking = false
    @Published var installing = false
    @Published var status = "Check for the next experimental build."
    @Published var updateExists = false

    static let shared = TensoriaUpdateManager()
    let currentVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "unknown"
    private let endpoint = URL(string: "https://api.github.com/repos/Sebnaj/Tensoria/releases?per_page=30")!

    private func digits(_ value: String) -> [Int]? {
        let raw = value.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        let normalized = raw.hasPrefix("v") ? String(raw.dropFirst()) : raw
        let parts = normalized.split(separator: ".")
        guard parts.count >= 2, let a = Int(parts[0]), let b = Int(parts[1]) else { return nil }
        if parts.count == 2 { return [a,b,0] }
        let tail = String(parts[2])
        if let c = Int(tail) { return [a,b,c] }
        if tail.count == 1, let letter = tail.utf8.first, letter >= 97, letter <= 122 {
            return [a,b,Int(letter-96)]
        }
        return nil
    }
    private func newer(_ offered: String) -> Bool {
        guard let a = digits(offered), let b = digits(currentVersion) else { return false }
        for i in 0..<3 { if a[i] != b[i] { return a[i] > b[i] } }
        return false
    }

    func check(silent: Bool = false) async {
        if checking || installing { return }
        checking = true
        defer { checking = false }
        do {
            var req = URLRequest(url: endpoint)
            req.timeoutInterval = 15
            req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
            let (data,response) = try await URLSession.shared.data(for: req)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else {
                throw NSError(domain:"TensoriaUpdater",code:1,userInfo:[NSLocalizedDescriptionKey:"GitHub Releases could not be reached."])
            }
            let releases = try JSONDecoder().decode([TensoriaUpdateRelease].self, from: data)
            let candidates = releases.filter { !$0.draft && $0.prerelease && $0.dmg != nil && $0.checksum != nil && newer($0.tag_name) }
            available = candidates.sorted { (digits($0.tag_name) ?? []) .lexicographicallyPrecedes(digits($1.tag_name) ?? []) }.last
            updateExists = available != nil
            status = available.map { "Experimental update \($0.tag_name) is available. Installation requires your confirmation." } ??
                "No newer experimental release is available on GitHub Releases."
            UserDefaults.standard.set(Date(),forKey:"Tensoria.lastUpdateCheck")
        } catch {
            if !silent { status = "Update check failed: \(error.localizedDescription)" }
        }
    }
    func checkAutomaticallyIfNeeded() {
        guard UserDefaults.standard.object(forKey:"Tensoria.checkUpdatesAutomatically") as? Bool ?? true else { return }
        let last = UserDefaults.standard.object(forKey:"Tensoria.lastUpdateCheck") as? Date ?? .distantPast
        if Date().timeIntervalSince(last) > 24*3600 {
            Task { await check(silent: true) }
        }
    }
    private func execute(_ tool: String, _ args: [String]) throws {
        let p = Process()
        p.executableURL = URL(fileURLWithPath:tool)
        p.arguments = args
        try p.run()
        p.waitUntilExit()
        guard p.terminationStatus == 0 else {
            throw NSError(domain:"TensoriaUpdater",code:3,userInfo:[NSLocalizedDescriptionKey:"Verification or installation command failed: \(tool)"])
        }
    }
    private func installPackage(_ dmg: URL, expectedVersion: String) throws -> URL {
        let home = FileManager.default.homeDirectoryForCurrentUser
        let destination = home.appendingPathComponent("Applications/Tensoria Experimental.app")
        let work = FileManager.default.temporaryDirectory.appendingPathComponent("tensoria-update-\(UUID().uuidString)")
        let mount = work.appendingPathComponent("mount")
        try FileManager.default.createDirectory(at:mount,withIntermediateDirectories:true)
        defer { try? FileManager.default.removeItem(at:work) }
        try execute("/usr/bin/hdiutil",["attach",dmg.path,"-readonly","-nobrowse","-mountpoint",mount.path])
        defer { try? execute("/usr/bin/hdiutil",["detach",mount.path,"-quiet"]) }
        guard let app = try FileManager.default.contentsOfDirectory(at:mount,includingPropertiesForKeys:nil).first(where:{$0.pathExtension == "app"}),
              let bundle = Bundle(url:app),
              let identifier = bundle.bundleIdentifier,
              identifier.hasPrefix("org.tensoria.mac.experimental"),
              let installedVersion = bundle.infoDictionary?["CFBundleShortVersionString"] as? String,
              installedVersion == expectedVersion else {
            throw NSError(domain:"TensoriaUpdater",code:4,userInfo:[NSLocalizedDescriptionKey:"Downloaded app identity/version does not match the selected experimental release."])
        }
        try execute("/usr/bin/codesign",["--verify","--deep","--strict",app.path])
        let parent = destination.deletingLastPathComponent()
        try FileManager.default.createDirectory(at:parent,withIntermediateDirectories:true)
        let staged = parent.appendingPathComponent(".Tensoria-Experimental-\(UUID().uuidString).app")
        try execute("/usr/bin/ditto",[app.path,staged.path])
        defer { try? FileManager.default.removeItem(at:staged) }
        // Only replace a recognized Tensoria experimental app, never unrelated software.
        if FileManager.default.fileExists(atPath:destination.path) {
            guard Bundle(url:destination)?.bundleIdentifier?.hasPrefix("org.tensoria.mac.experimental") == true else {
                throw NSError(domain:"TensoriaUpdater",code:5,userInfo:[NSLocalizedDescriptionKey:"An unrelated application occupies ~/Applications/Tensoria Experimental.app."])
            }
            let backup = parent.appendingPathComponent(".Tensoria-Experimental-backup-\(UUID().uuidString).app")
            try FileManager.default.moveItem(at:destination,to:backup)
            do { try FileManager.default.moveItem(at:staged,to:destination) }
            catch {
                try? FileManager.default.moveItem(at:backup,to:destination)
                throw error
            }
            try? FileManager.default.removeItem(at:backup)
        } else {
            try FileManager.default.moveItem(at:staged,to:destination)
        }
        return destination
    }
    func installAfterConfirmation() async {
        guard let release = available, let asset = release.dmg, let shaAsset = release.checksum, !installing else { return }
        let alert = NSAlert()
        alert.messageText = "Install Tensoria \(release.tag_name)?"
        alert.informativeText = "Current: \(currentVersion)\nNext: \(release.tag_name) (experimental)\n\nSave your open worksheets before continuing. Tensoria will quit and relaunch after the update. This unsigned experimental build is distributed through public GitHub Releases."
        alert.addButton(withTitle:"Install Update")
        alert.addButton(withTitle:"Later")
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        installing = true
        defer { installing = false }
        do {
            status = "Downloading and verifying \(release.tag_name)…"
            let (sumData,sumResponse) = try await URLSession.shared.data(from:shaAsset.browser_download_url)
            guard (sumResponse as? HTTPURLResponse)?.statusCode == 200,
                  let sumText = String(data:sumData,encoding:.utf8),
                  let hash = sumText.split(whereSeparator: \.isWhitespace).first,
                  hash.count == 64,
                  hash.allSatisfy({$0.isHexDigit}) else {
                throw NSError(domain:"TensoriaUpdater",code:6,userInfo:[NSLocalizedDescriptionKey:"Missing or invalid SHA-256 release checksum."])
            }
            let (tmp,response) = try await URLSession.shared.download(from:asset.browser_download_url)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else {
                throw NSError(domain:"TensoriaUpdater",code:7,userInfo:[NSLocalizedDescriptionKey:"DMG download failed."])
            }
            let bytes = try Data(contentsOf:tmp,options:[.mappedIfSafe])
            guard bytes.count < 250_000_000, bytes.count > 1_000_000 else {
                throw NSError(domain:"TensoriaUpdater",code:8,userInfo:[NSLocalizedDescriptionKey:"Unexpected update package size."])
            }
            let actual = SHA256.hash(data:bytes).map { String(format:"%02x",$0) }.joined()
            guard actual.caseInsensitiveCompare(String(hash)) == .orderedSame else {
                throw NSError(domain:"TensoriaUpdater",code:9,userInfo:[NSLocalizedDescriptionKey:"SHA-256 mismatch; the update was not installed."])
            }
            let pkg = FileManager.default.temporaryDirectory.appendingPathComponent("Tensoria-update-\(UUID().uuidString).dmg")
            try FileManager.default.copyItem(at:tmp,to:pkg)
            defer {try? FileManager.default.removeItem(at:pkg)}
            status = "Installing verified experimental update…"
            // v0.51m = marketing 0.51.13. Later builds must keep tag and bundle version aligned.
            let expected = digits(release.tag_name).map { $0.map(String.init).joined(separator:".") } ?? ""
            let installed = try installPackage(pkg,expectedVersion:expected)
            status = "Installed \(release.tag_name). Relaunching…"
            let opener = Process()
            opener.executableURL = URL(fileURLWithPath:"/bin/sh")
            opener.arguments = ["-c","sleep 3; /usr/bin/open \"$1\"","tensoria-updater",installed.path]
            try opener.run()
            NSApp.terminate(nil)
        } catch {
            status = "Update not installed: \(error.localizedDescription)"
        }
    }
}

struct TensoriaUpdatesView: View {
    @StateObject private var updates = TensoriaUpdateManager.shared
    @AppStorage("Tensoria.checkUpdatesAutomatically") private var checkAutomatically = true
    var body: some View {
        Form {
            Section("Experimental channel") {
                Text("Current: \(updates.currentVersion)")
                Toggle("Check for updates automatically (no automatic installs)",isOn:$checkAutomatically)
                Button(updates.checking ? "Checking…" : "Check for Updates") {
                    Task { await updates.check() }
                }.disabled(updates.checking || updates.installing)
                Text(updates.status).font(.caption).foregroundStyle(.secondary)
            }
            if let next = updates.available {
                Section("Available: \(next.tag_name)") {
                    Text("Current: \(updates.currentVersion)  →  Next: \(next.tag_name)")
                    ScrollView {
                        Text(next.body?.isEmpty == false ? (next.body ?? "") : "No release notes provided.")
                            .frame(maxWidth:.infinity,alignment:.leading).textSelection(.enabled)
                    }.frame(maxHeight:200)
                    Link("View release on GitHub",destination:next.html_url)
                    Button(updates.installing ? "Installing…" : "Install Update…") {
                        Task { await updates.installAfterConfirmation() }
                    }.disabled(updates.installing || updates.checking)
                    Text("Installation requires explicit confirmation. Tensoria saves nothing automatically when you choose Install; save open worksheets first.")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
            Section("Update trust") {
                Text("Packages must match the published SHA-256 checksum, the expected version, and a Tensoria experimental bundle identity. This experimental channel currently uses unsigned/ad-hoc-signed apps; Developer ID notarization is a separate requirement for authenticated publisher verification.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .formStyle(.grouped)
        .onAppear { updates.checkAutomaticallyIfNeeded() }
    }
}
