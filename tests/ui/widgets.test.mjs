// widgets.test.mjs -- The board, its buttons and the evaluation chart without a browser:
// what they draw from their props, and what they ask Eta for. They keep no
// place of their own: that is Eta's (tests/domain, tests/ui/ui.test.eta).
//
//   node --test tests/ui/widgets.test.mjs
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

// As much of a page as the two use.
class Element {
  constructor(tag) {
    Object.assign(this, { tag, children: [], parent: null, own: '', attributes: {}, listeners: {}, clientWidth: 800, scrollTop: 0, scrollHeight: 0 });
    this.style = { setProperty: (k, v) => { this.style[k] = v; } };
    this.classes = new Set();
    this.classList = { toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)) };
  }
  set className(v) { this.classes = new Set(v.split(' ').filter(Boolean)); }
  set textContent(v) { this.children = []; this.own = String(v); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(''); }
  append(...es) { for (const e of es) { e.parent = this; this.children.push(e); } }
  prepend(e) { e.parent = this; this.children.unshift(e); }
  remove() { this.parent.children = this.parent.children.filter((c) => c !== this); }
  replaceWith(e) { e.parent = this.parent; this.parent.children = this.parent.children.map((c) => (c === this ? e : c)); }
  replaceChildren() { this.children = []; }
  setAttribute(k, v) { this.attributes[k] = v; if (k === 'class') this.className = v; }
  addEventListener(type, f) { (this.listeners[type] ??= []).push(f); }
  removeEventListener(type, f) { this.listeners[type] = (this.listeners[type] ?? []).filter((g) => g !== f); }
  fire(type, ev = {}) { for (const f of this.listeners[type] ?? []) f({ target: this, preventDefault() { this.stopped = true; }, ...ev }); }
  getBoundingClientRect() { return { left: 0, top: 0, bottom: 0, height: 0 }; }
  all(cls) { return this.children.flatMap((c) => [...(c.classes.has(cls) ? [c] : []), ...c.all(cls)]); }
}

globalThis.document = {
  head: new Element('head'),
  createElement: (tag) => new Element(tag),
  createElementNS: (_, tag) => new Element(tag),
  getElementById: () => null,
};
globalThis.ResizeObserver = class { observe() {} disconnect() {} };

const { default: mountBoard } = await import('../../src/maui/board/board.js');
const { default: mountControls } = await import('../../src/maui/controls/controls.js');
const { default: mountEvals } = await import('../../src/maui/evals/evals.js');

let sent;
let shown;
const emit = (handler, data) => sent.push([handler, data]);
const show = (mount, props) => {
  const el = new Element('div');
  shown = mount(el, props, emit);
  return el;
};
beforeEach(() => {
  sent = [];
  shown = null;
  globalThis.window = new Element('window');
});
afterEach(() => shown?.destroy?.());

const squares = new Array(64).fill(0);
const rows = [['12.', false, 'Nf6'], ['13.', 'e4', 'e5'], ['14.', 'd4']];
const list = (el) => el.all('mb-moves')[0];
const texts = (el) => list(el).children.map((c) => c.textContent);
const on = (el) => list(el).all('on').map((c) => c.textContent);

test('keys ask for a step, however fast they come and wherever the board is', () => {
  show(mountBoard, { squares, moves: rows, at: 5, 'on-move': 'go' });
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) window.fire('keydown', { key });
  assert.deepEqual(sent, ['forward', 'forward', 'back', 'start', 'end'].map((step) => ['go', { step }]));
});

test('keys meant for something else are left alone', () => {
  show(mountBoard, { squares, moves: rows, at: 5, 'on-move': 'go' });
  window.fire('keydown', { key: 'a' });
  window.fire('keydown', { key: 'ArrowLeft', ctrlKey: true });
  window.fire('keydown', { key: 'ArrowLeft', target: { closest: () => true } });
  assert.deepEqual(sent, []);
  shown.update({ squares, moves: rows });
  window.fire('keydown', { key: 'ArrowLeft' });
  assert.deepEqual(sent, [], 'nothing to call');
  shown.update({ squares, moves: rows, 'on-move': 'go' });
  shown.destroy();
  window.fire('keydown', { key: 'ArrowLeft' });
  assert.deepEqual(sent, [], 'taken off the page');
});

test('a click on a move asks for its place; numbers and the gap are not moves', () => {
  const el = show(mountBoard, { squares, moves: rows, at: 1, 'on-move': 'go' });
  for (const cell of list(el).children) list(el).fire('click', { target: cell });
  assert.deepEqual(sent, [1, 2, 3, 4].map((index) => ['go', { index }]));
});

test('the move list shows its rows, and marks only the place it is given', () => {
  const el = show(mountBoard, { squares, moves: rows, at: 2, 'on-move': 'go' });
  assert.deepEqual(texts(el), ['12.', '…', 'Nf6', '13.', 'e4', 'e5', '14.', 'd4']);
  assert.deepEqual(on(el), ['e4']);
  window.fire('keydown', { key: 'ArrowRight' });
  assert.deepEqual(on(el), ['e4'], 'until Eta answers');
  shown.update({ squares, moves: rows, at: 0 });
  assert.deepEqual(on(el), []);
  shown.update({ squares, moves: rows });
  assert.deepEqual(on(el), ['d4'], 'all of them');
});

