// Renderer behaviour with a tiny fake DOM and a stub core (no browser, no wasm): node packages/ui-web/test-render.mjs
import assert from 'node:assert/strict';
import { createRenderer, nodeAt, dropZone, clampRatio } from './render.js';

function fakeDoc() {
  const doc = {};
  const docListeners = new Map();
  doc.addEventListener = (type, fn) => docListeners.set(type, fn);
  doc.removeEventListener = (type) => docListeners.delete(type);
  doc.emit = (type, event) => docListeners.get(type)?.(event);
  doc.createElement = (tag) => {
    const listeners = new Map();
    return {
      tag, children: [], dataset: {}, style: {}, ownerDocument: doc, className: '', attributes: {},
      append(...children) { this.children.push(...children); },
      setAttribute(name, value) { this.attributes[name] = value; },
      focus() { doc.activeElement = this; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; },
      contains(node) { return this === node || this.children.some((child) => child.contains(node)); },
      setPointerCapture() {},
      addEventListener(type, fn) { listeners.set(type, fn); },
      removeEventListener(type) { listeners.delete(type); },
      emit(type, event = {}) { listeners.get(type)?.(event); },
      get textContent() { return this.text; },
      set textContent(value) { this.text = value; this.children = []; },
    };
  };
  return doc;
}

const doc = fakeDoc();
const root = doc.createElement('div');
let mounts = 0, disposes = 0;
const panels = new Map(['Main', 'Log', 'Tools'].map((title) => [title.toLowerCase(), {
  title,
  mount() { mounts++; return () => { disposes++; }; },
}]));
const area = (tabs, active = 0) => ({ tabs, active, collapsed: false });
const split = (a, b, axis = 'h') => ({ axis, ratio: 0.5, a, b });
const l0 = { version: 1, root: split(area(['main']), area(['log', 'main', 'tools'])) };
const calls = [], changes = [];
let respond;
const core = {
  kinds: () => ['main', 'log', 'tools'],
  canLayoutOp: ({ op }) => op.kind !== 'main' || op.type !== 'setKind',
  layoutOp({ layout, op }) {
    calls.push(op);
    const next = structuredClone(layout);
    if (respond) {
      const reply = respond;
      respond = undefined;
      return reply(next);
    }
    if (op.type === 'resize') nodeAt(next.root, op.split).ratio = op.ratio;
    else if (op.type === 'activate') nodeAt(next.root, op.area).active = op.index;
    else if (op.type === 'setCollapsed') nodeAt(next.root, op.area).collapsed = op.collapsed;
    else if (op.type === 'moveTab' || op.type === 'dropTab') { /* chained single-tab moves of a whole set */ }
    else assert.fail('Missing mock response for ' + op.type);
    return next;
  },
};

const extraCalls = [];
const r = createRenderer({
  core, registry: [...panels.keys()].map((kind) => ({ kind })), panels, root, layout: l0, lang: 'both',
  onChange: (layout, op) => changes.push({ layout, op }),
  extraItems: [{ id: 'reset', icon: '\u21ba', ja: '配置を最初に戻す', en: 'Reset layout', onSelect: (path) => { extraCalls.push(path); } }],
});
const find = (node, predicate) => {
  if (predicate(node)) return node;
  for (const child of node.children) {
    const found = find(child, predicate);
    if (found) return found;
  }
};
const byClass = (node, cls) => find(node, (n) => n.className.split(' ').includes(cls));
const pane = (path) => find(root, (n) => n.className === 'uw-area' && n.dataset.path === path);
const control = (path, cls) => byClass(pane(path), cls);
const tabs = (path) => control(path, 'uw-tab-list').children.filter((c) => c.className !== 'uw-fold');
function event(fields) {
  return {
    ...fields,
    preventDefault() { this.prevented = true; },
    stopPropagation() {},
  };
}
function lastOp(expected) {
  assert.deepEqual(calls.at(-1), expected);
  assert.deepEqual(changes.at(-1), { layout: r.layout, op: expected });
}
function select(path, cls, value) {
  const menu = control(path, cls);
  menu.value = value;
  menu.onchange();
  return menu;
}

