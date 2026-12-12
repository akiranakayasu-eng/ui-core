// Runs every shared vector file (layout, expr, keymap, history, property, panel) through the wasm build. Usage: node scripts/wasm-vectors.mjs <ui_core_wasm.wasm>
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
const rd = (f) => JSON.parse(readFileSync(new URL('../vectors/' + f, import.meta.url)));
const check = (label, name, got, want) => { n++; if (!got.ok || !same(got.r ?? got, want)) { bad++; console.log('FAIL', label, name, JSON.stringify(got).slice(0, 200)); } };
let ev = rd('expr-vectors.json');
for (const c of ev.cases) { const r = call('ui_expr', { expr: c.expr, context: c.context }); check('expr', c.name, { ok: r.ok, r: r.result }, c.expect); }
let kv = rd('keymap-vectors.json');
for (const c of kv.resolve) { const r = call('ui_keymap', { registry: kv.registry, diff: c.diff, surfaces: c.surfaces, context: c.context, event: c.event }); check('keymap', c.name, { ok: r.ok, r: { action: r.action, conflict: r.conflict } }, c.expect); }
let hv = rd('history-vectors.json');
for (const c of hv.cases) { const r = call('ui_history', { capacity: c.capacity, ops: c.ops }); check('history', c.name, { ok: r.ok, r: { steps: r.steps, cursor: r.cursor } }, c.expect); }
let pv = rd('property-vectors.json');
for (const c of pv.cases) {
  const r = call('ui_prop', { desc: { name: c.desc, ...pv.descriptors[c.desc] }, op: c.op, input: c.input });
  if (c.op === 'parse') { n++; const want = c.expect; const good = want.ok === true ? r.ok && same(r.result, want.value) : !r.ok; if (!good) { bad++; console.log('FAIL property', c.name, JSON.stringify(r)); } }
  else check('property', c.name, { ok: r.ok, r: r.result }, c.expect);
}
let nv = rd('panel-vectors.json');
for (const c of nv.validate) { const r = call('ui_validate', { input: c.input, registry: nv.registry, standard: nv.standard }); check('panel', c.name, { ok: r.ok, r: { layout: r.layout, issues: r.issues } }, c.expect); }
console.log(`${n - bad}/${n} vector cases pass through wasm (layout op, expr, keymap, history, property, panel)`);
process.exit(bad ? 1 : 0);
