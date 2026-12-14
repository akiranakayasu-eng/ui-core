// node packages/ui-web/test-widgets.mjs
import assert from 'node:assert/strict';
import { scrubValue, keyValue } from './widgets.js';
const d = { min: 0, max: 1, step: 0.01 };
assert.equal(scrubValue(0.5, 40, d), 0.6, '40px = 10 steps');
assert.equal(scrubValue(0.5, 4, { ...d, shift: true }), 0.6, 'Shift = 10x');
assert.equal(scrubValue(0.5, 40, { ...d, alt: true }), 0.51, 'Alt = a tenth');
assert.equal(scrubValue(0.5, 1000, d), 1, 'clamped to max');
assert.equal(scrubValue(0.5, -1000, d), 0, 'clamped to min');
assert.equal(scrubValue(0.5, 40, { ...d, ctrl: true }), 0.51, 'Ctrl / Cmd = a tenth (After Effects)');
assert.equal(keyValue('ArrowUp', 0.5, d), 0.51);
assert.equal(keyValue('ArrowDown', 0.5, { ...d, shift: true }), 0.4);
assert.equal(keyValue('ArrowUp', 0.995, d), 1, 'clamped');
assert.equal(keyValue('a', 0.5, d), null);
assert.equal(scrubValue(10, 8, { min: 0, max: 100, step: 1 }), 12);
console.log('ui-web widgets: ok');

// controls.js: stepping through a choice list (rule BTN2)
{
  const { nextChoice } = await import('./controls.js');
  const o = [{ value: 'a' }, { value: 'b' }, { value: 'c' }];
  assert.equal(nextChoice(o, 'a', 1), 1);
  assert.equal(nextChoice(o, 'c', 1), 0);
  assert.equal(nextChoice(o, 'a', -1), 2);
  assert.equal(nextChoice(o, 'zzz', 1), 1);
  assert.equal(nextChoice([], 'a', 1), -1);
  console.log('controls: nextChoice ok');
}