assert.equal(mounts, 2, 'only visible panels are mounted initially');
const logBody = control('b', 'uw-body').children[0];
tabs('b')[1].onclick();
assert.equal(mounts, 3, 'activating a tab mounts only the newly shown panel');
assert.equal(disposes, 0);
assert.equal(doc.activeElement, tabs('b')[1]);
const left = event({ key: 'ArrowLeft' });
tabs('b')[1].onkeydown(left);
assert.ok(left.prevented);
lastOp({ type: 'activate', area: 'b', index: 0 });
assert.equal(doc.activeElement, tabs('b')[0], 'focus follows the redrawn active tab');
assert.equal(tabs('b')[0].attributes['aria-selected'], 'true');
assert.equal(tabs('b')[1].tabIndex, -1);
assert.equal(mounts, 3, 'switching back reuses the mounted panel');
assert.equal(logBody.style.display, '');

tabs('b')[0].onkeydown(event({ key: 'ArrowLeft' }));
assert.equal(doc.activeElement, tabs('b')[2], 'arrow navigation wraps within an area');
tabs('b')[2].onkeydown(event({ key: 'ArrowRight' }));
assert.equal(doc.activeElement, tabs('b')[0]);
const beforeDelete = calls.length;
for (const key of ['Delete', 'Backspace']) {
  const keypress = event({ key });
  tabs('b')[0].onkeydown(keypress);
  assert.equal(keypress.prevented, undefined);
}
assert.equal(calls.length, beforeDelete, 'closing uses the explicit button');

const divider = byClass(root, 'uw-divider');
const beforeResize = mounts;
divider.onpointerdown({ pointerId: 1 });
doc.emit('pointermove', { clientX: 30 });
assert.equal(r.layout, changes.at(-1).layout, 'the drag preview leaves the layout alone');
assert.equal(pane('a').style.flex, '0.3 1 0');
doc.emit('pointerup');
lastOp({ type: 'resize', split: '', ratio: 0.3 });
assert.equal(mounts, beforeResize, 'a divider drag does not remount panels');
assert.equal(disposes, 0);

const opsBefore = changes.length;
control('b', 'active').onclick({}); // 0.26.0: a click on the selected tab's title does not fold (a stray click closed panels)
await new Promise((r) => setTimeout(r, 300));
assert.equal(changes.length, opsBefore, 'clicking the selected tab title changes nothing');
assert.equal(control('b', 'uw-fold').textContent, '\u25be', 'the fold box shows ▾');
control('b', 'uw-fold').onclick({}); // the ▾ box folds its area
lastOp({ type: 'setCollapsed', area: 'b', collapsed: true });
assert.equal(control('b', 'uw-body').hidden, true);
assert.equal(control('b', 'uw-fold'), undefined, 'there is no fold button');
pane('b').emit('click', { target: { closest: () => null } }); // any click on a folded strip opens it again
lastOp({ type: 'setCollapsed', area: 'b', collapsed: false });
assert.equal(control('b', 'uw-body').hidden, false);
assert.equal(mounts, beforeResize, 'collapse and expand reuse panel content');

const dragData = { setData() {} };
const drag = (tab) => tab.ondragstart({ dataTransfer: dragData });
const drop = (target, clientX) => target.ondrop(event({ clientX }));
const firstTab = tabs('b')[0];
drag(firstTab);
const target = tabs('b')[2];
const over = event({ clientX: 80, dataTransfer: dragData });
target.ondragover(over);
assert.ok(over.prevented);
assert.equal(dragData.dropEffect, 'move');
assert.equal(target.dataset.drop, 'after');
respond = (next) => {
  next.root.b = area(['main', 'tools', 'log'], 2);
  return next;
};
drop(target, 80);
lastOp({ type: 'moveTab', from: 'b', tab: 0, to: 'b', index: 2 });
assert.equal(target.dataset.drop, undefined);
assert.equal(mounts, beforeResize, 'reordering reuses mounted panel content');

