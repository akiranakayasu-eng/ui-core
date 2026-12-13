import assert from 'node:assert/strict';
import { createPresets } from './presets.js';
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const std = { version: 2, root: { tabs: [{ id: 't1', kind: 'x' }], active: 0, collapsed: false } };
const other = { version: 2, root: { axis: 'h', ratio: 0.3, a: std.root, b: std.root } };
const st = mem();
let p = createPresets({ storage: st, standard: std });
assert.deepEqual(p.list().map((x) => x.id), ['standard']);
assert.equal(p.active(), 'standard');
const id = p.save('Edit', other);
assert.equal(p.active(), id);
assert.deepEqual(p.get(id), other);
const id2 = p.save('Edit', std);
assert.equal(p.list()[2].name, 'Edit 2', 'names stay unique');
assert.ok(p.rename(id2, 'Review'));
assert.ok(p.update(id2, other) && p.update(id, std));
assert.equal(p.update('standard', other), false, 'the standard preset cannot be overwritten');
assert.equal(p.remove('standard'), false);
// persists and reloads
p = createPresets({ storage: st, standard: std });
assert.deepEqual(p.list().map((x) => x.name).slice(1), ['Edit', 'Review']);
assert.equal(p.active(), id2);
// export / import round trip
const text = p.exportJson();
const q = createPresets({ storage: mem(), standard: std });
assert.equal(q.importJson(text), 2);
assert.deepEqual(q.list().map((x) => x.name).slice(1), ['Edit', 'Review']);
assert.equal(q.importJson(text), 2); assert.equal(q.list().length, 1 + 4, 'imported twice: names made unique');
assert.throws(() => q.importJson('{"a":1}'), /bad-file/);
assert.throws(() => q.importJson('nope'), /bad-file/);
// removing the active one falls back to standard; broken storage never throws
assert.ok(p.remove(id2)); assert.equal(p.active(), 'standard');
const bad = mem(); bad.setItem('uiweb.presets', '{{{'); assert.equal(createPresets({ storage: bad, standard: std }).list().length, 1);
// the stored copy is independent of later edits to the object that was saved
const o = structuredClone(other); const id3 = p.save('Copy', o); o.root.ratio = 0.9; assert.equal(p.get(id3).root.ratio, 0.3);
console.log('ui-web presets: ok');
