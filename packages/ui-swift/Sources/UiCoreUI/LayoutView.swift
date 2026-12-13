// The Swift renderer of a ui-core layout: splits with draggable dividers, areas with a tab row, a menu per tab,
// and the panels the app registered. Every change is an op sent through UiLayoutStore (so the rules are ui-core's).
import SwiftUI
import UniformTypeIdentifiers

public struct UiLayoutView: View {
    @ObservedObject var store: UiLayoutStore
    let theme: UiTheme?
    let lang: UiLang
    @Environment(\.colorScheme) private var scheme

    public init(store: UiLayoutStore, theme: UiTheme? = nil, lang: UiLang = .en) {
        self.store = store; self.theme = theme; self.lang = lang
    }

    public var body: some View {
        let t = theme ?? UiTheme.standard(scheme)
        GeometryReader { root in
            content(t)
                .environment(\.uiRootSize, root.size)
                .coordinateSpace(name: "uicore-root")
                .onPreferenceChange(UiAreaFramesKey.self) { f in store.areaFrames = f }
                .onPreferenceChange(UiSelfDrawnKey.self) { list in DispatchQueue.main.async { store.setSelfDrawn(list.sorted { $0.area < $1.area }) } }
                .overlay { if let z = store.windowHint { DropHint(zone: z, theme: t, origin: .zero, rootSize: root.size) } }
        }
        .background(shortcuts)
    }

    /// Hidden buttons that carry the key shortcuts (⌘↩ maximize the area under the pointer; ⌃⌥Z / ⌃⌥⇧Z panel Undo / Redo).
    private var shortcuts: some View {
        ZStack {
            Button("") {
                if store.maximizedArea != nil { store.maximizedArea = nil } else { store.maximizedArea = store.hoveredArea }
            }.keyboardShortcut(.return, modifiers: .command)
            Button("") { store.undo() }.keyboardShortcut("z", modifiers: [.control, .option])
            Button("") { store.redo() }.keyboardShortcut("z", modifiers: [.control, .option, .shift])
        }
        .frame(width: 0, height: 0).opacity(0).allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private func content(_ t: UiTheme) -> some View {
        Group {
            if let m = store.maximizedArea, case .area? = store.layout.root.node(at: m) {
                NodeView(store: store, node: store.layout.root.node(at: m) ?? store.layout.root, path: m, theme: t, lang: lang)
            } else {
                NodeView(store: store, node: store.layout.root, path: "", theme: t, lang: lang)
            }
        }
            .padding(t.divider / 2)
            .background(t.background)
    }
}

struct UiSelfDrawnKey: PreferenceKey {
    static var defaultValue: [UiSelfDrawn] = []
    static func reduce(value: inout [UiSelfDrawn], nextValue: () -> [UiSelfDrawn]) { value.append(contentsOf: nextValue()) }
}

struct UiAreaFramesKey: PreferenceKey {
    static var defaultValue: [String: CGRect] = [:]
    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) { value.merge(nextValue()) { $1 } }
}

struct UiTabFramesKey: PreferenceKey {
    static var defaultValue: [Int: CGRect] = [:]
    static func reduce(value: inout [Int: CGRect], nextValue: () -> [Int: CGRect]) { value.merge(nextValue()) { $1 } }
}

private struct UiRootSizeKey: EnvironmentKey { static let defaultValue = CGSize.zero }
extension EnvironmentValues {
    var uiRootSize: CGSize {
        get { self[UiRootSizeKey.self] }
        set { self[UiRootSizeKey.self] = newValue }
    }
}

struct NodeView: View {
    @ObservedObject var store: UiLayoutStore
    let node: UiLayoutNode
    let path: String
    let theme: UiTheme
    let lang: UiLang

    var body: some View {
        switch node {
        case let .area(area):
            AreaView(store: store, area: area, path: path, theme: theme, lang: lang)
        case let .split(axis, ratio, a, b):
            SplitView(store: store, axis: axis, ratio: ratio, a: a, b: b, path: path, theme: theme, lang: lang)
        }
    }
}

struct SplitView: View {
    @ObservedObject var store: UiLayoutStore
    let axis: UiLayoutAxis
    let ratio: Double
    let a: UiLayoutNode
    let b: UiLayoutNode
    let path: String
    let theme: UiTheme
    let lang: UiLang
    @State private var dragRatio: Double?

