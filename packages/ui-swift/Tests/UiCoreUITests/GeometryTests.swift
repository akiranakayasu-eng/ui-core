// Where areas and dividers are drawn, against SyncPlayer's shared numbers (vectors/layout-geometry-vectors.json)
// and a fill-the-window property over random trees.
import XCTest
@testable import UiCoreUI

final class GeometryTests: XCTestCase {
    private func vectorsURL() -> URL {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { url.deleteLastPathComponent() } // file, UiCoreUITests, Tests, ui-swift, packages
        return url.appendingPathComponent("vectors/layout-geometry-vectors.json")
    }

    /// The vectors are version-1 layouts (tabs are plain kind names): give each tab an id.
    private func v2(_ node: [String: Any], _ counter: inout Int) -> [String: Any] {
        if let a = node["a"] as? [String: Any], let b = node["b"] as? [String: Any] {
            var out = node
            out["a"] = v2(a, &counter); out["b"] = v2(b, &counter)
            return out
        }
        var out = node
        out["tabs"] = (node["tabs"] as? [Any] ?? []).map { t -> [String: Any] in
            counter += 1
            if let kind = t as? String { return ["id": "t\(counter)", "kind": kind] }
            return t as? [String: Any] ?? [:]
        }
        return out
    }

    func testSharedGeometryVectors() throws {
        let file = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: vectorsURL())) as? [String: Any])
        let cases = try XCTUnwrap(file["cases"] as? [[String: Any]])
        XCTAssertFalse(cases.isEmpty)
        for c in cases {
            let name = c["name"] as? String ?? "?"
            var layoutJSON = try XCTUnwrap(c["layout"] as? [String: Any])
            var n = 0
            layoutJSON["version"] = 2
            layoutJSON["root"] = v2(try XCTUnwrap(layoutJSON["root"] as? [String: Any]), &n)
            let layout = try JSONDecoder().decode(UiLayout.self, from: JSONSerialization.data(withJSONObject: layoutJSON))
            let f = layout.frames(width: CGFloat(c["width"] as? Double ?? 0), height: CGFloat(c["height"] as? Double ?? 0),
                                  handle: CGFloat(c["handle"] as? Double ?? 0), minSide: CGFloat(c["minSide"] as? Double ?? 120))
            func same(_ want: [String: Any], _ got: [String: CGRect], _ what: String) {
                XCTAssertEqual(Set(want.keys), Set(got.keys), "\(name): \(what) paths")
                for (path, v) in want {
                    guard let r = v as? [Double], r.count == 4, let g = got[path] else { continue }
                    XCTAssertEqual(Double(g.minX), r[0], accuracy: 1e-6, "\(name): \(what) \(path) x")
                    XCTAssertEqual(Double(g.minY), r[1], accuracy: 1e-6, "\(name): \(what) \(path) y")
                    XCTAssertEqual(Double(g.width), r[2], accuracy: 1e-6, "\(name): \(what) \(path) w")
                    XCTAssertEqual(Double(g.height), r[3], accuracy: 1e-6, "\(name): \(what) \(path) h")
                }
            }
            same(c["areas"] as? [String: Any] ?? [:], f.areas, "area")
            same(c["handles"] as? [String: Any] ?? [:], f.handles, "handle")
            XCTAssertEqual(Set(f.tooSmall), Set(c["tooSmall"] as? [String] ?? []), "\(name): tooSmall")
        }
    }

    /// Areas and dividers stay inside the window, never overlap, and together are the whole window.
    func testRandomTreesFillTheWindow() {
        var seed: UInt64 = 20261208
        func random(_ n: Int) -> Int {
            seed = seed &* 6364136223846793005 &+ 1442695040888963407
            return Int((seed >> 33) % UInt64(n))
        }
        var id = 0
        func tree(_ depth: Int) -> UiLayoutNode {
            if depth >= 6 || random(3) == 0 {
                id += 1
                return .area(UiLayoutArea(tabs: [UiLayoutTab(id: "t\(id)", kind: "debug")], active: 0, collapsed: false))
            }
            return .split(axis: random(2) == 0 ? .h : .v, ratio: 0.05 + Double(random(91)) / 100, a: tree(depth + 1), b: tree(depth + 1))
        }
        for _ in 0..<500 {
            let layout = UiLayout(version: 2, root: tree(0))
            let w = CGFloat(random(3000)), h = CGFloat(random(2000)), handle = CGFloat(random(12))
            let f = layout.frames(width: w, height: h, handle: handle)
            let all = Array(f.areas.values) + Array(f.handles.values)
            var sum = 0.0
            for (i, r) in all.enumerated() {
                sum += Double(r.width * r.height)
                XCTAssertTrue(r.minX >= -1e-6 && r.minY >= -1e-6 && r.maxX <= w + 1e-3 && r.maxY <= h + 1e-3, "outside \(w)x\(h): \(r)")
                for s in all[(i + 1)...] {
                    let i2 = r.intersection(s)
                    XCTAssertTrue(i2.isNull || i2.width * i2.height < 1e-3, "overlap \(r) \(s)")
                }
            }
            XCTAssertEqual(sum, Double(w * h), accuracy: max(1e-3, Double(w * h) * 1e-9))
        }
    }
}