drag(tabs('b')[2]);
respond = (next) => {
  next.root.b = area(['log', 'main', 'tools']);
  return next;
};
drop(tabs('b')[0], 20);
lastOp({ type: 'moveTab', from: 'b', tab: 2, to: 'b', index: 0 });

const beforeCancel = calls.length;
drag(tabs('b')[0]);
drop(tabs('b')[0], 80);
const cancelled = tabs('b')[0];
drag(cancelled);
control('a', 'uw-tab-list').ondragover(event({ dataTransfer: dragData }));
cancelled.ondragend();
assert.equal(control('a', 'uw-tab-list').dataset.drop, undefined);
drop(control('a', 'uw-tab-list'), 100);
assert.equal(calls.length, beforeCancel, 'no-op and cancelled drops leave the layout alone');

drag(tabs('b')[1]);
respond = (next) => {
  next.root.a = area(['main', 'main'], 1);
  next.root.b = area(['log', 'tools']);
  return next;
};
drop(control('a', 'uw-tab-list'), 100);
lastOp({ type: 'moveTab', from: 'b', tab: 1, to: 'a', index: 1 });
assert.equal(control('a', 'uw-body').children.length, 1, 'duplicate kinds share the cached panel');
assert.equal(control('a', 'uw-body').children[0].style.display, '', 'the active duplicate stays visible');

const add = control('a', 'uw-add');
assert.equal(add.hidden, true, 'the panel list appears only after a direction is chosen');
assert.deepEqual(add.children.slice(1).map((entry) => entry.value), ['main', 'log', 'tools']);
assert.match(control('a', 'uw-split-h').title, /右にパネルを追加 \/ Add panel right/);
assert.match(control('a', 'uw-close').title, /このパネルを閉じる \/ Close this panel/);
control('a', 'uw-split-h').onclick();
assert.equal(add.hidden, false);
const beforeReject = r.layout, changeCount = changes.length;
respond = () => null;
assert.equal(select('a', 'uw-add', 'log').value, '');
assert.deepEqual(calls.at(-1), { type: 'split', area: 'a', axis: 'h', ratio: 0.5, kind: 'log' });
assert.equal(r.layout, beforeReject);
assert.equal(changes.length, changeCount, 'a rejected operation neither draws nor notifies');
assert.equal(control('a', 'uw-add'), add);

respond = (next) => {
  next.root.a = split(next.root.a, area(['tools']), 'v');
  return next;
};
control('a', 'uw-split-v').onclick();
select('a', 'uw-add', 'tools');
lastOp({ type: 'split', area: 'a', axis: 'v', ratio: 0.5, kind: 'tools' });
assert.equal(control('b', 'uw-join'), undefined, 'join is offered only for sibling areas');

{ // vertical divider: the pointer's Y decides the ratio, the same way X does for a horizontal one
  const vbar = find(root, (n) => n.className.split(' ').includes('uw-divider') && n.className.split(' ').includes('v'));
  assert.ok(vbar, 'the new vertical split has a vertical divider');
  const wrap = [...root.children].length && find(root, (n) => n.children.includes(vbar));
  const [top, bottom] = [wrap.children[0], wrap.children[2]];
  wrap.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 400 }); // tall enough that the 48px floors do not clamp
  vbar.onpointerdown({ pointerId: 2 });
  doc.emit('pointermove', { clientX: 0, clientY: 280 });
  assert.equal(top.style.flex, '0.7 1 0', 'dragging down gives the upper area more height');
  assert.equal(bottom.style.flex, '0.30000000000000004 1 0'.replace('0.30000000000000004', String(1 - 0.7)));
  doc.emit('pointermove', { clientX: 90, clientY: 80 });
  assert.equal(top.style.flex, '0.2 1 0', 'only Y matters for a vertical divider');
  respond = (next) => next;
  doc.emit('pointerup');
  lastOp({ type: 'resize', split: 'a', ratio: 0.2 });
}

