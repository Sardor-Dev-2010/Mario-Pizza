#!/usr/bin/env bash
# Download the InsightFace buffalo_s ONNX models used by the open-source face
# adapter. Run once per checkout; the files live in backend/face_models/ and are
# not committed (see .gitignore).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TARGET="$ROOT/backend/face_models"
URL="${FACE_OSS_MODELS_URL:-https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_s.zip}"

mkdir -p "$TARGET"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "downloading $URL"
curl -fsSL "$URL" -o "$tmp/buffalo_s.zip"
unzip -oq "$tmp/buffalo_s.zip" -d "$tmp"
mkdir -p "$TARGET/models/buffalo_s"
cp "$tmp"/*.onnx "$TARGET/models/buffalo_s/" 2>/dev/null || cp "$tmp"/buffalo_s/*.onnx "$TARGET/models/buffalo_s/"
echo "models installed in $TARGET/models/buffalo_s:"
ls -la "$TARGET/models/buffalo_s"
