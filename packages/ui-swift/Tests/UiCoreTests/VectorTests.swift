// Runs every shared vector file through the Swift binding; the same cases as scripts/wasm-vectors.mjs.
import Foundation
import XCTest
import UiCore

typealias Object = [String: Any]

final class VectorTests: XCTestCase {
    private func load(_ file: String) throws -> Object {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { url.deleteLastPathComponent() } // file, UiCoreTests, Tests, ui-swift, packages
        url.appendPathComponent("vectors/\(file)")
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? Object)
    }

    private func call(_ function: (String) -> String, _ request: [String: Any?]) throws -> Object {
        // a key the vector does not have is left out, as JSON.stringify does with undefined
        let data = try JSONSerialization.data(withJSONObject: request.compactMapValues { $0 })
        let reply = function(String(decoding: data, as: UTF8.self))
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(reply.utf8)) as? Object, reply)
    }

    private func isBool(_ n: NSNumber) -> Bool { CFGetTypeID(n) == CFBooleanGetTypeID() }

    /// JSON equality; numbers within 1e-9, and a bool is never equal to a number.
    private func same(_ a: Any?, _ b: Any?) -> Bool {
        switch (a, b) {
        case let (a as NSNumber, b as NSNumber):
            return isBool(a) == isBool(b) && abs(a.doubleValue - b.doubleValue) <= 1e-9
        case let (a as String, b as String):
            return a.unicodeScalars.elementsEqual(b.unicodeScalars)
        case (is NSNull, is NSNull):
            return true
        case let (a as [Any], b as [Any]):
            return a.count == b.count && zip(a, b).allSatisfy { same($0, $1) }
        case let (a as Object, b as Object):
            return a.count == b.count && a.allSatisfy { same($0.value, b[$0.key]) }
        default:
            return false
        }
    }

    private func cases(_ file: Object, _ key: String = "cases") throws -> [Object] {
        let list = try XCTUnwrap(file[key] as? [Object], key)
        XCTAssertFalse(list.isEmpty, "no cases under \(key)")
        return list
    }

    private func expect(_ reply: Object, _ got: Any?, _ want: Any?, _ label: String) {
        XCTAssertTrue(reply["ok"] as? Bool == true && same(got, want), "\(label): \(reply)")
    }

    private func name(_ c: Object) -> String { c["name"] as? String ?? "?" }

    func testLayout() throws {
        let registry: [Object] = ["viewer", "stack", "outputs", "assets", "properties", "region", "minimap", "audio", "debug", "setup", "guide"]
            .map { $0 == "viewer" ? ["kind": $0, "minInstances": 1, "maxInstances": 1] : ["kind": $0] }
        // cases without "op" are the strict text loading ones, not run by any binding yet (vectors/README.md)
        let withOp = try cases(load("layout-vectors.json")).filter { $0["op"] != nil }
        XCTAssertFalse(withOp.isEmpty)
        for c in withOp {
            let r = try call(uiLayoutOp, ["layout": c["input"], "registry": registry, "op": c["op"]])
            expect(r, r["layout"], c["expect"], name(c))
        }
    }

    func testLayoutExtraMigrateErrorsAndKinds() throws {
        let file = try load("layout-extra-vectors.json")
        for c in try cases(file) {
            let r = try call(uiLayoutOp, ["layout": c["input"], "registry": file["registry"], "op": c["op"]])
            expect(r, r["layout"], c["expect"], name(c))
        }
        for c in try cases(file, "migrate") {
            let r = try call(uiMigrate, ["input": c["input"]])
            let got: [String: Any?] = r["ok"] as? Bool == true
                ? ["ok": true, "layout": r["layout"]] : ["ok": false, "error": r["error"]]
            XCTAssertTrue(same(got.compactMapValues { $0 }, c["expect"]), "\(name(c)): \(r)")
        }
        let first = try XCTUnwrap(cases(file).first)
        for c in try cases(file, "errors") {
            let r = try call(uiLayoutOp, ["layout": first["input"], "registry": file["registry"], "op": c["op"]])
            XCTAssertEqual(r["ok"] as? Bool, false, "\(name(c)): \(r)")
        }
        let kinds = try call(uiKinds, ["registry": [["kind": "a"], ["kind": "b", "poll": "off"]], "context": ["off": false]])
        expect(kinds, kinds["kinds"], ["a"], "kinds")
    }

    func testExpr() throws {
        for c in try cases(load("expr-vectors.json")) {
            let r = try call(uiExpr, ["expr": c["expr"], "context": c["context"]])
            expect(r, r["result"], c["expect"], name(c))
        }
    }

    func testKeymap() throws {
        let file = try load("keymap-vectors.json")
        for c in try cases(file, "resolve") {
            let r = try call(uiKeymap, ["registry": file["registry"], "diff": c["diff"], "surfaces": c["surfaces"],
                                        "context": c["context"], "event": c["event"]])
            expect(r, ["action": r["action"], "conflict": r["conflict"]].compactMapValues { $0 }, c["expect"], name(c))
        }
    }

    func testHistory() throws {
        for c in try cases(load("history-vectors.json")) {
            let r = try call(uiHistory, ["capacity": c["capacity"], "ops": c["ops"]])
            expect(r, ["steps": r["steps"], "cursor": r["cursor"]].compactMapValues { $0 }, c["expect"], name(c))
        }
    }

    func testProperty() throws {
        let file = try load("property-vectors.json")
        let descriptors = try XCTUnwrap(file["descriptors"] as? [String: Object])
        for c in try cases(file) {
            let desc = try XCTUnwrap(c["desc"] as? String)
            var described: Object = ["name": desc]
            described.merge(try XCTUnwrap(descriptors[desc])) { _, new in new }
            let r = try call(uiProp, ["desc": described, "op": c["op"], "input": c["input"]])
            if c["op"] as? String == "parse" {
                let want = try XCTUnwrap(c["expect"] as? Object)
                if want["ok"] as? Bool == true {
                    expect(r, r["result"], want["value"], name(c))
                } else {
                    XCTAssertEqual(r["ok"] as? Bool, false, "\(name(c)): \(r)")
                }
            } else {
                expect(r, r["result"], c["expect"], name(c))
            }
        }
    }

    func testPanel() throws {
        let file = try load("panel-vectors.json")
        for c in try cases(file, "validate") {
            let r = try call(uiValidate, ["input": c["input"], "registry": file["registry"], "standard": file["standard"]])
            expect(r, ["layout": r["layout"], "issues": r["issues"]].compactMapValues { $0 }, c["expect"], name(c))
        }
    }

    func testVersion() throws {
        let r = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(uiVersion().utf8)) as? Object)
        XCTAssertEqual(r["ok"] as? Bool, true)
        XCTAssertFalse((r["version"] as? String ?? "").isEmpty)
    }
}
