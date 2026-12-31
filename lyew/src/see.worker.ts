import * as ort from 'onnxruntime-web/wasm';
let s: ort.InferenceSession | null = null;
onmessage = async ({ data }: MessageEvent) => {
  try {
    if (data.model) {
      ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = data.wasm; ort.env.logLevel = 'error';
      s = await ort.InferenceSession.create(new Uint8Array(data.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      postMessage({ id: data.id }); return;
    }
    const x = new ort.Tensor('float32', data.x, [1, 3, 224, 224]), r = await s!.run({ pixel_values: x }, ['pooler_output']);
    postMessage({ id: data.id, out: new Float32Array(r.pooler_output.data as Float32Array) });
  } catch (e) { postMessage({ id: data.id, err: String(e) }) }
};
