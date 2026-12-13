import assert from 'node:assert/strict';
import { searchCommands } from './palette.js';
import { snapRatio } from './render.js';
import { createAutosave } from './presets.js';
const cmds = [
  { id: 'layout.area.maximize', label: 'Maximize area (toggle)', hint: 'Layout' },
  { id: 'edit.undo', label: 'Undo', hint: 'Edit' },
  { id: 'scene.object.add', label: 'Add object', hint: 'Scene' },
];
assert.equal(searchCommands(cmds, '').length, 3, 'an empty query lists everything');
assert.deepEqual(searchCommands(cmds, 'maxi').map((c) => c.id), ['layout.area.maximize']);
assert.deepEqual(searchCommands(cmds, 'ADD obj').map((c) => c.id), ['scene.object.add'], 'case-insensitive, every term must match');
assert.deepEqual(searchCommands(cmds, 'scene').map((c) => c.id), ['scene.object.add'], 'ids and hints are searched');
assert.equal(searchCommands(cmds, 'zzz').length, 0);
assert.equal(searchCommands(cmds, 'u')[0].id, 'edit.undo', 'a label that starts with the term comes first');
assert.equal(snapRatio(0.34), 1 / 3); assert.equal(snapRatio(0.49), 0.5); assert.equal(snapRatio(0.4), 0.4, 'far from every round split: unchanged');
assert.equal(snapRatio(0.74), 0.75);
const m = new Map(); const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
const a = createAutosave({ storage: st, key: 'k' });
assert.equal(a.load(), null); a.save({ version: 2, x: 1 }); assert.deepEqual(a.load(), { version: 2, x: 1 });
m.set('k', '{{'); assert.equal(a.load(), null, 'unreadable storage gives null, never throws');
assert.equal(createAutosave({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } }).load(), null);
console.log('ui-web palette/snap/autosave: ok');