    /// Height of a node that is wholly folded (an area folded, or a vertical split whose parts are both folded), else nil.
    static func foldedHeight(_ n: UiLayoutNode, header: CGFloat, divider: CGFloat) -> CGFloat? {
        switch n {
        case let .area(x): return x.collapsed ? header + 2 : nil
        case let .split(axis, _, a, b):
            guard axis == .v, let ha = foldedHeight(a, header: header, divider: divider),
                  let hb = foldedHeight(b, header: header, divider: divider) else { return nil }
            return ha + hb + divider
        }
    }

    var body: some View {
        GeometryReader { geo in
            let horizontal = axis == .h
            let length = max(1, horizontal ? geo.size.width : geo.size.height)
            let parts = UiLayoutGeometry.splitParts(length: length, ratio: min(max(dragRatio ?? ratio, 0.05), 0.95), handle: theme.divider)
            let total = max(1, length - theme.divider)
            // A folded area shrinks to its header (vertical splits), and the sibling takes the rest.
            let fa = axis == .v ? SplitView.foldedHeight(a, header: theme.headerHeight, divider: theme.divider) : nil
            let fb = axis == .v ? SplitView.foldedHeight(b, header: theme.headerHeight, divider: theme.divider) : nil
            let first = fa.map { min($0, total) } ?? fb.map { max(0, total - $0) } ?? parts.first
            let layoutContent = Group {
                NodeView(store: store, node: a, path: path + "a", theme: theme, lang: lang)
                    .frame(width: horizontal ? first : nil, height: horizontal ? nil : first)
                Divider2(horizontal: horizontal, theme: theme)
                    .gesture(DragGesture(minimumDistance: 1, coordinateSpace: .named("split\(path)"))
                        .onChanged { value in
                            let pos = horizontal ? value.location.x : value.location.y
                            dragRatio = min(max(pos / length, 0.05), 0.95)
                        }
                        .onEnded { _ in
                            if let r = dragRatio { store.apply(["type": "resize", "split": path, "ratio": r]) }
                            dragRatio = nil
                        })
                NodeView(store: store, node: b, path: path + "b", theme: theme, lang: lang)
            }
            Group {
                if horizontal { HStack(spacing: 0) { layoutContent } } else { VStack(spacing: 0) { layoutContent } }
            }
            .coordinateSpace(name: "split\(path)")
        }
    }
}

struct Divider2: View {
    let horizontal: Bool
    let theme: UiTheme
    @State private var hovering = false
    var body: some View {
        Rectangle()
            .fill(hovering ? theme.accent.opacity(0.5) : Color.clear)
            .frame(width: horizontal ? theme.divider : nil, height: horizontal ? nil : theme.divider)
            .contentShape(Rectangle())
            .onHover { hovering = $0 }
            .accessibilityLabel(horizontal ? "Vertical divider" : "Horizontal divider")
    }
}

struct AreaView: View {
    @ObservedObject var store: UiLayoutStore
    let area: UiLayoutArea
    let path: String
    let theme: UiTheme
    let lang: UiLang

    private func title(_ kind: String) -> String {
        guard let def = store.panels.definition(for: kind) else { return kind }
        switch lang {
        case .en: return def.titleEn
        case .ja: return def.titleJa
        case .both: return def.titleJa == def.titleEn ? def.titleEn : "\(def.titleJa) / \(def.titleEn)"
        }
    }

    @State private var dropZone: DropZone?
    @State private var tabFrames: [Int: CGRect] = [:]
    @Environment(\.uiRootSize) private var rootSize

    var body: some View {
        GeometryReader { geo in
            let frame = geo.frame(in: .named("uicore-root"))
            areaContent
                .preference(key: UiAreaFramesKey.self, value: [path: frame])
                .overlay(alignment: .bottomTrailing) { if !area.collapsed { corner } }
                .onHover { inside in if inside { store.hoveredArea = path } }
                .onDrop(of: [UTType.plainText], delegate: AreaDropDelegate(
                    store: store, path: path, tabCount: area.tabs.count, size: geo.size,
                    origin: frame.origin, rootSize: rootSize, zone: $dropZone,
                    headerHeight: theme.headerHeight, tabFrames: Array(tabFrames.values)))
                .overlay { if let zone = dropZone, !zone.isWindowEdge { DropHint(zone: zone, theme: theme, hh: theme.headerHeight) } }
                .onChange(of: dropZone) { z in store.windowHint = (z?.isWindowEdge == true) ? z : nil }
        }
        .zIndex(dropZone == nil ? 0 : 10)
    }

