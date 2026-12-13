// Dragging a tab: onto another area's centre (it joins that area's tabs) or onto an edge (a new area beside it).
// The payload is a small text, so it also works for a drag started in another window of the same app.
import SwiftUI
import UniformTypeIdentifiers

enum DropZone: Equatable {
    case center, left, right, top, bottom
    /// Along a whole edge of the window (the point is within `windowEdge` points of it).
    case windowLeft, windowRight, windowTop, windowBottom
    /// Over the tab row: the tab would be inserted before tab `index` (x = where to draw the mark). Reorders; never splits.
    case tabSlot(index: Int, x: CGFloat)

    static let windowEdge: CGFloat = 16
    /// The slot in a tab row for a pointer at `x`, given the tabs' frames (in the same space), in tab order.
    static func slot(at x: CGFloat, frames: [CGRect]) -> DropZone {
        let index = frames.filter { $0.midX < x }.count
        let mark = index < frames.count ? frames[index].minX : (frames.last?.maxX ?? 0)
        return .tabSlot(index: index, x: mark)
    }
    var isWindowEdge: Bool { self == .windowLeft || self == .windowRight || self == .windowTop || self == .windowBottom }

    /// The zone of a point inside an area of the given size: the outer quarter of each side is an edge.
    /// `rootPoint` / `rootSize`: the same point and the whole layout's size, to find the window edges.
    static func at(_ p: CGPoint, in size: CGSize, rootPoint: CGPoint? = nil, rootSize: CGSize? = nil) -> DropZone {
        if let q = rootPoint, let r = rootSize, r.width > 0, r.height > 0 {
            let e = windowEdge
            if q.x < e { return .windowLeft }
            if q.x > r.width - e { return .windowRight }
            if q.y < e { return .windowTop }
            if q.y > r.height - e { return .windowBottom }
        }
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
    case .windowLeft:
        return ["type": "dropTabWindow", "from": from, "tab": tab, "axis": "h", "ratio": 0.25, "side": "before"]
    case .windowRight:
        return ["type": "dropTabWindow", "from": from, "tab": tab, "axis": "h", "ratio": 0.75, "side": "after"]
    case .windowTop:
        return ["type": "dropTabWindow", "from": from, "tab": tab, "axis": "v", "ratio": 0.25, "side": "before"]
    case .windowBottom:
        return ["type": "dropTabWindow", "from": from, "tab": tab, "axis": "v", "ratio": 0.75, "side": "after"]
    case let .tabSlot(index, _):
        // the core takes an insertion index after the tab is removed from its source
        let adjusted = (from == to && tab < index) ? index - 1 : index
        return ["type": "moveTab", "from": from, "tab": tab, "to": to, "index": adjusted]
    }
}

struct AreaDropDelegate: DropDelegate {
    let store: UiLayoutStore
    let path: String
    let tabCount: Int
    let size: CGSize
    /// Where this area's top-left corner is inside the whole layout, and the layout's size.
    let origin: CGPoint
    let rootSize: CGSize
    @Binding var zone: DropZone?
    var headerHeight: CGFloat = 0
    var tabFrames: [CGRect] = []

    private func zoneAt(_ p: CGPoint) -> DropZone {
        // the tab row reorders / moves tabs, even where it touches the window's edge
        if headerHeight > 0, p.y >= 0, p.y < headerHeight, !tabFrames.isEmpty {
            return DropZone.slot(at: p.x, frames: tabFrames.sorted { $0.minX < $1.minX })
        }
        return DropZone.at(p, in: size, rootPoint: CGPoint(x: origin.x + p.x, y: origin.y + p.y), rootSize: rootSize)
    }

    func validateDrop(info: DropInfo) -> Bool { info.hasItemsConforming(to: [UTType.plainText]) }
    func dropEntered(info: DropInfo) { zone = zoneAt(info.location) }
    func dropUpdated(info: DropInfo) -> DropProposal? { zone = zoneAt(info.location); return DropProposal(operation: .move) }
    func dropExited(info: DropInfo) { zone = nil }

    func performDrop(info: DropInfo) -> Bool {
        let target = zoneAt(info.location)
        zone = nil
        guard let provider = info.itemProviders(for: [UTType.plainText]).first else { return false }
        let store = store, path = path, count = tabCount
        _ = provider.loadObject(ofClass: NSString.self) { item, _ in
            guard let text = item as? String, let drag = TabDrag.parse(text) else { return }
            DispatchQueue.main.async {
                if drag.area == path && target == .center { return } // dropped back where it was
                if case let .tabSlot(index, _) = target, drag.area == path, index == drag.index || index == drag.index + 1 { return } // same place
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
    var origin: CGPoint = .zero
    var rootSize: CGSize = .zero
    var hh: CGFloat = 26
    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            // Window-edge bars span the whole window, not just this area (root coordinates minus this area's origin).
            let rw = rootSize.width > 0 ? rootSize.width : w, rh = rootSize.height > 0 ? rootSize.height : h
            let rect: CGRect = {
                switch zone {
                case .center: return CGRect(x: 0, y: 0, width: w, height: h)
                case let .tabSlot(_, x): return CGRect(x: x - 1.5, y: 2, width: 3, height: max(0, hh - 4))
                case .windowLeft: return CGRect(x: -origin.x, y: -origin.y, width: 8, height: rh)
                case .windowRight: return CGRect(x: rw - 8 - origin.x, y: -origin.y, width: 8, height: rh)
                case .windowTop: return CGRect(x: -origin.x, y: -origin.y, width: rw, height: 8)
                case .windowBottom: return CGRect(x: -origin.x, y: rh - 8 - origin.y, width: rw, height: 8)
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
