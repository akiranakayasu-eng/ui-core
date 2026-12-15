// The Swift layout model and store against the shared vectors (the same cases the core and the Web build pass),
// plus a render smoke test that needs no window.
import AppKit
import SwiftUI
import XCTest
import UiCore
@testable import UiCoreUI

@MainActor
final class LayoutStoreTests: XCTestCase {
    private func vectors() throws -> [String: Any] {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { url.deleteLastPathComponent() } // file, UiCoreUITests, Tests, ui-swift, packages
        url.appendPathComponent("vectors/layout-v2-vectors.json")
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
    }

    private func registry(_ items: [[String: Any]]) -> UiPanelRegistry {
        UiPanelRegistry(items.map { item in
            UiPanelDefinition(kind: item["kind"] as? String ?? "", minInstances: item["minInstances"] as? Int,
                            maxInstances: item["maxInstances"] as? Int, body: { _ in AnyView(EmptyView()) })
        })
    }

    private func layout(_ any: Any) throws -> UiLayout {
        try JSONDecoder().decode(UiLayout.self, from: JSONSerialization.data(withJSONObject: any))
    }

    func testEveryVectorGivesTheSameLayout() throws {
        let file = try vectors()
        let items = try XCTUnwrap(file["registry"] as? [[String: Any]])
        let cases = try XCTUnwrap(file["cases"] as? [[String: Any]])
        XCTAssertFalse(cases.isEmpty)
        var failures: [String] = []
        var checked = 0
        for c in cases {
            let name = c["name"] as? String ?? "?"
            guard let input = try? layout(c["input"] as Any), let op = c["op"] as? [String: Any] else { continue }
            let store = UiLayoutStore(layout: input, panels: registry(items))
            let accepted = store.apply(op)
            checked += 1
            if let expect = c["expect"], !(expect is NSNull) {
                let want = try layout(expect)
                if !accepted || store.layout != want { failures.append("\(name): got \(store.layout)") }
            } else if accepted || store.layout != input {
                failures.append("\(name): should be refused")
            }
        }
        XCTAssertGreaterThan(checked, cases.count * 9 / 10, "most vector inputs should decode")
        XCTAssertEqual(failures, [])
    }

    func testEncodeThenDecodeGivesTheSameLayout() throws {
        let file = try vectors()
        for c in try XCTUnwrap(file["cases"] as? [[String: Any]]) {
            guard let raw = c["input"], let model = try? layout(raw) else { continue }
            let again = try JSONDecoder().decode(UiLayout.self, from: JSONEncoder().encode(model))
            XCTAssertEqual(again, model, "\(c["name"] ?? "?")")
        }
    }