test('new moves are added to the list, and another game replaces it', () => {
  const el = show(mountBoard, { squares, moves: rows });
  const before = [...list(el).children];
  shown.update({ squares, moves: [...rows.slice(0, 2), ['14.', 'd4', 'exd4'], ['15.', 'Nxd4']] });
  assert.deepEqual(texts(el).slice(6), ['14.', 'd4', 'exd4', '15.', 'Nxd4']);
  assert.ok(before.every((c, i) => c === list(el).children[i]), 'the old ones stay');
  assert.deepEqual(on(el), ['Nxd4']);
  shown.update({ squares, moves: [['1.', 'c4']] });
  assert.deepEqual(texts(el), ['1.', 'c4']);
  assert.deepEqual(on(el), ['c4']);
});

test('buttons are drawn as given, and say which was pressed', () => {
  const row = (second) => ({ label: 'Games', 'on-press': 'go', buttons: [['start', 'Start', 'Home'], second, ['end', 'End', false]] });
  const el = show(mountControls, row(['play', 'Play', false]));
  const buttons = el.all('button');
  const read = (attribute) => buttons.map((b) => b.attributes[attribute]);
  assert.deepEqual(buttons.map((b) => b.textContent), ['Start', 'Play', 'End']);
  assert.deepEqual(read('title'), ['Start (Home)', 'Play', 'End']);
  for (const b of buttons) b.fire('click');
  assert.deepEqual(sent, [0, 1, 2].map((index) => ['go', { index }]));
  const icons = () => buttons.map((b) => b.children[0].children[0].attributes.d);
  const before = icons();
  shown.update(row(['pause', 'Pause', false]));
  assert.deepEqual(buttons.map((b) => b.textContent), ['Start', 'Pause', 'End']);
  assert.deepEqual(icons().map((d, i) => d === before[i]), [true, false, true]);
  assert.deepEqual(el.all('button'), buttons, 'the same ones, so the focus stays');
  shown.update({ ...row(), buttons: [['all', 'All games', false]] });
  assert.deepEqual(el.all('button').map((b) => b.textContent), ['All games']);
});

test('every icon the pages ask for is drawn', async () => {
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('../../src/ui/games.eta', import.meta.url), 'utf8');
  const icons = [...page.matchAll(/\((?:list )?"([a-z]+)" "[A-Z]/g)].map((m) => m[1]);
  assert.ok(icons.length >= 10, icons.join());
  const el = show(mountControls, { buttons: icons.map((i) => [i, i, false]) });
  for (const b of el.all('button')) assert.ok(b.children[0].children[0].attributes.d, b.textContent);
});

const chart = {
  lines: [['New, black', [false, 30, false, -20]], ['Base, white', [10, false, false, false]]],
  places: ['Start', 'Move 7, white', 'Move 7, black', 'Move 8, white', 'Move 8, black'],
  start: 6.5,
};
const keys = (el) => el.all('me-key').map((k) => [k.textContent, k.style['--c']]);
// The plot is 800 wide: 34 left of it, 10 right, and at least 20 places.
const x = (place) => 34 + (place / 20) * 756;

test('the chart draws the lines in the order given, and names places as told', () => {
  const el = show(mountEvals, chart);
  assert.deepEqual(keys(el), [['New, black', 'var(--series-1)'], ['Base, white', 'var(--series-2)']]);
  const [plot] = el.all('me-plot');
  const [tip] = el.all('me-tip');
  const says = (place) => { plot.fire('pointermove', { clientX: x(place) }); return tip.children.map((c) => c.textContent); };
  assert.deepEqual(says(0), ['Start']);
  assert.deepEqual(says(2), ['Move 7, black', 'New, black: +0.30', 'Base, white: +0.10']);
  assert.deepEqual(says(4), ['Move 8, black', 'New, black: -0.20']);
});

test('the axis has its whole moves where they were made', () => {
  const el = show(mountEvals, chart);
  const labels = el.all('me-plot')[0].children[0].children.filter((c) => c.attributes['text-anchor'] === 'middle');
  assert.ok(labels.length > 2);
  for (const l of labels) assert.ok(Math.abs(l.attributes.x - x((Number(l.textContent) - 6.5) * 2)) < 1e-9);
});

test('a click on the chart asks for the nearest place there is', () => {
  const el = show(mountEvals, { ...chart, 'on-move': 'go' });
  const [plot] = el.all('me-plot');
  for (const place of [-1, 0, 2.4, 4, 15]) plot.fire('click', { clientX: x(place) });
  assert.deepEqual(sent, [0, 0, 2, 4, 4].map((index) => ['go', { index }]));
});

test('a chart of no moves yet', () => {
  const el = show(mountEvals, { lines: [['A, white', []], ['B, black', []]], places: ['Start'], start: 0.5 });
  assert.equal(keys(el).length, 2);
});