respond = (next) => next;

respond = (next) => {
  [next.root.a.a, next.root.b] = [next.root.b, next.root.a.a];
  return next;
};
select('aa', 'uw-swap', 'b');
lastOp({ type: 'swap', a: 'aa', b: 'b' });

respond = (next) => {
  next.root.a = area(['log', 'tools', 'tools']);
  return next;
};
control('aa', 'uw-join').onclick();
lastOp({ type: 'join', keep: 'aa', remove: 'ab' });

{
  const menuA = byClass(pane('a'), 'uw-more'), menuB = byClass(pane('b'), 'uw-more');
  menuA.open = true; menuA.ontoggle();
  menuB.open = true; menuB.ontoggle();
  assert.equal(menuA.open, false, 'opening another menu closes the first');
  doc.emit('pointerdown', { target: { closest: () => null } });
  assert.equal(menuB.open, false, 'a click outside closes the menu');
  menuB.open = true;
  doc.emit('pointerdown', { target: { closest: () => menuB } });
  assert.equal(menuB.open, true, 'a click inside keeps it open');
  doc.emit('keydown', { key: 'Escape' });
  assert.equal(menuB.open, false, 'Esc closes the menu');
}
control('a', 'uw-extra-reset').onclick();
assert.deepEqual(extraCalls, ['a'], 'a host item gets the area path');
const beforeClose = disposes;
respond = (next) => ({ ...next, root: next.root.a });
control('b', 'uw-close').onclick();
lastOp({ type: 'close', area: 'b' });
assert.ok(disposes > beforeClose, 'panels of a closed area are disposed');
{ // header menu: panel type list, add on all four sides, split a tab out (the way back after a Join)
  r.setLayout(structuredClone(l0));
  const headerMenu = (path) => find(pane(path), (n) => n.className.split(' ').includes('uw-kind-btn'));
  assert.ok(headerMenu('a'), 'every area has a panel-type button in its header');
  const kindRows = (path) => pane(path) && [...(function* all(n) { yield n; for (const c of n.children) yield* all(c); })(pane(path))].filter((n) => n.className.split(' ').includes('uw-kindrow'));
  const rows = kindRows('a');
  assert.deepEqual(rows.map((x) => x.dataset.kind), ['main', 'log', 'tools'], 'one row per registered kind');
  assert.equal(kindRows('b').find((x) => x.dataset.kind === 'main').disabled, true, 'a kind the core would refuse is greyed out');
  respond = (next) => next;
  rows.find((x) => x.dataset.kind === 'tools').onclick();
  assert.deepEqual(calls.at(-1), { type: 'setKind', area: 'a', index: 0, kind: 'tools' }, 'the header list changes the kind in place');
  for (const [cls, op] of [['uw-split-h-before', { axis: 'h', side: 'before' }], ['uw-split-v-before', { axis: 'v', side: 'before' }]]) {
    control('a', cls).onclick();
    respond = (next) => next;
    select('a', 'uw-add', 'log');
    assert.deepEqual(calls.at(-1), { type: 'split', area: 'a', axis: op.axis, ratio: 0.5, kind: 'log', side: 'before' }, cls);
  }
  const out = control('b', 'uw-out-h');
  assert.ok(out, 'an area with several tabs offers "move this tab out"');
  respond = (next) => next;
  out.onclick();
  assert.deepEqual(calls.at(-1), { type: 'splitTab', area: 'b', index: 0, axis: 'h', ratio: 0.5 });
  respond = (next) => next;
  control('b', 'uw-out-v-before').onclick();
  assert.deepEqual(calls.at(-1), { type: 'splitTab', area: 'b', index: 0, axis: 'v', ratio: 0.5, side: 'before' });
}
{ // dropping a tab on an area edge / centre
  const rect = { left: 0, top: 0, width: 200, height: 110 }; // high enough that both sides of a top / bottom drop keep the 48px floor
  assert.deepEqual(['left', 'right', 'top', 'bottom', 'center'].map((z) => dropZone(rect, ...{ left: [10, 50], right: [190, 50], top: [100, 5], bottom: [100, 95], center: [100, 50] }[z])), ['left', 'right', 'top', 'bottom', 'center']);
  r.setLayout(structuredClone(l0));
  const from = tabs('b')[0];
  const box = pane('a');
  respond = (next) => next;
  box.getBoundingClientRect = () => rect;
  drag(from);
  box.ondragover(event({ clientX: 195, clientY: 50, dataTransfer: dragData }));
  assert.ok(find(box, (n) => n.className === 'uw-dropband'), 'a band shows where the tab would land');
  respond = (next) => next;
  box.ondrop(event({ clientX: 195, clientY: 50 }));
  assert.deepEqual(calls.at(-1), { type: 'dropTab', from: 'b', tab: 0, to: 'a', axis: 'h', ratio: 0.5 }, 'right edge = new area to the right');
  respond = (next) => next;
  drag(tabs('b')[0]);
  box.ondrop(event({ clientX: 100, clientY: 5 }));
  assert.deepEqual(calls.at(-1), { type: 'dropTab', from: 'b', tab: 0, to: 'a', axis: 'v', ratio: 0.5, side: 'before' }, 'top edge = new area above');
  { // an area too small for two panels is not an edge drop target (the Header is never squashed)
    const n = calls.length, small = box.getBoundingClientRect;
    box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 60 });
    drag(tabs('b')[0]);
    box.ondrop(event({ clientX: 100, clientY: 55 }));
    assert.equal(calls.length, n, 'no room for another area below: the drop does nothing');
    box.getBoundingClientRect = small;
  }
  respond = (next) => next;
  drag(tabs('b')[0]);
  box.ondrop(event({ clientX: 100, clientY: 50 }));
  assert.equal(calls.at(-1).type, 'moveTab', 'centre = the tab joins the area');
}
{ // double-click on a divider resets it to 0.5
  const moved = structuredClone(l0); moved.root.ratio = 0.8;
  r.setLayout(moved);
  respond = (next) => next;
  byClass(root, 'uw-divider').ondblclick();
  lastOp({ type: 'resize', split: '', ratio: 0.5 });
}
{ // the "add panel" icons fill the side where the new panel goes
  const dir = (cls) => control('a', cls).dataset.dir;
  assert.equal(dir('uw-split-h'), 'right');
  assert.equal(dir('uw-split-h-before'), 'left');
  assert.equal(dir('uw-split-v'), 'bottom');
  assert.equal(dir('uw-split-v-before'), 'top');
  assert.ok(control('a', 'uw-dirico-right') && control('a', 'uw-dirico-left') && control('a', 'uw-dirico-top') && control('a', 'uw-dirico-bottom'));
}
{ // click on the selected tab folds the area; another tab only selects; a double-click on the empty row does nothing
  r.setLayout(structuredClone(l0));
  const bar = find(pane('a'), (n) => n.className === 'uw-tabs');
  assert.equal(bar.ondblclick, undefined, 'no double-click fold on the tab row');
  respond = (next) => next;
  tabs('b')[1].onclick({});
  lastOp({ type: 'activate', area: 'b', index: 1 });
}
{ // the empty part of the tab row is NOT a drag handle (only tabs drag)
  r.setLayout(structuredClone(l0));
  for (const path of ['a', 'b']) {
    const bar = find(pane(path), (n) => n.className === 'uw-tabs');
    assert.ok(!bar.draggable && !bar.ondragstart, `the tab row of area ${path} does not start a drag`);
  }
  assert.ok(tabs('b')[0].draggable, 'a tab itself still drags');
}
{ // the outer edge of the window takes a dragged tab: a new area along the whole edge
  const { windowZone } = await import('./render.js');
  assert.equal(windowZone({ left: 0, top: 0, width: 400, height: 300 }, 5, 150), 'left');
  assert.equal(windowZone({ left: 0, top: 0, width: 400, height: 300 }, 200, 295), 'bottom');
  assert.equal(windowZone({ left: 0, top: 0, width: 400, height: 300 }, 200, 150), null);
  const l = structuredClone(l0);
  r.setLayout(l);
  root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 });
  drag(tabs('b')[0]);
  const n0 = calls.length;
  respond = (next) => next;
  root.emit('drop', event({ clientX: 200, clientY: 296 }));
  const got = calls.slice(n0);
  assert.equal(got.length, 1);
  assert.equal(got[0].type, 'dropTabWindow');
  assert.deepEqual([got[0].axis, got[0].side, got[0].ratio, got[0].from, got[0].tab], ['v', 'after', 0.75, 'b', 0]);
}
{ // maximize: the other branch is hidden (still mounted), only the chosen area is shown
  r.setLayout(structuredClone(l0));
  assert.equal(r.maximized, null);
  r.setMaximized('b');
  assert.equal(r.maximized, 'b');
  const top = root.children[0];
  assert.equal(top.children[0].style.display, 'none', 'the branch without the maximized area is hidden');
  assert.equal(top.children[1].style.display, 'none', 'the divider is hidden');
  assert.notEqual(top.children[2].style.display, 'none');
  r.setMaximized('zz'); assert.equal(r.maximized, null, 'an unknown path means no maximize');
  r.setMaximized('b'); r.setLayout({ version: 1, root: area(['main']) }); assert.equal(r.maximized, null, 'a maximized area that is gone resets it');
  r.setLayout(structuredClone(l0));
}
{ // tab menu: right click opens it; its Close item sends closeTab; middle click closes; double click maximizes
  r.setLayout(structuredClone(l0));
  const tb = tabs('b');
  const n0 = calls.length;
  respond = (next) => next;
  tb[1].oncontextmenu({ clientX: 10, clientY: 10, preventDefault() {} });
  const menu = find(root, (n) => n.className === 'uw-tabmenu');
  assert.ok(menu, 'right click opens the tab menu');
  const items = menu.children.filter((c) => c.className && c.className.startsWith('uw-tabmenu-item'));
  const close = items.find((c) => c.className.includes('uw-tm-close'));
  const others = items.find((c) => c.className.includes('uw-tm-others'));
  assert.ok(close && others, 'close and close-others are offered for a multi-tab area');
  close.onclick();
  assert.deepEqual(calls.slice(n0).map((c) => [c.type, c.area, c.index]), [['closeTab', 'b', 1]]);
  r.setLayout(structuredClone(l0));
  const n1 = calls.length;
  respond = (next) => next;
  tabs('b')[0].onauxclick({ button: 1, preventDefault() {} });
  assert.deepEqual(calls.slice(n1).map((c) => [c.type, c.index]), [['closeTab', 0]], 'middle click closes the tab');
  tabs('b')[0].onauxclick({ button: 0, preventDefault() {} });
  assert.equal(calls.length, n1 + 1, 'other buttons do nothing');
  respond = undefined;
  const t0 = tabs('b')[0];
  t0.ondblclick();
  assert.equal(r.maximized, 'b', 'double click on a tab maximizes its area');
  t0.ondblclick();
  assert.equal(r.maximized, null, '…and again restores it');
  r.setLayout(structuredClone(l0));
}
{ // panel Undo / Redo, reopen closed tab, duplicate tab
  const quiet = new Map(['main', 'log', 'tools'].map((k) => [k, { title: k, mount() { return () => {}; } }]));
  const r0 = createRenderer({ core, registry: [], panels: quiet, root: doc.createElement('div'), layout: structuredClone(l0) });
  assert.equal(r0.canUndoLayout, false);
  respond = (next) => { nodeAt(next.root, 'a').collapsed = true; return next; };
  r0.layout; // renderer layout object
  const before = JSON.stringify(r0.layout);
  // a layout change through setLayout (host) is undoable too
  const changed = structuredClone(r0.layout); nodeAt(changed.root, 'b').collapsed = true;
  r0.setLayout(changed);
  assert.equal(r0.canUndoLayout, true);
  assert.equal(r0.undoLayout(), true);
  assert.equal(JSON.stringify(r0.layout), before, 'undoLayout restores the previous layout');
  assert.equal(r0.canRedoLayout, true);
  assert.equal(r0.redoLayout(), true);
  assert.equal(nodeAt(r0.layout.root, 'b').collapsed, true, 'redoLayout re-applies it');
  assert.equal(r0.undoLayout() && r0.undoLayout(), false, 'nothing left to undo');
  // a new change after an undo clears Redo
  r0.undoLayout; const c2 = structuredClone(r0.layout); nodeAt(c2.root, 'a').collapsed = true; r0.setLayout(c2);
  assert.equal(r0.canRedoLayout, false, 'a new change clears the Redo stack');
  respond = undefined;
  // reopen: closing a tab remembers it; reopen sends addTab back to the same area
  assert.equal(r0.canReopenClosedTab, false);
}
{ // minimum sizes and folded areas
  assert.equal(clampRatio(0.02, 1000, 160, 120), 0.16, 'the left side keeps its minimum');
  assert.equal(clampRatio(0.99, 1000, 160, 120), 0.88, 'the right side keeps its minimum');
  assert.equal(clampRatio(0.5, 1000, 160, 120), 0.5);
  assert.equal(clampRatio(0.02, 100, 96, 96), 0.05, 'when both minimums cannot fit, fall back to 0.05-0.95');
  const folded = structuredClone(l0);
  nodeAt(folded.root, 'b').collapsed = true;
  r.setLayout(folded);
  assert.equal(pane('b').style.flex, '0 0 auto', 'a folded area shrinks to its tab row');
  assert.notEqual(pane('a').style.flex, '0 0 auto');
  { const d0 = byClass(root, 'uw-divider'); const n0 = calls.length; d0.onpointerdown({ pointerId: 1 }); doc.emit('pointermove', { clientX: 30 }); doc.emit('pointerup'); assert.equal(calls.length, n0, 'dragging a divider next to a folded area does nothing'); }
  nodeAt(folded.root, 'a').collapsed = true;
  r.setLayout(folded);
  assert.equal(pane('a').style.flex, '0 0 auto', 'both folded: both shrink to their tab rows');
}
{ // language: English by default, Japanese or both on request; tooltips and aria-labels use ONE language; panel titles per language
  const lp = new Map(['main', 'log'].map((k) => [k, { title: k, titleJa: k + '-ja', titleEn: k + '-en', mount() { return () => {}; } }]));
  const mk = (opt) => { const rt = doc.createElement('div'); const rr = createRenderer({ core, registry: [{ kind: 'main' }, { kind: 'log' }], panels: lp, root: rt, layout: structuredClone(l0), ...opt }); return { rt, rr }; };
  const ctl = (rt, cls) => byClass(find(rt, (n) => n.className === 'uw-area' && n.dataset.path === 'a'), cls);
  const d = mk({});
  assert.equal(d.rr.lang, 'en', 'English is the default');
  assert.equal(d.rt.attributes['data-uw-lang'], 'en', 'and the root carries the attribute the CSS reads');
  assert.equal(ctl(d.rt, 'uw-split-h').title, 'Add panel right');
  assert.equal(ctl(d.rt, 'uw-split-h').attributes['aria-label'], 'Add panel right', 'aria-label is one language');
  const j = mk({ lang: 'ja' });
  assert.equal(ctl(j.rt, 'uw-split-h').title, '右にパネルを追加');
  d.rr.setLang('ja');
  assert.equal(d.rr.lang, 'ja'); assert.equal(d.rt.attributes['data-uw-lang'], 'ja');
  assert.equal(ctl(d.rt, 'uw-split-h').title, '右にパネルを追加', 'setLang redraws');
  d.rr.setLang('both');
  assert.match(ctl(d.rt, 'uw-split-h').title, /右にパネルを追加 \/ Add panel right/);
  d.rr.setLang('xx'); assert.equal(d.rr.lang, 'both', 'an unknown language is ignored');
  // the panel type menu: the English span shows the panel's English title, not its id
  const kr = find(d.rt, (n) => n.className === 'uw-kindrow uw-act' && n.dataset.kind === 'log');
  assert.ok(kr, 'a kind row exists');
  assert.equal(kr.children[0].text, 'log-ja'); assert.equal(kr.children[1].text, 'log-en');
  // the "already open" option text keeps both halves when both are asked for, one language otherwise
  d.rr.setLang('en');
  assert.ok(!/ \/ /.test(ctl(d.rt, 'uw-add').children[0].text), 'no mixed-language option in English');
  d.rr.destroy(); j.rr.destroy();
}
// setKind keeps the tab id (version 2 layouts): the header and the contents both change, for the shown tab and for one behind it, and back again with undo (0.27.2)
{
  const log = [];
  const ps = new Map(['main', 'log', 'tools'].map((k) => [k, { title: k, mount(box, ctx) { box.shows = k; log.push(`+${k}:${ctx.tabId}`); return () => log.push(`-${k}:${ctx.tabId}`); } }]));
  const c = { kinds: () => [...ps.keys()], canLayoutOp: () => true, layoutOp({ layout, op }) { const n = structuredClone(layout), a = nodeAt(n.root, op.area); if (op.type === 'setKind') a.tabs[op.index].kind = op.kind; else if (op.type === 'activate') a.active = op.index; return n; } };
  const rt = doc.createElement('div');
  const rr = createRenderer({ core: c, registry: [...ps.keys()].map((kind) => ({ kind })), panels: ps, root: rt, layout: { version: 2, root: area([{ id: 't1', kind: 'main' }, { id: 't2', kind: 'log' }]) } });
  const shown = () => byClass(rt, 'uw-body').children.filter((x) => x.style.display !== 'none').map((x) => x.shows);
  const pick = (kind) => find(rt, (n) => n.className === 'uw-kindrow uw-act' && n.dataset.kind === kind).onclick();
  assert.deepEqual(shown(), ['main']);
  pick('tools');
  assert.equal(rr.layout.root.tabs[0].id, 't1', 'the tab id is kept');
  assert.deepEqual(shown(), ['tools'], 'the contents are those of the new kind');
  assert.deepEqual(log, ['+main:t1', '-main:t1', '+tools:t1'], 'the previous contents are disposed before the new ones are mounted');
  pick('tools'); assert.equal(log.length, 3, 'the same kind again remounts nothing');
  const two = structuredClone(rr.layout); two.root.active = 1; rr.setLayout(two);
  const behind = structuredClone(two); behind.root.tabs[0].kind = 'main'; rr.setLayout(behind);
  assert.deepEqual(log.slice(3), ['+log:t2', '-tools:t1'], 'a tab behind another drops its old contents and mounts the new ones only when shown');
  const back = structuredClone(behind); back.root.active = 0; rr.setLayout(back);
  assert.deepEqual(shown(), ['main']);
  rr.destroy();
  assert.equal(log.filter((x) => x[0] === '+').length, log.filter((x) => x[0] === '-').length);
}
r.destroy();
assert.equal(disposes, mounts);
console.log('ui-web render: ok');