    /// The corner handle (bottom right): drag inward = split here, drag into the neighbour = join. Same rule as the Web build.
    private static let cornerMin: CGFloat = 24
    private var corner: some View {
        Text("◢").font(.system(size: 9)).foregroundColor(theme.textDim.opacity(0.5))
            .frame(width: 16, height: 16)
            .contentShape(Rectangle())
            .help(lang.text("角をドラッグ: 内側へ＝分割、隣の領域へ＝結合", "Drag the corner: inward = split, into the neighbour = join"))
            .gesture(DragGesture(minimumDistance: 0, coordinateSpace: .named("uicore-root"))
                .onEnded { value in cornerDrop(start: value.startLocation, end: value.location) })
    }

    private func cornerDrop(start: CGPoint, end: CGPoint) {
        let sibling = path.isEmpty ? nil : String(path.dropLast()) + (path.hasSuffix("a") ? "b" : "a")
        if let sibling, let sr = store.areaFrames[sibling], sr.contains(end) {
            _ = store.apply(["type": "join", "keep": path, "remove": sibling]); return
        }
        let dx = end.x - start.x, dy = end.y - start.y
        guard max(abs(dx), abs(dy)) >= AreaView.cornerMin, !(dx > 0 && dy > 0), let r = store.areaFrames[path] else { return }
        let axis = abs(dx) >= abs(dy) ? "h" : "v"
        let ratio = axis == "h" ? (end.x - r.minX) / r.width : (end.y - r.minY) / r.height
        // the new area gets the same kind when the core allows it, else the first kind it allows
        let want = area.tabs.indices.contains(area.active) ? area.tabs[area.active].kind : ""
        for kind in [want] + store.panels.kinds.filter({ $0 != want }) where store.panels.kinds.contains(kind) {
            if store.apply(["type": "split", "area": path, "axis": axis, "ratio": min(0.95, max(0.05, Double(ratio))), "kind": kind]) { return }
        }
    }

