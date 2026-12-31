#!/bin/sh
# Görsel model (SigLIP 2, Apache-2.0) + çalıştırıcı (ONNX Runtime Web, MIT) → public/model/ (8 MB'lık parçalar)
# Kullanım: tools/model.sh [vision_model_q4.onnx]   (verilmezse indirir)
set -e; cd "$(dirname "$0")/.."; M=${1:-/tmp/vision_q4.onnx}
[ -f "$M" ] || curl -fL -o "$M" https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/main/onnx/vision_model_q4.onnx
rm -f public/model/m* public/model/r*; mkdir -p public/model
split -b 8000000 -d -a 1 "$M" public/model/m
gzip -9nc ../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm > public/model/r0
node -e '
const fs=require("fs"),c=require("crypto"),d="public/model/",l=fs.readdirSync(d).filter(f=>/^[mr]\d$/.test(f)).sort();
const h=c.createHash("sha1");l.forEach(f=>h.update(fs.readFileSync(d+f)));
fs.writeFileSync("src/model.json",JSON.stringify({v:h.digest("hex").slice(0,10),parts:l.map(f=>[f,fs.statSync(d+f).size])}))'
cat src/model.json
