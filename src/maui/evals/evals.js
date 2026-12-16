// evals.js -- The 'maui/evals element (see src/maui/ui.eta): what each engine
// thought of a game, move by move, with a mark where the board is.
//
// Props:
//   white, black   the players' names
//   first          "white" or "black": who has the first colour, so that an
//                  engine keeps its colour whichever side it plays
//   evals          centipawns for white after each half-move; not a number
//                  where there is none. White's and black's take turns
//   first-move, black-first   how the move list is numbered
//   at             how many half-moves are on the board; marked if given
//   on-move        called with { index }, such a number, when a place is clicked
//   height         pixels
const CSS = `
.me { background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--radius-l); padding: 14px 16px 10px;
  box-sizing: border-box; font-family: var(--font-ui); color: var(--text-primary); min-width: 0; }
.me-head { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: baseline; font-size: var(--fs-s); }
.me-title { font-weight: 600; font-size: var(--fs-m, 15px); }
.me-sub { color: var(--text-muted); flex: 1 1 auto; }
.me-key { color: var(--text-secondary); white-space: nowrap; }
.me-key::before { content: ''; display: inline-block; width: 14px; height: 3px; border-radius: 2px; background: var(--c); margin-right: 6px; vertical-align: middle; }
.me-plot { position: relative; margin-top: 6px; }
.me-plot svg { display: block; width: 100%; overflow: visible; }
.me-plot.click svg { cursor: pointer; }
.me-plot text { fill: var(--text-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.me-plot .grid { stroke: var(--grid); stroke-width: 1; } .me-plot .zero { stroke: var(--text-muted); stroke-width: 1; }
.me-plot path { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.me-plot .at { stroke: var(--highlight); stroke-width: 1.5; } .me-plot .near { stroke: var(--text-muted); stroke-dasharray: 3 3; }
.me-tip { position: absolute; top: 0; pointer-events: none; background: var(--surface-1); border: 1px solid var(--border); border-radius: 6px;
  padding: 5px 8px; font-size: var(--fs-xs); white-space: nowrap; z-index: 2; font-variant-numeric: tabular-nums; }
.me-tip div { color: var(--text-secondary); }
`;

const SVG = 'http://www.w3.org/2000/svg';
const LEFT = 34;
const RIGHT = 10;
const TOP = 8;
const BOTTOM = 20;

const make = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};

// A round step that splits `span` into about `n` parts.
function niceStep(span, n, least) {
  const raw = Math.max(span / n, least);
  const ten = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].find((m) => m * ten >= raw - 1e-9) * ten;
  return Math.max(step, least);
}

// Eta sends a long list of nothing but numbers as a typed array.
const listOf = (xs) => (Array.isArray(xs) ? xs : ArrayBuffer.isView(xs) ? Array.from(xs) : null);

const signed = (cp) => `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(2)}`;