    private var areaContent: some View {
        VStack(spacing: 0) {
            tabRow
            if !area.collapsed, area.tabs.indices.contains(area.active) {
                let tab = area.tabs[area.active]
                Group {
                    if let def = store.panels.definition(for: tab.kind) {
                        def.body(UiPanelContext(kind: tab.kind, area: path, tabID: tab.id))
                    } else {
                        Text(lang.text("未登録の種類: ", "Unknown panel: ") + tab.kind).foregroundColor(theme.textDim)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(GeometryReader { g in
                    Color.clear.preference(key: UiSelfDrawnKey.self,
                        value: store.panels.definition(for: tab.kind)?.drawsItself == true
                            ? [UiSelfDrawn(area: path, kind: tab.kind, tabID: tab.id, rect: g.frame(in: .named("uicore-root")))] : [])
                })
                .id(tab.id)
            }
        }
        .background(theme.surface)
        .clipShape(RoundedRectangle(cornerRadius: theme.radius))
        .overlay(RoundedRectangle(cornerRadius: theme.radius).stroke(theme.border, lineWidth: theme.borderWidth))
        .foregroundColor(theme.text)
        .font(theme.font)
        .accessibilityElement(children: .contain)
        .coordinateSpace(name: "uicore-area-\(path)")
        .onPreferenceChange(UiTabFramesKey.self) { tabFrames = $0 }
    }

    private var tabRow: some View {
        HStack(spacing: 2) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 2) {
                    ForEach(Array(area.tabs.enumerated()), id: \.element.id) { index, tab in
                        TabButton(title: title(tab.kind), active: index == area.active, theme: theme) {
                            store.apply(["type": "activate", "area": path, "index": index])
                        }
                        .background(GeometryReader { g in
                            Color.clear.preference(key: UiTabFramesKey.self, value: [index: g.frame(in: .named("uicore-area-\(path)"))])
                        })
                        .onDrag { TabDrag.payload(area: path, index: index) }
                        .contextMenu { tabMenu(index: index, tab: tab) }
                    }
                }
            }
            .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black, location: 0.92), .init(color: .black.opacity(0.25), location: 1)], startPoint: .leading, endPoint: .trailing))
            Spacer(minLength: 0)
            actionRow
            Menu {
                tabMenu(index: area.active, tab: area.tabs.indices.contains(area.active) ? area.tabs[area.active] : nil)
            } label: {
                Text("⋯").frame(minWidth: 24, minHeight: 24)
            }
            .menuStyle(.borderlessButton)
            .menuIndicator(.hidden)
            .fixedSize()
            .accessibilityLabel(lang.text("パネルのメニュー", "Panel menu"))
            .help(lang.text("パネルのメニュー", "Panel menu"))
        }
        .padding(.horizontal, theme.space1)
        .frame(height: theme.headerHeight)
        .background(theme.toolbar)
        .contentShape(Rectangle())
        .onTapGesture(count: 2) {
            store.apply(["type": "setCollapsed", "area": path, "collapsed": !area.collapsed])
        }
    }

    private var actions: [UiPanelAction] {
        guard area.tabs.indices.contains(area.active) else { return [] }
        let tab = area.tabs[area.active]
        guard let make = store.panels.definition(for: tab.kind)?.actions else { return [] }
        return make(UiPanelContext(kind: tab.kind, area: path, tabID: tab.id))
    }

    @ViewBuilder
    private var actionRow: some View {
        let list = actions
        if !list.isEmpty {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 2) {
                    ForEach(list) { action in
                        let reason = action.disabledReason.map { lang.text($0.ja, $0.en) }
                        let name = lang.text(action.titleJa, action.titleEn)
                        Button(action: action.run) {
                            Text(action.icon)
                                .frame(minWidth: 24, minHeight: 24)
                                .background(action.pressed == true ? theme.accentSoft : Color.clear)
                                .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
                        }
                        .buttonStyle(.plain)
                        .disabled(reason != nil)
                        .opacity(reason != nil ? 0.4 : 1)
                        .help(reason.map { "\(name) — \($0)" } ?? name)
                        .accessibilityLabel(name)
                        .accessibilityAddTraits(action.pressed == true ? [.isSelected] : [])
                    }
                }
            }
            .frame(maxWidth: CGFloat(list.count) * 28)
        }
    }

    @ViewBuilder
    private func tabMenu(index: Int, tab: UiLayoutTab?) -> some View {
        if let tab = tab {
            Button(lang.text("このタブを閉じる", "Close tab")) {
                store.apply(["type": "closeTab", "area": path, "index": index])
            }
            Button(lang.text("右に分けて表示", "Split to the right")) {
                store.apply(["type": "splitTab", "area": path, "index": index, "axis": "h", "ratio": 0.5])
            }
            Button(lang.text("下に分けて表示", "Split below")) {
                store.apply(["type": "splitTab", "area": path, "index": index, "axis": "v", "ratio": 0.5])
            }
            Menu(lang.text("種類を変える", "Change type")) {
                ForEach(store.panels.kinds, id: \.self) { kind in
                    Button(title(kind)) { store.apply(["type": "setKind", "area": path, "index": index, "kind": kind]) }
                        .disabled(kind == tab.kind)
                }
            }
        }
        Menu(lang.text("パネルを追加", "Add panel")) {
            ForEach(store.panels.kinds, id: \.self) { kind in
                Button(title(kind)) { store.apply(["type": "addTab", "area": path, "kind": kind]) }
            }
        }
        Button(store.maximizedArea == path ? lang.text("元の大きさに戻す", "Restore") : lang.text("最大化", "Maximize")) {
            store.maximizedArea = store.maximizedArea == path ? nil : path
        }
        Divider()
        Button(lang.text("閉じたタブを開き直す", "Reopen closed tab")) { store.reopenClosedTab() }
            .disabled(!store.canReopenTab)
        Button(lang.text("パネルの操作を元に戻す", "Undo panel change")) { store.undo() }.disabled(!store.canUndo)
        Button(lang.text("パネルの操作をやり直す", "Redo panel change")) { store.redo() }.disabled(!store.canRedo)
    }
}

struct TabButton: View {
    let title: String
    let active: Bool
    let theme: UiTheme
    let action: () -> Void
    @State private var hovering = false
    var body: some View {
        Button(action: action) {
            Text(title)
                .lineLimit(1)
                .padding(.horizontal, 10)
                .frame(minHeight: 24)
                .foregroundColor(active ? theme.activeText : theme.textDim)
                .background(active ? theme.accentSoft : (hovering ? theme.hover : Color.clear))
                .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        .accessibilityAddTraits(active ? [.isSelected] : [])
        .help(title)
    }
}
