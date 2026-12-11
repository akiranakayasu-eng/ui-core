// Runs SyncPlayer's layout-vectors.json (op cases) through the wasm build. Usage: node scripts/wasm-vectors.mjs <ui_core_wasm.wasm>
import { readFileSync } from 'node:fs';
const wasm = (await WebAssembly.instantiate(readFileSync(process.argv[2]), {})).instance.exports;
const enc = new TextEncoder(), dec = new TextDecoder();
export function call(fn, obj) {
  const b = enc.encode(JSON.stringify(obj));
  const p = wasm.ui_alloc(b.length);
  new Uint8Array(wasm.memory.buffer, p, b.length).set(b);
  const r = wasm[fn](p, b.length);
  const n = new DataView(wasm.memory.buffer).getUint32(r, true);
  const out = JSON.parse(dec.decode(new Uint8Array(wasm.memory.buffer, r + 4, n)));
  wasm.ui_free(r, n + 4); wasm.ui_free(p, b.length);
  return out;
}
const same = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-9 : a && b && typeof a === 'object' && typeof b === 'object' ? Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])) : a === b;
const reg = ['preview','layers','screens','footage','properties','slice','seatMap','audio','debug','setup','guide'].map(k => k === 'preview' ? { kind: k, minInstances: 1, maxInstances: 1 } : { kind: k });
const v = JSON.parse(readFileSync(new URL('../vectors/layout-vectors.json', import.meta.url)));
let n = 0, bad = 0;
for (const c of v.cases) {
  if (!c.op) continue; n++;
  const r = call('ui_layout_op', { layout: c.input, registry: reg, op: c.op });
  if (!r.ok || !same(r.layout, c.expect)) { bad++; console.log('FAIL', c.name, JSON.stringify(r).slice(0, 200)); }
}
console.log(`${n - bad}/${n} layout op cases pass through wasm`);
console.log(JSON.stringify(call('ui_prop', { desc: { name: 'opacity', type: 'number', default: 1, min: 0, max: 1, unit: '%', scale: 100 }, op: 'parse', input: '50%' })));
process.exit(bad ? 1 : 0);
