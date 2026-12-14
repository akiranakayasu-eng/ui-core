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
    /// A button's face: lighter than the header or menu it sits on, so it reads as a button.
    public var buttonFill: Color
    /// Text on a solid accent fill (a toggle that is on).
    public var onAccent: Color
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
        background: rgb(0xe9ebef), surface: rgb(0xffffff), toolbar: rgb(0xf1f2f5), buttonFill: rgb(0xffffff), onAccent: rgb(0xffffff), border: rgb(0xd3d7de), borderStrong: rgb(0xaab1bd),
        text: rgb(0x1c2027), textDim: rgb(0x5d6573), hover: rgb(0xe4e7ec), accent: rgb(0x1f6feb), accentSoft: rgb(0xdbe8fd),
        activeText: rgb(0x0f3f8f), focus: rgb(0x1f6feb), close: rgb(0xb3382a))

    public static let dark = UiTheme(
        background: rgb(0x16171a), surface: rgb(0x212327), toolbar: rgb(0x2a2c31), buttonFill: rgb(0x31343a), onAccent: rgb(0x0b1220), border: rgb(0x393c43), borderStrong: rgb(0x565a64),
        text: rgb(0xe7e9ed), textDim: rgb(0x9ba2ad), hover: rgb(0x34373d), accent: rgb(0x5aa2ff), accentSoft: rgb(0x26364d),
        activeText: rgb(0xcfe2ff), focus: rgb(0x7db4ff), close: rgb(0xff9a8c))

    /// High contrast (the same values as ui-web's `contrast` / `contrast-light` themes).
    public static let contrastDark = UiTheme(
        background: rgb(0x000000), surface: rgb(0x000000), toolbar: rgb(0x0a0a0a), buttonFill: rgb(0x1f1f1f), onAccent: rgb(0x000000), border: rgb(0xffffff), borderStrong: rgb(0xffffff),
        text: rgb(0xffffff), textDim: rgb(0xe0e0e0), hover: rgb(0x2b2b2b), accent: rgb(0x5fd0ff), accentSoft: rgb(0x00334d),
        activeText: rgb(0xffffff), focus: rgb(0xffe14d), close: rgb(0xff8f85), borderWidth: 2)

    public static let contrastLight = UiTheme(
        background: rgb(0xffffff), surface: rgb(0xffffff), toolbar: rgb(0xf5f5f5), buttonFill: rgb(0xffffff), onAccent: rgb(0xffffff), border: rgb(0x000000), borderStrong: rgb(0x000000),
        text: rgb(0x000000), textDim: rgb(0x1f1f1f), hover: rgb(0xe0e0e0), accent: rgb(0x00408c), accentSoft: rgb(0xcfe3ff),
        activeText: rgb(0x000000), focus: rgb(0x7a3d00), close: rgb(0x8a0000), borderWidth: 2)


    /// A flat neutral-grey look in the style of Blender: dim grey panels on a darker gap, thin grey outlines, 5 pt corners,
    /// and one solid accent for the chosen tab or row (dark text on it). The app passes its own accent
    /// (for example orange, or green for a master); nothing about the app lives here.
    public static func neutralGrey(dark isDark: Bool, accent: UInt32 = 0xe87d0d) -> UiTheme {
        var t: UiTheme = isDark ? .dark : .light
        if isDark {
            t.background = rgb(0x161616); t.surface = rgb(0x303030); t.toolbar = rgb(0x3d3d3d); t.buttonFill = rgb(0x545454)
            t.border = rgb(0x424242); t.borderStrong = rgb(0x6b6b6b); t.hover = rgb(0x545454)
            t.text = rgb(0xe6e6e6); t.textDim = rgb(0xa8a8a8); t.activeText = rgb(0x111111)
        } else {
            t.background = rgb(0x9a9a9a); t.surface = rgb(0xd6d6d6); t.toolbar = rgb(0xc6c6c6); t.buttonFill = rgb(0xf2f2f2)
            t.border = rgb(0xb0b0b0); t.borderStrong = rgb(0x7a7a7a); t.hover = rgb(0xf2f2f2)
            t.text = rgb(0x1a1a1a); t.textDim = rgb(0x555555); t.activeText = rgb(0x111111)
        }
        t.accent = rgb(accent); t.onAccent = rgb(0x111111); t.accentSoft = rgb(accent); t.focus = rgb(accent)
        t.radius = 5
        return t
    }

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

/// The look of a panel button: an outlined face lighter than its surroundings, at least 24 pt square, with a
/// visible change on hover and on press. `selected` shows the accent (for a toggle that is on).
public struct UiButtonStyle: ButtonStyle {
    public var theme: UiTheme
    public var selected: Bool
    public init(theme: UiTheme, selected: Bool = false) { self.theme = theme; self.selected = selected }
    public func makeBody(configuration: Configuration) -> some View {
        UiButtonBody(configuration: configuration, theme: theme, selected: selected)
    }
}

