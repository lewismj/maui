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
    Object.assign(this, { tag, value: '', children: [], parent: null, own: '', attributes: {}, listeners: {}, clientWidth: 800, scrollTop: 0, scrollHeight: 0 });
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
  removeAttribute(k) { delete this.attributes[k]; delete this[k]; }
  focus() { this.focused = true; }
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
const { default: mountGo } = await import('../../src/maui/go/go.js');
const { default: mountSignIn } = await import('../../src/maui/signin/signin.js');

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
  const buttons = el.all('mc-key');
  const read = (attribute) => buttons.map((b) => b.attributes[attribute]);
  assert.deepEqual(buttons.map((b) => b.textContent), ['Start', 'Play', 'End']);
  assert.deepEqual(read('title'), ['Start (Home)', 'Play', 'End']);
  for (const b of buttons) b.fire('click');
  assert.deepEqual(sent, [0, 1, 2].map((index) => ['go', { index }]));
  const icons = () => buttons.map((b) => b.children[0].children[0].children[0].attributes.d);
  const before = icons();
  shown.update(row(['pause', 'Pause', false]));
  assert.deepEqual(buttons.map((b) => b.textContent), ['Start', 'Pause', 'End']);
  assert.deepEqual(icons().map((d, i) => d === before[i]), [true, false, true]);
  assert.deepEqual(el.all('mc-key'), buttons, 'the same ones, so the focus stays');
  shown.update({ ...row(), buttons: [['all', 'All games', false]] });
  assert.deepEqual(el.all('mc-key').map((b) => b.textContent), ['All games']);
  shown.update({ ...row(), buttons: [['play', 'Start', false, 'go']] });
  assert.ok(el.all('go')[0] === buttons[0]);
  shown.update({ ...row(), buttons: [['play', 'Start', false, '']] });
  assert.equal(el.all('go').length, 0);
});

test('a button that takes something away asks first, and only that one', () => {
  const props = { label: 'Ann', 'on-press': 'go', buttons: [['stop', 'Turn off', false, 'ask'], ['check', 'Approve', false, 'go']] };
  const el = show(mountControls, props);
  const [off, approve] = el.all('mc-key');
  const asks = () => el.all('sure').map((b) => b.textContent);
  off.fire('click');
  assert.deepEqual([sent, asks()], [[], ['Turn off?']]);
  shown.update(props);
  assert.deepEqual(asks(), ['Turn off?'], 'drawn again, it still asks');
  for (const calm of [() => off.fire('keydown', { key: 'Escape' }), () => off.fire('blur')]) {
    calm();
    assert.deepEqual([asks(), off.textContent], [[], 'Turn off']);
    off.fire('click');
  }
  off.fire('click');
  assert.deepEqual([sent, asks()], [[['go', { index: 0 }]], []]);
  approve.fire('click');
  assert.deepEqual(sent[1], ['go', { index: 1 }]);
  off.fire('click');
  shown.update({ ...props, buttons: [['clear', 'Refuse', false, 'ask']] });
  assert.deepEqual(asks(), [], 'another button in its place asks for itself');
});

test('a file button sends the file picked, unless it is too big', async () => {
  const el = show(mountControls, { label: 'Upload', accept: '.epd', 'on-load': 'load', buttons: [['upload', 'Upload', false, '']] });
  let opened = 0;
  Element.prototype.click = () => { opened += 1; };
  el.all('mc-key')[0].fire('click');
  assert.equal(opened, 1);
  assert.deepEqual(sent, []);
  const input = el.children[0].children.find((c) => c.tag === 'input');
  const pick = async (file) => { input.files = [file]; input.fire('change'); await new Promise((r) => setTimeout(r)); };
  await pick({ name: 'big.epd', size: 2 ** 20 + 1, text: async () => 'x' });
  assert.deepEqual(sent, []);
  assert.match(el.all('mc-problem')[0].textContent, /big\.epd is larger than 1 MB/);
  await pick({ name: 'a.epd', size: 3, text: async () => 'abc' });
  assert.deepEqual(sent, [['load', { name: 'a.epd', text: 'abc' }]]);
  assert.equal(el.all('mc-problem')[0].textContent, '');
});

test('every icon the pages ask for is drawn', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const ui = new URL('../../src/ui/', import.meta.url);
  const icons = readdirSync(ui).filter((f) => f !== 'shell.eta').flatMap((f) => {
    const page = readFileSync(new URL(f, ui), 'utf8');
    return [...page.matchAll(/(?:\(list|maui:key|maui:file-key|act) "([a-z]+)" (?:"[A-Z]|\(if)|'\("([a-z]+)" "[A-Z][a-z]+" #f\)/g)].map((m) => m[1] ?? m[2]);
  });
  assert.ok(icons.length >= 30, icons.join());
  icons.push('cpu', 'folder'); // picked by what is selected (setup.eta)
  const el = show(mountControls, { buttons: icons.map((i) => [i, i, false]) });
  for (const b of el.all('mc-key')) assert.ok(b.children[0].children[0].children[0].attributes.d, b.textContent);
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

test('the sign-in button goes only to http(s) addresses and paths on the site', () => {
  const el = new Element('div');
  const go = mountGo(el, { label: 'Sign in with GitHub', href: 'https://maui.example.org/' });
  const a = el.children[0];
  assert.equal(a.textContent, 'Sign in with GitHub');
  assert.equal(a.href, 'https://maui.example.org/');
  go.update({ label: 'x', href: '/oauth2/start' });
  assert.equal(a.href, '/oauth2/start');
  for (const bad of ['javascript:alert(1)', '//evil.example', 'data:text/html,x', undefined]) {
    go.update({ label: 'x', href: bad });
    assert.equal(a.href, undefined, String(bad));
  }
});

test('the admin sign-in sends name and password together, once both are given, and forgets the password', () => {
  const el = new Element('div');
  const sent = [];
  mountSignIn(el, { button: 'Sign in', 'on-enter': 'h' }, (h, v) => sent.push([h, v]));
  const form = el.children[0];
  const [nameField, passwordField, button] = form.children;
  const name = nameField.children[1];
  const password = passwordField.children[1];
  assert.deepEqual([nameField.children[0].textContent, passwordField.children[0].textContent, button.textContent], ['Name', 'Password', 'Sign in']);
  assert.equal(password.type, 'password');
  password.value = 'secret secret';
  form.fire('submit');
  assert.equal(sent.length, 0, 'no name yet');
  assert.equal(name.focused, true, 'the name is asked for');
  name.value = ' admin ';
  form.fire('submit');
  assert.deepEqual(sent, [['h', { name: 'admin', password: 'secret secret' }]]);
  assert.equal(password.value, '');
  assert.equal(name.value, ' admin ');
});
