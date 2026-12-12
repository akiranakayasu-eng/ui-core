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
const reg = ['viewer','stack','outputs','assets','properties','region','minimap','audio','debug','setup','guide'].map(k => k === 'viewer' ? { kind: k, minInstances: 1, maxInstances: 1 } : { kind: k });
const v = JSON.parse(readFileSync(new URL('../vectors/layout-vectors.json', import.meta.url)));
let n = 0, bad = 0;
for (const c of v.cases) {
  if (!c.op) continue; n++;
  const r = call('ui_layout_op', { layout: c.input, registry: reg, op: c.op });
  if (!r.ok || !same(r.layout, c.expect)) { bad++; console.log('FAIL', c.name, JSON.stringify(r).slice(0, 200)); }
}
const rd = (f) => JSON.parse(readFileSync(new URL('../vectors/' + f, import.meta.url)));
const check = (label, name, got, want) => { n++; if (!got.ok || !same('r' in got ? got.r : got, want)) { bad++; console.log('FAIL', label, name, JSON.stringify(got).slice(0, 200)); } };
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
for (const c of nv.validateCtx) { const r = call('ui_validate', { input: c.input, registry: nv.registry, standard: nv.standardV2, context: c.context }); check('panel-ctx', c.name, { ok: r.ok, r: { layout: r.layout, issues: r.issues } }, c.expect); }
const xv = rd('layout-extra-vectors.json');
for (const c of xv.cases) { const r = call('ui_layout_op', { layout: c.input, registry: xv.registry, op: c.op }); check('layout-extra', c.name, { ok: r.ok, r: r.layout }, c.expect); }
for (const c of xv.migrate) { const r = call('ui_migrate', { input: c.input }); check('migrate', c.name, { ok: true, r: r.ok ? { ok: true, layout: r.layout } : { ok: false, error: r.error } }, c.expect); }
for (const c of xv.errors) { const r = call('ui_layout_op', { layout: xv.cases[0].input, registry: xv.registry, op: c.op }); n++; if (r.ok) { bad++; console.log('FAIL errors', c.name, JSON.stringify(r).slice(0, 200)); } }
const v2v = rd('layout-v2-vectors.json');
for (const c of v2v.cases) { const r = call('ui_layout_op', { layout: c.input, registry: v2v.registry, op: c.op }); check('layout-v2', c.name, { ok: r.ok, r: r.layout }, c.expect); }
for (const c of v2v.validate) { const r = call('ui_validate', { input: c.input, registry: v2v.registry, standard: c.standard }); check('validate-v2', c.name, { ok: r.ok, r: { layout: r.layout, issues: r.issues } }, c.expect); }

// history with owners + operators (stateful history: ids come from ui_history_new)
const subset = (g, w) => Array.isArray(w) ? Array.isArray(g) && g.length === w.length && w.every((x, i) => subset(g[i], x)) : w && typeof w === 'object' ? g && typeof g === 'object' && Object.keys(w).every(k => subset(g[k], w[k])) : g === w;
const ov = rd('history-owner-vectors.json');
for (const c of ov.cases) {
  const hid = call('ui_history_new', { capacity: c.capacity }).id;
  for (const k of c.calls) {
    const req = JSON.parse(JSON.stringify(k.req), (_, x) => x === '$h' ? hid : x);
    if (k.fn !== 'operator_finish') req.id = hid; if (c.registry) req.registry = c.registry;
    const r = call(k.fn === 'operator_finish' ? 'ui_operator_finish' : 'ui_history_' + k.fn, req);
    n++; if (!subset(r, k.expect)) { bad++; console.log('FAIL history-owner', c.name, k.fn, JSON.stringify(r).slice(0, 200)); }
  }
  call('ui_history_free', { id: hid });
}
for (const a of ov.available) for (const k of a.cases) {
  const r = call('ui_operator_available', { registry: a.registry, context: a.context, menus: k.menus });
  n++; if (!subset(r, { ids: k.ids })) { bad++; console.log('FAIL operator-available', a.name, JSON.stringify(r)); }
}
const kd = call('ui_kinds', { registry: [{ kind: 'a' }, { kind: 'b', poll: 'off' }], context: { off: false } }); n++; if (JSON.stringify(kd.kinds) !== '["a"]') { bad++; console.log('FAIL kinds', JSON.stringify(kd)); }
console.log(`${n - bad}/${n} vector cases pass through wasm (layout op, expr, keymap, history, property, panel)`);
process.exit(bad ? 1 : 0);
