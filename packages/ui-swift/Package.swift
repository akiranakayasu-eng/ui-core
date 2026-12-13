// swift-tools-version: 5.9
// Run ./build.sh first: it creates UiCoreFFI.xcframework and Sources/UiCore/UiCore.swift.
import PackageDescription

let package = Package(
    name: "UiCore",
    platforms: [.macOS(.v13)],
    products: [
        .library(name: "UiCore", targets: ["UiCore"]),
        .library(name: "UiCoreUI", targets: ["UiCoreUI"]),
    ],
    targets: [
        .binaryTarget(name: "ui_core_uniffiFFI", path: "UiCoreFFI.xcframework"),
        .target(name: "UiCore", dependencies: ["ui_core_uniffiFFI"]),
        .target(name: "UiCoreUI", dependencies: ["UiCore"]),
        .testTarget(name: "UiCoreTests", dependencies: ["UiCore"]),
        .testTarget(name: "UiCoreUITests", dependencies: ["UiCoreUI", "UiCore"]),
    ]
)
