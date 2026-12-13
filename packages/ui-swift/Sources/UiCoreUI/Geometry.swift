// Where each area and divider of a layout is drawn: pure arithmetic, so a test can check it without a window.
// The shared rule (`vectors/layout-geometry-vectors.json`, see vectors/README.md): the areas and the
// dividers fill a width × height window with no gap and no overlap; each divider is `handle` thick and centred on the
// split's ratio (the two sides give up half of it each).
import CoreGraphics
import Foundation

public struct UiLayoutFrames: Equatable {
    /// Rectangle of each area, by path ("" is the root, then "a" / "b").
    public var areas: [String: CGRect] = [:]
    /// Rectangle of each split's divider, by the split's path.
    public var handles: [String: CGRect] = [:]
    /// Areas narrower or lower than `minSide`.
    public var tooSmall: [String] = []
}

public enum UiLayoutGeometry {
    public static let defaultMinSide: CGFloat = 120

    /// One split along a length: where the first part ends, how thick the divider is, how long the second part is.
    public static func splitParts(length: CGFloat, ratio: Double, handle: CGFloat) -> (first: CGFloat, thick: CGFloat, second: CGFloat) {
        let thick = min(max(handle, 0), length)
        let middle = min(max(length * CGFloat(ratio), thick / 2), length - thick / 2)
        return (middle - thick / 2, thick, length - middle - thick / 2)
    }

    /// Height of a node that is wholly folded (an area folded, or a vertical split whose parts are both folded), else nil.
    /// `fold` is the height of a folded area (its header plus border).
    public static func foldedHeight(_ n: UiLayoutNode, fold: CGFloat, handle: CGFloat) -> CGFloat? {
        switch n {
        case let .area(x): return x.collapsed ? fold : nil
        case let .split(axis, _, a, b):
            guard axis == .v, let ha = foldedHeight(a, fold: fold, handle: handle),
                  let hb = foldedHeight(b, fold: fold, handle: handle) else { return nil }
            return ha + hb + handle
        }
    }

    /// The parts of one split. Like `splitParts`, except that in a vertical split a folded part shrinks to `fold`
    /// (when `fold` is given) and the other part takes the rest.
    public static func parts(axis: UiLayoutAxis, ratio: Double, a: UiLayoutNode, b: UiLayoutNode, length: CGFloat,
                             handle: CGFloat, fold: CGFloat?) -> (first: CGFloat, thick: CGFloat, second: CGFloat) {
        let p = splitParts(length: length, ratio: ratio, handle: handle)
        guard axis == .v, let fold else { return p }
        if let fa = foldedHeight(a, fold: fold, handle: handle) {
            let first = min(fa, max(0, length - p.thick))
            return (first, p.thick, length - first - p.thick)
        }
        if let fb = foldedHeight(b, fold: fold, handle: handle) {
            let second = min(fb, max(0, length - p.thick))
            return (length - second - p.thick, p.thick, second)
        }
        return p
    }
}

extension UiLayout {
    public func frames(width: CGFloat, height: CGFloat, handle: CGFloat,
                       minSide: CGFloat = UiLayoutGeometry.defaultMinSide, fold: CGFloat? = nil) -> UiLayoutFrames {
        var out = UiLayoutFrames()
        func walk(_ node: UiLayoutNode, _ path: String, _ r: CGRect) {
            switch node {
            case .area:
                out.areas[path] = r
                if r.width < minSide || r.height < minSide { out.tooSmall.append(path) }
            case let .split(axis, ratio, a, b):
                let horizontal = axis == .h
                let p = UiLayoutGeometry.parts(axis: axis, ratio: ratio, a: a, b: b, length: horizontal ? r.width : r.height, handle: handle, fold: fold)
                func part(_ start: CGFloat, _ size: CGFloat) -> CGRect {
                    horizontal ? CGRect(x: r.minX + start, y: r.minY, width: size, height: r.height)
                               : CGRect(x: r.minX, y: r.minY + start, width: r.width, height: size)
                }
                out.handles[path] = part(p.first, p.thick)
                walk(a, path + "a", part(0, p.first))
                walk(b, path + "b", part(p.first + p.thick, p.second))
            }
        }
        walk(root, "", CGRect(x: 0, y: 0, width: max(width, 0), height: max(height, 0)))
        return out
    }
}
