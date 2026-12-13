// Dragging a tab: onto another area's centre (it joins that area's tabs) or onto an edge (a new area beside it).
// The payload is a small text, so it also works for a drag started in another window of the same app.
import SwiftUI
import UniformTypeIdentifiers

enum DropZone: Equatable {
    case center, left, right, top, bottom

    /// The zone of a point inside an area of the given size: the outer quarter of each side is an edge.
    static func at(_ p: CGPoint, in size: CGSize) -> DropZone {
        guard size.width > 0, size.height > 0 else { return .center }
        let fx = p.x / size.width, fy = p.y / size.height
        let dl = fx, dr = 1 - fx, dt = fy, db = 1 - fy
        let nearest = min(dl, dr, dt, db)
        if nearest > 0.25 { return .center }
        if nearest == dl { return .left }
        if nearest == dr { return .right }
        if nearest == dt { return .top }
        return .bottom
    }
}

enum TabDrag {
    static let prefix = "uicore-tab|"
    static func payload(area: String, index: Int) -> NSItemProvider {
        NSItemProvider(object: "\(prefix)\(area)|\(index)" as NSString)
    }
    static func parse(_ text: String) -> (area: String, index: Int)? {
        guard text.hasPrefix(prefix) else { return nil }
        let parts = text.dropFirst(prefix.count).split(separator: "|", omittingEmptySubsequences: false)
        guard parts.count == 2, let index = Int(parts[1]) else { return nil }
        return (String(parts[0]), index)
    }
}

/// The op for dropping a tab (from area `from`, tab `index`) on area `to` in `zone`.
func dropOp(from: String, tab: Int, to: String, zone: DropZone, targetTabCount: Int) -> [String: Any] {
    switch zone {
    case .center:
        return ["type": "moveTab", "from": from, "tab": tab, "to": to, "index": targetTabCount]
    case .left, .right:
        var op: [String: Any] = ["type": "dropTab", "from": from, "tab": tab, "to": to, "axis": "h", "ratio": 0.5]
        if zone == .left { op["side"] = "before" }
        return op
    case .top, .bottom:
        var op: [String: Any] = ["type": "dropTab", "from": from, "tab": tab, "to": to, "axis": "v", "ratio": 0.5]
        if zone == .top { op["side"] = "before" }
        return op
    }
}

struct AreaDropDelegate: DropDelegate {
    let store: UiLayoutStore
    let path: String
    let tabCount: Int
    let size: CGSize
    @Binding var zone: DropZone?

    func validateDrop(info: DropInfo) -> Bool { info.hasItemsConforming(to: [UTType.plainText]) }
    func dropEntered(info: DropInfo) { zone = DropZone.at(info.location, in: size) }
    func dropUpdated(info: DropInfo) -> DropProposal? { zone = DropZone.at(info.location, in: size); return DropProposal(operation: .move) }
    func dropExited(info: DropInfo) { zone = nil }

    func performDrop(info: DropInfo) -> Bool {
        let target = DropZone.at(info.location, in: size)
        zone = nil
        guard let provider = info.itemProviders(for: [UTType.plainText]).first else { return false }
        let store = store, path = path, count = tabCount
        _ = provider.loadObject(ofClass: NSString.self) { item, _ in
            guard let text = item as? String, let drag = TabDrag.parse(text) else { return }
            DispatchQueue.main.async {
                if drag.area == path && target == .center { return } // dropped back where it was
                store.apply(dropOp(from: drag.area, tab: drag.index, to: path, zone: target, targetTabCount: count))
            }
        }
        return true
    }
}

/// The translucent band that shows where the tab will land.
struct DropHint: View {
    let zone: DropZone
    let theme: UiTheme
    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            let rect: CGRect = {
                switch zone {
                case .center: return CGRect(x: 0, y: 0, width: w, height: h)
                case .left: return CGRect(x: 0, y: 0, width: w / 2, height: h)
                case .right: return CGRect(x: w / 2, y: 0, width: w / 2, height: h)
                case .top: return CGRect(x: 0, y: 0, width: w, height: h / 2)
                case .bottom: return CGRect(x: 0, y: h / 2, width: w, height: h / 2)
                }
            }()
            Rectangle().fill(theme.accent.opacity(0.25))
                .overlay(Rectangle().stroke(theme.accent, lineWidth: 2))
                .frame(width: rect.width, height: rect.height)
                .position(x: rect.midX, y: rect.midY)
        }
        .allowsHitTesting(false)
    }
}
