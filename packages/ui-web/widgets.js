// Number-field helpers shared by every app's Properties panel (plan R01 / R02 / A01 / A02). Pure functions: no DOM needed.
// 日本語: 数値欄の共通部品。ラベルを左右ドラッグして値を変える（Shift=10 倍、Alt=細かく、Ctrl=刻みに吸着）、↑↓キーで増減。

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const decimals = (step) => { const s = String(step); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
const round = (v, step) => Number(v.toFixed(Math.min(10, decimals(step) + 2)));

/**
 * Value after dragging `dx` pixels from `start`. 1 step per `pxPerStep` pixels; Shift = 10x, Alt = 0.1x,
 * Ctrl = snap to multiples of `step`. Result is clamped to [min, max].
 */
export function scrubValue(start, dx, { min = -Infinity, max = Infinity, step = 1, pxPerStep = 4, shift = false, ctrl = false, alt = false } = {}) {
  const mult = shift ? 10 : alt ? 0.1 : 1;
  let v = start + (dx / pxPerStep) * step * mult;
  if (ctrl) v = Math.round(v / step) * step;
  return round(clamp(v, min, max), step * (alt ? 0.1 : 1));
}

/** Value after an arrow key: Up / Down change it by one step (Shift = 10 steps, Alt = a tenth). null for other keys. */
export function keyValue(key, value, { min = -Infinity, max = Infinity, step = 1, shift = false, alt = false } = {}) {
  const dir = key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0;
  if (!dir) return null;
  const mult = shift ? 10 : alt ? 0.1 : 1;
  return round(clamp(value + dir * step * mult, min, max), step * (alt ? 0.1 : 1));
}
