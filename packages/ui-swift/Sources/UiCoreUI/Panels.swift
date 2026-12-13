// Panel kinds: what an app plugs into the layout. The base never knows an app's panels by name.
import SwiftUI

public struct PanelContext: Sendable {
    public let kind: String
    public let area: String
    public let tabID: String
}

public struct PanelDefinition {
    public let kind: String
    public let titleJa: String
    public let titleEn: String
    public let minInstances: Int?
    public let maxInstances: Int?
    public let body: (PanelContext) -> AnyView

    public init(kind: String, titleJa: String? = nil, titleEn: String? = nil, minInstances: Int? = nil, maxInstances: Int? = nil,
                body: @escaping (PanelContext) -> AnyView) {
        self.kind = kind
        self.titleJa = titleJa ?? titleEn ?? kind
        self.titleEn = titleEn ?? titleJa ?? kind
        self.minInstances = minInstances
        self.maxInstances = maxInstances
        self.body = body
    }
}

public final class PanelRegistry {
    public private(set) var definitions: [PanelDefinition] = []
    public init(_ definitions: [PanelDefinition] = []) { self.definitions = definitions }
    public func register(_ definition: PanelDefinition) {
        definitions.removeAll { $0.kind == definition.kind }
        definitions.append(definition)
    }
    public func definition(for kind: String) -> PanelDefinition? { definitions.first { $0.kind == kind } }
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
