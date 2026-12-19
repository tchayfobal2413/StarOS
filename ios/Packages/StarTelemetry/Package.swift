// swift-tools-version:6.1
// StarTelemetry: client of Star Citizen's local Game Telemetry API (gRPC).
// Unofficial and independent project, not affiliated with Cloud Imperium Games.

import PackageDescription

let package = Package(
    name: "StarTelemetry",
    platforms: [
        .iOS(.v18),
        .macOS(.v15),
    ],
    products: [
        .library(name: "StarTelemetry", targets: ["StarTelemetry"]),
        .executable(name: "telemetry-probe", targets: ["telemetry-probe"]),
    ],
    dependencies: [
        .package(url: "https://github.com/grpc/grpc-swift-2.git", from: "2.4.0"),
        .package(url: "https://github.com/grpc/grpc-swift-nio-transport.git", from: "2.13.0"),
        .package(url: "https://github.com/grpc/grpc-swift-protobuf.git", from: "2.5.0"),
        .package(url: "https://github.com/apple/swift-protobuf.git", from: "1.44.0"),
    ],
    targets: [
        // Code generated from the official .proto files (see proto/ and ../../scripts/generate-proto.sh).
        .target(
            name: "StarTelemetryProto",
            dependencies: [
                .product(name: "GRPCCore", package: "grpc-swift-2"),
                .product(name: "GRPCProtobuf", package: "grpc-swift-protobuf"),
                .product(name: "SwiftProtobuf", package: "swift-protobuf"),
            ]
        ),
        // Hand-written client, app-facing models, action catalog and mock data source.
        .target(
            name: "StarTelemetry",
            dependencies: [
                "StarTelemetryProto",
                .product(name: "GRPCCore", package: "grpc-swift-2"),
                .product(name: "GRPCNIOTransportHTTP2", package: "grpc-swift-nio-transport"),
                .product(name: "GRPCProtobuf", package: "grpc-swift-protobuf"),
            ]
        ),
        // Command-line probe to test the connection from a Mac before using the iPad app.
        .executableTarget(
            name: "telemetry-probe",
            dependencies: ["StarTelemetry"]
        ),
        .testTarget(
            name: "StarTelemetryTests",
            dependencies: ["StarTelemetry", "StarTelemetryProto"]
        ),
    ]
)
