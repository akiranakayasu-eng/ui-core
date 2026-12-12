// Renderer behaviour with a tiny fake DOM and a stub core (no browser, no wasm): node packages/ui-web/test-render.mjs
import assert from 'node:assert/strict';
import { createRenderer } from './render.js';
function fakeDoc() {
  const doc = {};
  const mk = (tag) => { const e = { tag, children: [], dataset: {}, style: {}, ownerDocument: doc, className: '', _t: '',
    append(...c) { this.children.push(...c); }, setPointerCapture() {}, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(e, 'textContent', { get() { return this._t; }, set(v) { this._t = v; if (v === '') this.children = []; } }); return e; };
  doc.createElement = mk; return doc;
}
const doc = fakeDoc();
const root = doc.createElement('div');
let mounts = 0, disposes = 0;
const panels = new Map([['main', { title: 'Main', mount() { mounts++; return () => { disposes++; }; } }], ['log', { title: 'Log', mount() { mounts++; return () => { disposes++; }; } }]]);
const l0 = { version: 1, root: { axis: 'h', ratio: 0.5, a: { tabs: ['main'], active: 0, collapsed: false }, b: { tabs: ['log', 'main'], active: 0, collapsed: false } } };
const core = { kinds: (reg) => reg.map((d) => d.kind),
  layoutOp: ({ layout, op }) => { const n = structuredClone(layout);
    if (op.type === 'resize') { n.root.ratio = op.ratio; return n; }
    if (op.type === 'activate') { n.root.b.active = op.index; return n; }
    if (op.type === 'close') return { version: 1, root: n.root.a };
    return null; } };
const r = createRenderer({ core, registry: [{ kind: 'main' }, { kind: 'log' }], panels, root, layout: l0 });
assert.equal(mounts, 2, 'the visible panels are mounted once');
const findAll = (n, f, out = []) => { if (f(n)) out.push(n); (n.children || []).forEach((c) => findAll(c, f, out)); return out; };
const tabs = () => findAll(root, (n) => /^uw-tab( |$)/.test(n.className));
tabs()[2].onclick(); // second tab of area b (log -> main)
assert.equal(mounts, 3, 'activating a tab mounts only the newly shown panel');
assert.equal(disposes, 0, 'nothing is disposed by a tab switch');
tabs()[1].onclick(); // back to log: its content is reused
assert.equal(mounts, 3, 'switching back reuses the mounted content (view state kept)');
const before = mounts;
r.setLayout({ ...l0, root: { ...l0.root, ratio: 0.3 } });
assert.equal(mounts, before, 'a resize does not remount any panel');
findAll(root, (n) => n.className === 'uw-close')[1].onclick(); // close area b
assert.ok(disposes >= 1, 'panels of a closed area are disposed');
r.destroy();
console.log('ui-web render: ok');
