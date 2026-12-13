// The layout and the one place that changes it: every change goes through ui-core's `uiLayoutOp`
// (the same rules as the Web build), and the panel's own Undo / Redo keeps the layouts before each change.
import Foundation
import SwiftUI
import UiCore

public struct UiSelfDrawn: Equatable {
    public let area: String
    public let kind: String
    public let tabID: String
    public let rect: CGRect
}

@MainActor
public final class UiLayoutStore: ObservableObject {
    @Published public private(set) var layout: UiLayout
    /// Path of the area shown alone (maximized), or nil. The other areas stay in the layout.
    @Published public var maximizedArea: String?
    /// The area under the pointer (what the maximize key acts on).
    public var hoveredArea: String?
    /// Rectangle of each area in the coordinates of `UiLayoutView` (kept by the view; used by the corner drag).
    var areaFrames: [String: CGRect] = [:]
    /// Size of `UiLayoutView`, its header height and divider thickness, as the view last drew them (fed by the view).
    @Published private(set) var metrics: (size: CGSize, header: CGFloat, divider: CGFloat)?
    func setMetrics(size: CGSize, header: CGFloat, divider: CGFloat) {
        if let m = metrics, m.size == size, m.header == header, m.divider == divider { return }
        DispatchQueue.main.async { [weak self] in self?.metrics = (size, header, divider) }
    }
    /// Where the body of each visible area that shows a `drawsItself` kind is, in the coordinates of `UiLayoutView`
    /// (put the app's own drawing in a ZStack over the view and position it with these). Computed from the layout and
    /// the view's size, so it follows splits, tabs, folds, maximizing and window size. Empty while the tab is hidden or folded.
    public var selfDrawnRects: [UiSelfDrawn] {
        guard let m = metrics else { return [] }
        return selfDrawn(rootSize: m.size, header: m.header, divider: m.divider)
    }
    public func selfDrawn(rootSize: CGSize, header: CGFloat, divider: CGFloat) -> [UiSelfDrawn] {
        let inner = CGRect(x: divider / 2, y: divider / 2, width: max(0, rootSize.width - divider), height: max(0, rootSize.height - divider))
        var frames: [String: CGRect] = [:]
        if let m = maximizedArea, case .area? = layout.root.node(at: m) {
            frames[m] = inner
        } else {
            let f = layout.frames(width: inner.width, height: inner.height, handle: divider, fold: header + 2)
            for (path, r) in f.areas { frames[path] = r.offsetBy(dx: inner.minX, dy: inner.minY) }
        }
        var out: [UiSelfDrawn] = []
        for (path, r) in frames.sorted(by: { $0.key < $1.key }) {
            guard case let .area(a)? = layout.root.node(at: path), !a.collapsed, a.tabs.indices.contains(a.active) else { continue }
            let tab = a.tabs[a.active]
            guard panels.definition(for: tab.kind)?.drawsItself == true else { continue }
            out.append(UiSelfDrawn(area: path, kind: tab.kind, tabID: tab.id,
                                   rect: CGRect(x: r.minX, y: r.minY + header, width: r.width, height: max(0, r.height - header))))
        }
        return out
    }
    public func rects(ofKind kind: String) -> [CGRect] { selfDrawnRects.filter { $0.kind == kind }.map(\.rect) }
    /// A window-edge drop bar being shown (drawn once, above everything, by the root view).
    @Published var windowHint: DropZone?
    public let panels: UiPanelRegistry
    /// Called after every accepted change, with the op that caused it.
    public var onChange: ((UiLayout, [String: Any]) -> Void)?
    private var undoStack: [UiLayout] = []
    private var redoStack: [UiLayout] = []
    private var closedTabs: [UiLayoutTab] = []
    private let limit = 100

    public init(layout: UiLayout, panels: UiPanelRegistry) {
        self.layout = layout
        self.panels = panels
    }

    public var canUndo: Bool { !undoStack.isEmpty }
    public var canRedo: Bool { !redoStack.isEmpty }
    public var canReopenTab: Bool { !closedTabs.isEmpty }

    /// Runs one layout operation through ui-core. Returns false when the core refuses it (the layout stays as it is).
    @discardableResult
    public func apply(_ op: [String: Any]) -> Bool {
        guard let next = run(op, on: layout) else { return false }
        if next == layout { return true }
        if op["type"] as? String == "closeTab", let area = op["area"] as? String, let index = op["index"] as? Int,
           case let .area(a)? = layout.root.node(at: area), a.tabs.indices.contains(index) {
            closedTabs.append(a.tabs[index])
            if closedTabs.count > 20 { closedTabs.removeFirst() }
        }
        // the shown tab is not an undo step (as in the Web build)
        if op["type"] as? String != "activate" {
            undoStack.append(layout)
            if undoStack.count > limit { undoStack.removeFirst() }
            redoStack.removeAll()
        }
        layout = next
        onChange?(next, op)
        return true
    }

    /// A layout from the host (loading a saved one, a preset): replaces the current one and can be undone.
    public func setLayout(_ next: UiLayout) {
        if next == layout { return }
        undoStack.append(layout)
        if undoStack.count > limit { undoStack.removeFirst() }
        redoStack.removeAll()
        layout = next
    }

    @discardableResult public func undo() -> Bool {
        guard let previous = undoStack.popLast() else { return false }
        redoStack.append(layout); layout = previous; return true
    }

    @discardableResult public func redo() -> Bool {
        guard let next = redoStack.popLast() else { return false }
        undoStack.append(layout); layout = next; return true
    }

    /// Opens the tab closed last, in the first area.
    @discardableResult public func reopenClosedTab() -> Bool {
        guard let tab = closedTabs.last, let area = layout.root.areaPaths().first else { return false }
        if apply(["type": "addTab", "area": area, "kind": tab.kind]) { closedTabs.removeLast(); return true }
        return false
    }

    private func run(_ op: [String: Any], on current: UiLayout) -> UiLayout? {
        guard let layoutObject = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(current)) else { return nil }
        let request: [String: Any] = ["layout": layoutObject, "registry": panels.coreJSON, "op": op]
        guard let data = try? JSONSerialization.data(withJSONObject: request) else { return nil }
        let call: (String) -> String = uiLayoutOp
        let reply = call(String(decoding: data, as: UTF8.self))
        guard let object = try? JSONSerialization.jsonObject(with: Data(reply.utf8)) as? [String: Any],
              object["ok"] as? Bool == true, let layoutValue = object["layout"], !(layoutValue is NSNull),
              let layoutData = try? JSONSerialization.data(withJSONObject: layoutValue) else { return nil }
        return try? JSONDecoder().decode(UiLayout.self, from: layoutData)
    }
}
