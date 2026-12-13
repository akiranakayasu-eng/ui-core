// The look. The values are the same tokens as ui-web's `--uw-*` (docs/spec/tokens.md); an app overrides them by
// passing its own UiTheme, never by editing this file.
import SwiftUI

public enum UiLang: String, Sendable {
    case en, ja, both
    func text(_ ja: String, _ en: String) -> String {
        switch self {
        case .en: return en
        case .ja: return ja
        case .both: return "\(ja) / \(en)"
        }
    }
}

public struct UiTheme: Sendable {
    public var background: Color
    public var surface: Color
    public var toolbar: Color
    public var border: Color
    public var borderStrong: Color
    public var text: Color
    public var textDim: Color
    public var hover: Color
    public var accent: Color
    public var accentSoft: Color
    public var activeText: Color
    public var focus: Color
    public var close: Color
    public var space1: CGFloat = 4, space2: CGFloat = 8, space3: CGFloat = 12, space4: CGFloat = 16
    public var radius: CGFloat = 6
    public var headerHeight: CGFloat = 30
    public var divider: CGFloat = 6
    public var minAreaSize: CGFloat = 60
    public var font: Font = .system(size: 13)
    public var fontSmall: Font = .system(size: 11)
    public var borderWidth: CGFloat = 1

    private static func rgb(_ hex: UInt32) -> Color {
        Color(red: Double((hex >> 16) & 0xff) / 255, green: Double((hex >> 8) & 0xff) / 255, blue: Double(hex & 0xff) / 255)
    }

    public static let light = UiTheme(
        background: rgb(0xe9ebef), surface: rgb(0xffffff), toolbar: rgb(0xf1f2f5), border: rgb(0xd3d7de), borderStrong: rgb(0xaab1bd),
        text: rgb(0x1c2027), textDim: rgb(0x5d6573), hover: rgb(0xe4e7ec), accent: rgb(0x1f6feb), accentSoft: rgb(0xdbe8fd),
        activeText: rgb(0x0f3f8f), focus: rgb(0x1f6feb), close: rgb(0xb3382a))

    public static let dark = UiTheme(
        background: rgb(0x16171a), surface: rgb(0x212327), toolbar: rgb(0x2a2c31), border: rgb(0x393c43), borderStrong: rgb(0x565a64),
        text: rgb(0xe7e9ed), textDim: rgb(0x9ba2ad), hover: rgb(0x34373d), accent: rgb(0x5aa2ff), accentSoft: rgb(0x26364d),
        activeText: rgb(0xcfe2ff), focus: rgb(0x7db4ff), close: rgb(0xff9a8c))

    /// High contrast (the same values as ui-web's `contrast` / `contrast-light` themes).
    public static let contrastDark = UiTheme(
        background: rgb(0x000000), surface: rgb(0x000000), toolbar: rgb(0x0a0a0a), border: rgb(0xffffff), borderStrong: rgb(0xffffff),
        text: rgb(0xffffff), textDim: rgb(0xe0e0e0), hover: rgb(0x2b2b2b), accent: rgb(0x5fd0ff), accentSoft: rgb(0x00334d),
        activeText: rgb(0xffffff), focus: rgb(0xffe14d), close: rgb(0xff8f85), borderWidth: 2)

    public static let contrastLight = UiTheme(
        background: rgb(0xffffff), surface: rgb(0xffffff), toolbar: rgb(0xf5f5f5), border: rgb(0x000000), borderStrong: rgb(0x000000),
        text: rgb(0x000000), textDim: rgb(0x1f1f1f), hover: rgb(0xe0e0e0), accent: rgb(0x00408c), accentSoft: rgb(0xcfe3ff),
        activeText: rgb(0x000000), focus: rgb(0x7a3d00), close: rgb(0x8a0000), borderWidth: 2)

    public enum Density: Sendable { case compact, standard, roomy }

    /// The same colours with the header height, spacing and type of a density (compact 26 / standard 30 / roomy 38 points).
    public func density(_ d: Density) -> UiTheme {
        var t = self
        switch d {
        case .compact: t.headerHeight = 26; t.space1 = 2; t.space2 = 6; t.font = .system(size: 12)
        case .standard: break
        case .roomy: t.headerHeight = 38; t.space1 = 6; t.space2 = 12; t.font = .system(size: 14)
        }
        return t
    }

    public static func standard(_ scheme: ColorScheme) -> UiTheme { scheme == .dark ? .dark : .light }
}
