#!/bin/sh
# Downloads the ocrs text models the app bundles (about 12 MB). They are not
# kept in git. Source: the ocrs crate's examples/download-models.sh.
set -eu
dir="$(dirname "$0")/../src-tauri/resources/models"
mkdir -p "$dir"
for model in text-detection text-recognition; do
  if [ ! -s "$dir/$model.onnx" ]; then
    curl -fsSL "https://ocrs-models.s3-accelerate.amazonaws.com/$model.onnx" -o "$dir/$model.onnx"
  fi
done
ls -l "$dir"