private struct UiButtonBody: View {
    let configuration: ButtonStyle.Configuration
    let theme: UiTheme
    let selected: Bool
    @Environment(\.isEnabled) private var enabled
    @State private var hovering = false
    var body: some View {
        let fill: Color = configuration.isPressed ? theme.hover.opacity(0.9) : (selected ? theme.accentSoft : (hovering ? theme.hover : theme.buttonFill))
        configuration.label
            .padding(.horizontal, 4)
            .frame(minWidth: 24, minHeight: 24)
            .background(fill)
            .overlay(RoundedRectangle(cornerRadius: theme.radius / 2).stroke(hovering || selected ? theme.accent : theme.borderStrong, lineWidth: theme.borderWidth))
            .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
            .offset(y: configuration.isPressed ? 1 : 0)
            .opacity(enabled ? 1 : 0.55)
            .onHover { hovering = $0 }
    }
}

/// A toggle (rule BTN2): flat when off; accent fill, a lit dot and `onAccent` text when on.
public struct UiToggleStyle: ButtonStyle {
    public var theme: UiTheme
    public var isOn: Bool
    public init(theme: UiTheme, isOn: Bool) { self.theme = theme; self.isOn = isOn }
    public func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 4) {
            Circle().fill(isOn ? theme.onAccent : Color.clear)
                .overlay(Circle().stroke(isOn ? theme.onAccent : theme.text, lineWidth: 1)).frame(width: 8, height: 8)
            configuration.label
        }
        .padding(.horizontal, 8).frame(minHeight: 24)
        .foregroundColor(isOn ? theme.onAccent : theme.text)
        .background(isOn ? theme.accent : (configuration.isPressed ? theme.hover : Color.clear))
        .overlay(RoundedRectangle(cornerRadius: theme.radius / 2).stroke(isOn ? theme.accent : theme.borderStrong, lineWidth: theme.borderWidth))
        .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
        .accessibilityAddTraits(isOn ? [.isSelected] : [])
    }
}

/// A choice of three or more (rule BTN2): raised, shows the current choice and a ▾ tab. A tap steps to the next choice;
/// holding (0.45 s) or ⌥↓ opens the list to pick directly.
public struct UiChoiceButton<Value: Hashable>: View {
    public var theme: UiTheme
    public var options: [(value: Value, label: String)]
    @Binding public var value: Value
    @State private var open = false
    @State private var hovering = false
    public init(theme: UiTheme, options: [(value: Value, label: String)], value: Binding<Value>) {
        self.theme = theme; self.options = options; self._value = value
    }
    private var index: Int { options.firstIndex { $0.value == value } ?? 0 }
    /// The choice after stepping `dir` from `current`, wrapping at both ends (nil when there are no options).
    public static func step(_ options: [(value: Value, label: String)], from current: Value, _ dir: Int) -> Value? {
        guard !options.isEmpty else { return nil }
        let i = options.firstIndex { $0.value == current } ?? 0
        return options[(i + dir + options.count) % options.count].value
    }
    public var body: some View {
        HStack(spacing: 0) {
            Text(options.indices.contains(index) ? options[index].label : "").padding(.horizontal, 8)
            Text("▾").font(.system(size: 9)).padding(.horizontal, 4).frame(maxHeight: .infinity)
                .overlay(Rectangle().fill(theme.borderStrong).frame(width: theme.borderWidth), alignment: .leading)
        }
        .frame(minHeight: 24)
        .foregroundColor(theme.text)
        .background(hovering ? theme.hover : theme.buttonFill)
        .overlay(RoundedRectangle(cornerRadius: theme.radius / 2).stroke(hovering ? theme.accent : theme.borderStrong, lineWidth: theme.borderWidth))
        .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
        .shadow(color: theme.borderStrong.opacity(0.6), radius: 0, x: 0, y: 1)
        .onHover { hovering = $0 }
        .contentShape(Rectangle())
        .onTapGesture { if let v = Self.step(options, from: value, 1) { value = v } }
        .onLongPressGesture(minimumDuration: 0.45) { open = true }
        .popover(isPresented: $open, arrowEdge: .bottom) {
            VStack(alignment: .leading, spacing: 2) {
                ForEach(options.indices, id: \.self) { i in
                    Button(action: { value = options[i].value; open = false }) {
                        HStack(spacing: 6) {
                            Text(options[i].value == value ? "✓" : "").frame(width: 12)
                            Text(options[i].label)
                            Spacer(minLength: 0)
                        }
                        .padding(.horizontal, 8).frame(minHeight: 24)
                        .foregroundColor(options[i].value == value ? theme.onAccent : theme.text)
                        .background(options[i].value == value ? theme.accent : Color.clear)
                        .clipShape(RoundedRectangle(cornerRadius: theme.radius / 2))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(4)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(options.indices.contains(index) ? options[index].label : "")
        .accessibilityAddTraits(.isButton)
    }
}
