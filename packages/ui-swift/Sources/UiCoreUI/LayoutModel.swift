// The layout tree (version 2) as Swift values. The JSON is exactly what ui-core takes and returns,
// so a layout can go to `uiLayoutOp` and come back without any translation.
import Foundation

public enum LayoutAxis: String, Codable, Equatable, Sendable {
    case h, v
}

public struct LayoutTab: Codable, Equatable, Hashable, Sendable {
    public var id: String
    public var kind: String
    public init(id: String, kind: String) { self.id = id; self.kind = kind }
}

public struct LayoutArea: Codable, Equatable, Sendable {
    public var tabs: [LayoutTab]
    public var active: Int
    public var collapsed: Bool
    public init(tabs: [LayoutTab], active: Int = 0, collapsed: Bool = false) {
        self.tabs = tabs; self.active = active; self.collapsed = collapsed
    }
    enum CodingKeys: String, CodingKey { case tabs, active, collapsed }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        tabs = try c.decode([LayoutTab].self, forKey: .tabs)
        active = try c.decodeIfPresent(Int.self, forKey: .active) ?? 0
        collapsed = try c.decodeIfPresent(Bool.self, forKey: .collapsed) ?? false
    }
}

public indirect enum LayoutNode: Equatable, Sendable {
    case split(axis: LayoutAxis, ratio: Double, a: LayoutNode, b: LayoutNode)
    case area(LayoutArea)
}

extension LayoutNode: Codable {
    enum CodingKeys: String, CodingKey { case axis, ratio, a, b }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if c.contains(.axis) {
            self = .split(
                axis: try c.decode(LayoutAxis.self, forKey: .axis),
                ratio: try c.decode(Double.self, forKey: .ratio),
                a: try c.decode(LayoutNode.self, forKey: .a),
                b: try c.decode(LayoutNode.self, forKey: .b))
        } else {
            self = .area(try LayoutArea(from: decoder))
        }
    }
    public func encode(to encoder: Encoder) throws {
        switch self {
        case let .split(axis, ratio, a, b):
            var c = encoder.container(keyedBy: CodingKeys.self)
            try c.encode(axis, forKey: .axis)
            try c.encode(ratio, forKey: .ratio)
            try c.encode(a, forKey: .a)
            try c.encode(b, forKey: .b)
        case let .area(area):
            try area.encode(to: encoder)
        }
    }
}

public struct UiLayout: Codable, Equatable, Sendable {
    public var version: Int
    public var root: LayoutNode
    public init(version: Int = 2, root: LayoutNode) { self.version = version; self.root = root }
}

extension LayoutNode {
    /// The node at a path of "a" / "b" letters ("" is the root), or nil.
    public func node(at path: String) -> LayoutNode? {
        var node = self
        for step in path {
            guard case let .split(_, _, a, b) = node else { return nil }
            node = step == "a" ? a : b
        }
        return node
    }

    /// Paths of all areas, left to right.
    public func areaPaths(_ prefix: String = "") -> [String] {
        switch self {
        case .area: return [prefix]
        case let .split(_, _, a, b): return a.areaPaths(prefix + "a") + b.areaPaths(prefix + "b")
        }
    }
}
