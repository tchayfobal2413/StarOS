# Telemetry schemas

These `.proto` files are unchanged copies from the
[Star Citizen SDK](https://github.com/cig-oss/starcitizen-sdk) (`crates/sc-telemetry-proto/proto/`),
version given in `SDK_VERSION.md`. They are distributed under the Star Citizen Developer Terms
and Licence, included in `LICENSE-StarCitizen-SDK.txt` (free, non-commercial Star Citizen projects only).

`Sources/StarTelemetryProto/` holds Swift code generated from them with `protoc`,
`protoc-gen-swift` and `protoc-gen-grpc-swift-2` (see `ios/scripts/generate-proto.sh`).
