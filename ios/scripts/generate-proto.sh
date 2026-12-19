#!/bin/bash
# Regenerates the Swift code of the telemetry schema after a game patch.
#
# 1. Copy the new .proto files from the matching Star Citizen SDK release
#    (https://github.com/cig-oss/starcitizen-sdk, crates/sc-telemetry-proto/proto/)
#    into ios/Packages/StarTelemetry/proto/, or pass the SDK folder:
#       ios/scripts/generate-proto.sh ~/src/starcitizen-sdk
# 2. Needs: brew install protobuf swift-protobuf protoc-gen-grpc-swift
set -euo pipefail

PKG="$(cd "$(dirname "$0")/../Packages/StarTelemetry" && pwd)"
OUT="$PKG/Sources/StarTelemetryProto"

if [[ $# -ge 1 ]]; then
  SDK="$1"
  cp "$SDK"/crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/*.proto "$PKG/proto/sc/game/telemetry/v1/"
  cp "$SDK/LICENSE" "$PKG/proto/LICENSE-StarCitizen-SDK.txt"
  cp "$SDK/SDK_VERSION.md" "$PKG/proto/SDK_VERSION.md"
  echo "Schemas copied from $SDK"
fi

GRPC_PLUGIN="$(command -v protoc-gen-grpc-swift-2 || command -v protoc-gen-grpc-swift || true)"
if [[ -z "$GRPC_PLUGIN" ]] || ! command -v protoc >/dev/null || ! command -v protoc-gen-swift >/dev/null; then
  echo "Missing tools. Install them with: brew install protobuf swift-protobuf protoc-gen-grpc-swift" >&2
  exit 1
fi

rm -f "$OUT"/*.swift
protoc -I "$PKG/proto" \
  --plugin=protoc-gen-grpc-swift="$GRPC_PLUGIN" \
  --swift_out="$OUT" --swift_opt=Visibility=Public,FileNaming=PathToUnderscores \
  --grpc-swift_out="$OUT" --grpc-swift_opt=Visibility=Public,Server=false,FileNaming=PathToUnderscores \
  sc/game/telemetry/v1/api.proto sc/game/telemetry/v1/types.proto
# types.proto has no service: its gRPC file is empty.
rm -f "$OUT/sc_game_telemetry_v1_types.grpc.swift"
echo "Generated:"; ls "$OUT"
echo "Then fix TelemetryMapping.swift if fields changed, and run: cd ios/Packages/StarTelemetry && swift test"
