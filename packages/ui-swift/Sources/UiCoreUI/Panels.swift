// Panel kinds: what an app plugs into the layout. The base never knows an app's panels by name.
import SwiftUI

public struct UiPanelContext: Sendable {
    public let kind: String
    public let area: String
    public let tabID: String
}

/// A button a panel shows at the right of its tab row (Fit view, Add, …). Greyed with a reason when it cannot run.
public struct UiPanelAction: Identifiable {
    public let id: String
    public let icon: String
    public let titleJa: String
    public let titleEn: String
    public var disabledReason: (ja: String, en: String)?
    public var pressed: Bool?
    public let run: () -> Void
    public init(id: String, icon: String, titleJa: String, titleEn: String,
                disabledReason: (ja: String, en: String)? = nil, pressed: Bool? = nil, run: @escaping () -> Void) {
        self.id = id; self.icon = icon; self.titleJa = titleJa; self.titleEn = titleEn
        self.disabledReason = disabledReason; self.pressed = pressed; self.run = run
    }
}

public struct UiPanelDefinition {
    public let kind: String
    public let titleJa: String
    public let titleEn: String
    public let minInstances: Int?
    public let maxInstances: Int?
    public let body: (UiPanelContext) -> AnyView
    public let actions: ((UiPanelContext) -> [UiPanelAction])?
    /// The app draws this kind itself (for example a video preview): the body stays empty and the app draws over the
    /// rectangle reported by `UiLayoutStore.selfDrawnRects` (kept up to date as splits, tabs and window size change).
    public let drawsItself: Bool

    public init(kind: String, titleJa: String? = nil, titleEn: String? = nil, minInstances: Int? = nil, maxInstances: Int? = nil,
                drawsItself: Bool = false,
                actions: ((UiPanelContext) -> [UiPanelAction])? = nil, body: @escaping (UiPanelContext) -> AnyView) {
        self.actions = actions
        self.drawsItself = drawsItself
        self.kind = kind
        self.titleJa = titleJa ?? titleEn ?? kind
        self.titleEn = titleEn ?? titleJa ?? kind
        self.minInstances = minInstances
        self.maxInstances = maxInstances
        self.body = body
    }
}

public final class UiPanelRegistry {
    public private(set) var definitions: [UiPanelDefinition] = []
    public init(_ definitions: [UiPanelDefinition] = []) { self.definitions = definitions }
    public func register(_ definition: UiPanelDefinition) {
        definitions.removeAll { $0.kind == definition.kind }
        definitions.append(definition)
    }
    public func definition(for kind: String) -> UiPanelDefinition? { definitions.first { $0.kind == kind } }
    public var kinds: [String] { definitions.map(\.kind) }

    /// The registry as ui-core takes it: [{kind, minInstances?, maxInstances?}].
    var coreJSON: [[String: Any]] {
        definitions.map { def in
            var item: [String: Any] = ["kind": def.kind]
            if let n = def.minInstances { item["minInstances"] = n }
            if let n = def.maxInstances { item["maxInstances"] = n }
            return item
        }
    }
}