    func testUndoRedoAndReopen() throws {
        let file = try vectors()
        let items = try XCTUnwrap(file["registry"] as? [[String: Any]])
        let start = UiLayout(root: .split(axis: .h, ratio: 0.5,
                                        a: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t1", kind: "viewer")])),
                                        b: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t2", kind: "stack"), UiLayoutTab(id: "t3", kind: "debug")]))))
        let store = UiLayoutStore(layout: start, panels: registry(items))
        XCTAssertFalse(store.canUndo)
        XCTAssertTrue(store.apply(["type": "resize", "split": "", "ratio": 0.3]))
        XCTAssertTrue(store.canUndo)
        XCTAssertTrue(store.undo())
        XCTAssertEqual(store.layout, start)
        XCTAssertTrue(store.redo())
        XCTAssertTrue(store.apply(["type": "activate", "area": "b", "index": 1]))
        XCTAssertTrue(store.undo(), "undo goes back over the resize, not the shown tab")
        XCTAssertTrue(store.apply(["type": "closeTab", "area": "b", "index": 1]))
        XCTAssertTrue(store.canReopenTab)
        XCTAssertTrue(store.reopenClosedTab())
        XCTAssertFalse(store.apply(["type": "closeTab", "area": "a", "index": 0]), "the required viewer cannot be closed")
    }

    func testThemesAndDensity() {
        XCTAssertEqual(UiTheme.light.density(.compact).headerHeight, 24)
        XCTAssertEqual(UiTheme.light.density(.standard).headerHeight, 24)
        XCTAssertEqual(UiTheme.dark.density(.roomy).headerHeight, 32)
        XCTAssertEqual(UiTheme.neutralGrey(dark: true).radius, 5)
        XCTAssertEqual(UiTheme.neutralGrey(dark: false).density(.compact).headerHeight, 24)
        let opts: [(value: String, label: String)] = [("a", "A"), ("b", "B"), ("c", "C")]
        XCTAssertEqual(UiChoiceButton<String>.step(opts, from: "a", 1), "b")
        XCTAssertEqual(UiChoiceButton<String>.step(opts, from: "c", 1), "a")
        XCTAssertEqual(UiChoiceButton<String>.step(opts, from: "a", -1), "c")
        XCTAssertNil(UiChoiceButton<String>.step([], from: "a", 1))
        XCTAssertEqual(UiTheme.contrastDark.borderWidth, 2)
        XCTAssertEqual(UiTheme.light.borderWidth, 1)
    }

    func testDropZonesAndOps() {
        let size = CGSize(width: 400, height: 300)
        XCTAssertEqual(DropZone.at(CGPoint(x: 200, y: 150), in: size), .center)
        XCTAssertEqual(DropZone.at(CGPoint(x: 10, y: 150), in: size), .left)
        XCTAssertEqual(DropZone.at(CGPoint(x: 390, y: 150), in: size), .right)
        XCTAssertEqual(DropZone.at(CGPoint(x: 200, y: 5), in: size), .top)
        XCTAssertEqual(DropZone.at(CGPoint(x: 200, y: 295), in: size), .bottom)
        XCTAssertEqual(TabDrag.parse("uicore-tab|ab|2")?.area, "ab")
        XCTAssertEqual(TabDrag.parse("uicore-tab|ab|2")?.index, 2)
        XCTAssertNil(TabDrag.parse("hello"))
        let root = CGSize(width: 1000, height: 700)
        XCTAssertEqual(DropZone.at(CGPoint(x: 5, y: 150), in: size, rootPoint: CGPoint(x: 5, y: 150), rootSize: root), .windowLeft)
        XCTAssertEqual(DropZone.at(CGPoint(x: 395, y: 150), in: size, rootPoint: CGPoint(x: 995, y: 150), rootSize: root), .windowRight)
        XCTAssertEqual(DropZone.at(CGPoint(x: 200, y: 5), in: size, rootPoint: CGPoint(x: 200, y: 5), rootSize: root), .windowTop)
        XCTAssertEqual(DropZone.at(CGPoint(x: 200, y: 295), in: size, rootPoint: CGPoint(x: 200, y: 695), rootSize: root), .windowBottom)
        XCTAssertEqual(DropZone.at(CGPoint(x: 5, y: 150), in: size, rootPoint: CGPoint(x: 300, y: 150), rootSize: root), .left, "inside the window: an ordinary edge")
        let wop = dropOp(from: "b", tab: 1, to: "a", zone: .windowRight, targetTabCount: 1)
        XCTAssertEqual(wop["type"] as? String, "dropTabWindow")
        XCTAssertEqual(wop["side"] as? String, "after")
        XCTAssertEqual(wop["ratio"] as? Double, 0.75)
        let op = dropOp(from: "b", tab: 1, to: "a", zone: .left, targetTabCount: 1)
        XCTAssertEqual(op["type"] as? String, "dropTab")
        XCTAssertEqual(op["side"] as? String, "before")
        XCTAssertEqual(op["axis"] as? String, "h")
        XCTAssertNil(dropOp(from: "b", tab: 1, to: "a", zone: .right, targetTabCount: 1)["side"])
        XCTAssertEqual(dropOp(from: "b", tab: 1, to: "a", zone: .center, targetTabCount: 3)["index"] as? Int, 3)
        // the tab row reorders: slots come from the tab frames; the index is adjusted for the removed tab
        let frames = [CGRect(x: 0, y: 0, width: 50, height: 24), CGRect(x: 52, y: 0, width: 50, height: 24)]
        XCTAssertEqual(DropZone.slot(at: 10, frames: frames), .tabSlot(index: 0, x: 0))
        XCTAssertEqual(DropZone.slot(at: 60, frames: frames), .tabSlot(index: 1, x: 52))
        XCTAssertEqual(DropZone.slot(at: 300, frames: frames), .tabSlot(index: 2, x: 102))
        XCTAssertEqual(dropOp(from: "a", tab: 0, to: "a", zone: .tabSlot(index: 2, x: 0), targetTabCount: 2)["index"] as? Int, 1)
        XCTAssertEqual(dropOp(from: "a", tab: 1, to: "a", zone: .tabSlot(index: 0, x: 0), targetTabCount: 2)["index"] as? Int, 0)
        XCTAssertEqual(dropOp(from: "b", tab: 0, to: "a", zone: .tabSlot(index: 1, x: 0), targetTabCount: 2)["index"] as? Int, 1)
    }

    func testTheViewRendersWithoutAWindow() throws {
        let items = [["kind": "viewer"], ["kind": "stack"]] as [[String: Any]]
        let panels = registry(items)
        panels.register(UiPanelDefinition(kind: "viewer", titleJa: "表示", titleEn: "Viewer", maxInstances: 1,
                                        body: { _ in AnyView(Text("viewer body")) }))
        panels.register(UiPanelDefinition(kind: "stack", actions: { _ in
            [UiPanelAction(id: "fit", icon: "⤢", titleJa: "全体表示", titleEn: "Fit view", run: {}),
             UiPanelAction(id: "add", icon: "＋", titleJa: "追加", titleEn: "Add", disabledReason: ("使えません", "Not available"), run: {})]
        }, body: { _ in AnyView(Text("stack body")) }))
        let layout = UiLayout(root: .split(axis: .h, ratio: 0.5,
                                         a: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t1", kind: "viewer")])),
                                         b: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t2", kind: "stack")]))))
        let store = UiLayoutStore(layout: layout, panels: panels)
        store.maximizedArea = "b"
        for lang in [UiLang.en, .ja, .both] {
            let host = NSHostingView(rootView: UiLayoutView(store: store, lang: lang).frame(width: 800, height: 500))
            host.frame = NSRect(x: 0, y: 0, width: 800, height: 500)
            host.layoutSubtreeIfNeeded()
            XCTAssertGreaterThan(host.fittingSize.width, 0)
        }
    }

    /// A kind the app draws itself: the store reports where its body is, and follows a change of the split.
    func testSelfDrawnKindReportsItsRect() throws {
        let panels = UiPanelRegistry()
        panels.register(UiPanelDefinition(kind: "preview", drawsItself: true, body: { _ in AnyView(EmptyView()) }))
        panels.register(UiPanelDefinition(kind: "debug", body: { _ in AnyView(Text("debug")) }))
        let layout = UiLayout(root: .split(axis: .h, ratio: 0.5,
                                         a: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t1", kind: "preview")])),
                                         b: .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t2", kind: "debug")]))))
        let store = UiLayoutStore(layout: layout, panels: panels)
        let size = CGSize(width: 800, height: 500)
        func rects() -> [CGRect] { store.selfDrawn(rootSize: size, header: 26, divider: 8).filter { $0.kind == "preview" }.map(\.rect) }
        let first = try XCTUnwrap(rects().first, "the preview body is reported")
        // inner window 792 wide, divider 8: the left part is 396 - 4 = 392 wide; its body starts below the 26pt header
        XCTAssertEqual(first.minX, 4, accuracy: 1e-6); XCTAssertEqual(first.width, 392, accuracy: 1e-6)
        XCTAssertEqual(first.minY, 4 + 26, accuracy: 1e-6); XCTAssertEqual(first.height, 492 - 26, accuracy: 1e-6)
        XCTAssertTrue(store.selfDrawn(rootSize: size, header: 26, divider: 8).allSatisfy { $0.kind == "preview" }, "only drawsItself kinds are reported")
        // the split moves: the rectangle follows
        XCTAssertTrue(store.apply(["type": "resize", "split": "", "ratio": 0.25]))
        let narrower = try XCTUnwrap(rects().first)
        XCTAssertLessThan(narrower.width, first.width - 100)
        // folded: no body, no rectangle
        XCTAssertTrue(store.apply(["type": "setCollapsed", "area": "a", "collapsed": true]))
        XCTAssertTrue(rects().isEmpty)
        // maximized: the whole inner window
        XCTAssertTrue(store.apply(["type": "setCollapsed", "area": "a", "collapsed": false]))
        store.maximizedArea = "a"
        XCTAssertEqual(try XCTUnwrap(rects().first).width, 792, accuracy: 1e-6)
    }
}
