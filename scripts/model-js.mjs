// Writes dist/engine/maia3-5m.fp16.js: the Maia model as a JavaScript module (base64), for hosts
// that will not serve .onnx files. The game tries the .onnx file first and falls back to this.
import { readFileSync, writeFileSync } from 'node:fs';
const src = new URL('../public/engine/maia3-5m.fp16.onnx', import.meta.url);
const out = new URL('../dist/engine/maia3-5m.fp16.js', import.meta.url);
const b64 = readFileSync(src).toString('base64');
writeFileSync(out, `// Maia-3 5M (CSSLab, AGPLv3; see COPYING-maia3.txt), base64-encoded ONNX.\nexport default "${b64}";\n`);
console.log(`wrote ${out.pathname} (${(b64.length / 1e6).toFixed(1)} MB)`);