export default function mount(el, props, emit) {
  if (!document.getElementById('maui-evals-css')) {
    const style = document.createElement('style');
    style.id = 'maui-evals-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const root = make('div', 'me', el);
  const head = make('div', 'me-head', root);
  const plot = make('div', 'me-plot', root);
  const tip = make('div', 'me-tip', plot);
  tip.hidden = true;
  let near = null; // the half-move under the pointer
  let lines = [];
  let count = 0;
  let toX = () => 0;
  let svg = null;

  // After k half-moves, as the move list numbers them: white's move 37 is at
  // 37, black's at 37.5.
  const moveAt = (k) => (props['first-move'] ?? 1) + (k - 1 + (props['black-first'] ? 1 : 0)) / 2;
  const isWhite = (i) => (i + (props['black-first'] ? 1 : 0)) % 2 === 0;

  function readLines() {
    const evals = listOf(props.evals) ?? [];
    const points = (xs, keep) => xs.map((v, i) => [i + 1, v]).filter(([k, v]) => typeof v === 'number' && keep(k - 1));
    const whiteFirst = props.first !== 'black';
    const white = { name: `${props.white}, white`, color: whiteFirst ? 1 : 2, points: points(evals, isWhite) };
    const black = { name: `${props.black}, black`, color: whiteFirst ? 2 : 1, points: points(evals, (i) => !isWhite(i)) };
    lines = whiteFirst ? [white, black] : [black, white];
    count = evals.length;
  }

  function draw() {
    readLines();
    head.replaceChildren();
    make('span', 'me-title', head, 'Evaluation by each engine');
    make('span', 'me-sub', head, 'In pawns; above 0 is better for white');
    for (const l of lines) make('span', 'me-key', head, l.name).style.setProperty('--c', `var(--series-${l.color})`);

    const width = Math.max(200, plot.clientWidth);
    const height = props.height ?? 190;
    const all = lines.flatMap((l) => l.points.map((p) => p[1] / 100));
    const step = niceStep(Math.max(1, ...all, 0) - Math.min(0, ...all), 4, 0.5);
    const top = Math.max(step, Math.ceil(Math.max(0, ...all) / step) * step);
    const bottom = Math.floor(Math.min(0, ...all) / step) * step;
    const last = Math.max(count, 20);
    toX = (k) => LEFT + (k / last) * (width - LEFT - RIGHT);
    const toY = (v) => TOP + ((top - v) / (top - bottom)) * (height - TOP - BOTTOM);

    const next = document.createElementNS(SVG, 'svg');
    next.setAttribute('height', height);
    next.setAttribute('role', 'img');
    next.setAttribute('aria-label', 'Evaluation by each engine, by move');
    const add = (tag, attrs, text) => {
      const e = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text !== undefined) e.textContent = text;
      next.append(e);
      return e;
    };
    for (let v = bottom; v <= top + 1e-9; v += step) {
      const y = toY(v);
      add('line', { class: Math.abs(v) < 1e-9 ? 'zero' : 'grid', x1: LEFT, x2: width - RIGHT, y1: y, y2: y });
      add('text', { x: LEFT - 7, y: y + 4, 'text-anchor': 'end' }, step < 1 ? v.toFixed(1) : String(Math.round(v)));
    }
    const from = moveAt(0);
    const moves = niceStep(last / 2, Math.max(3, Math.floor(width / 90)), 1);
    for (let m = Math.ceil(from / moves) * moves; m <= moveAt(last); m += moves) {
      add('text', { x: toX((m - from) * 2), y: height - 4, 'text-anchor': 'middle' }, String(m));
    }
    for (const l of lines) {
      if (!l.points.length) continue;
      const d = l.points.map(([k, v], i) => `${i ? 'L' : 'M'}${toX(k).toFixed(1)} ${toY(v / 100).toFixed(1)}`).join('');
      add('path', { d, style: `stroke: var(--series-${l.color})` });
    }
    const upright = (cls, k) => add('line', { class: cls, x1: toX(k), x2: toX(k), y1: TOP, y2: height - BOTTOM });
    if (near !== null && near <= count) upright('near', near);
    if (typeof props.at === 'number') upright('at', props.at);
    if (svg) svg.replaceWith(next);
    else plot.prepend(next);
    svg = next;
    plot.classList.toggle('click', !!props['on-move']);
    drawTip();
  }

  function drawTip() {
    tip.hidden = near === null || near > count;
    if (tip.hidden) return;
    const i = near - 1;
    const n = Math.floor(moveAt(near));
    tip.replaceChildren();
    make('b', '', tip, near === 0 ? 'Start' : `Move ${n}, ${isWhite(i) ? 'white' : 'black'}`);
    for (const l of lines) {
      // Each player speaks every other half-move: its newest word so far.
      const p = l.points.filter(([k]) => k <= near && k > near - 2).at(-1);
      if (p) make('div', '', tip, `${l.name}: ${signed(p[1])}`);
    }
    const x = toX(near);
    const right = x > plot.clientWidth / 2;
    tip.style.left = right ? '' : `${x + 10}px`;
    tip.style.right = right ? `${plot.clientWidth - x + 10}px` : '';
  }

  const under = (ev) => {
    const x = ev.clientX - plot.getBoundingClientRect().left;
    const k = Math.round(((x - LEFT) / (plot.clientWidth - LEFT - RIGHT)) * Math.max(count, 20));
    return Math.max(0, Math.min(count, k));
  };
  plot.addEventListener('pointermove', (ev) => {
    const k = under(ev);
    if (k !== near) {
      near = k;
      draw();
    }
  });
  plot.addEventListener('pointerleave', () => {
    near = null;
    draw();
  });
  plot.addEventListener('click', (ev) => {
    if (props['on-move']) emit(props['on-move'], { index: under(ev) });
  });

  let width = 0;
  const watch = new ResizeObserver(() => {
    if (plot.clientWidth !== width) {
      width = plot.clientWidth;
      draw();
    }
  });
  watch.observe(plot);
  draw();
  return {
    update(next) {
      props = next;
      draw();
    },
    destroy() {
      watch.disconnect();
    },
  };
}
