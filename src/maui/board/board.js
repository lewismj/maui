// board.js -- The 'maui/board element (see src/maui/ui.eta): a chess board
// with its two players, for a small tile or a large view.
//
// Props:
//   squares      64 numbers from a8 to h1: 0 empty, 1-6 white P N B R Q K,
//                7-12 black
//   from, to     the last move's squares (0-63), or -1
//   white, black names; white-ms, black-ms  clocks, or null for none
//   turn         "white" or "black": whose clock runs while `playing`
//   eval         centipawns from white's side, or null
//   note         shown in place of white's clock, such as how the game ended
//   moves        the moves, shown beside the board when given: rows of
//                ["37.", white, black]. One that is not text is a gap
//   at           how many of the moves are on the board, if not all
//   on-move      called with { index }, that number, when a move is clicked, or
//                with { step }: "back", "forward", "start" or "end", when an
//                arrow key, Home or End is pressed. Eta knows where the board
//                is and how far it can go; nothing here does
//   label, selected, on-click
import { PIECES } from './pieces.js';

const CSS = `
.mb { display: flex; gap: 12px; height: 100%; min-width: 0; font-family: var(--font-ui); color: var(--text-primary); }
.mb-main { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
/* With its moves a board is as large as its column and the window's height
   allow: 256px is the page above it and the buttons below. The moves take the
   width that is left. */
.mb.large .mb-main { flex-grow: 1000; min-width: 260px; max-width: calc(100vh - 256px); }
.mb-main.click { cursor: pointer; }
.mb-main:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
.mb-player { display: flex; align-items: center; gap: 7px; font-size: var(--fs-xs); min-width: 0; }
.mb-dot { width: 9px; height: 9px; border-radius: 50%; border: 1px solid var(--text-muted); flex: none; }
.mb-dot.w { background: #f3eee2; } .mb-dot.b { background: #222522; }
.mb-name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-secondary); }
.mb-clock { font-variant-numeric: tabular-nums; color: var(--text-muted); padding: 0 5px; border-radius: 4px; }
.mb-clock.on { color: var(--text-primary); background: var(--accent-soft); }
.mb-body { display: flex; gap: 5px; align-items: stretch; }
.mb-eval { width: 6px; flex: none; border-radius: 3px; overflow: hidden; background: #3c403b; position: relative; }
.mb-eval > i { position: absolute; left: 0; right: 0; bottom: 0; height: 50%; background: #ece5d6; transition: height 160ms linear; }
.mb-board { position: relative; flex: 1 1 0; aspect-ratio: 1; border-radius: var(--radius-s); overflow: hidden;
  background: conic-gradient(#8a7a68 25%, #e2d7c5 0 50%, #8a7a68 0 75%, #e2d7c5 0) 0 0 / 25% 25%; }
.mb-hot { position: absolute; width: 12.5%; height: 12.5%; background: rgba(127, 166, 191, 0.6); }
.mb-piece { position: absolute; width: 12.5%; height: 12.5%; pointer-events: none; user-select: none; }
.mb-note { color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mb.tile { background: var(--surface-1); border: 1px solid transparent; border-radius: var(--radius-l); padding: 11px 12px; box-sizing: border-box; }
.mb-moves { flex: 1 0 190px; overflow: auto; font-size: var(--fs-s); height: 0; min-height: 100%;
  display: grid; grid-template-columns: 34px 1fr 1fr; gap: 3px 6px; align-content: start; }
.mb-moves span { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.mb-moves i { font-style: normal; } .mb-moves i.on { font-weight: 600; color: var(--highlight); }
.mb-moves.click i { cursor: pointer; } .mb-moves.click i:hover { color: var(--highlight); }
`;

function addStyle() {
  if (document.getElementById('maui-board-css')) return;
  const style = document.createElement('style');
  style.id = 'maui-board-css';
  style.textContent = CSS;
  document.head.append(style);
}

const make = (tag, cls, parent) => {
  const e = document.createElement(tag);
  e.className = cls;
  parent.append(e);
  return e;
};

function clockText(ms) {
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60000);
  const s = (t % 60000) / 1000;
  return t >= 60000 ? `${m}:${String(Math.floor(s)).padStart(2, '0')}` : `${s.toFixed(1)}`;
}

const place = (e, square) => {
  e.style.left = `${(square % 8) * 12.5}%`;
  e.style.top = `${Math.floor(square / 8) * 12.5}%`;
};

// Even scores are in the middle; a pawn is worth about a tenth of the bar.
const share = (cp) => 100 / (1 + Math.exp(-cp / 250));

const STEPS = { ArrowLeft: 'back', ArrowRight: 'forward', Home: 'start', End: 'end' };

export default function mount(el, props, emit) {
  addStyle();
  const root = make('div', 'mb', el);
  const main = make('div', 'mb-main', root);

  const player = (cls) => {
    const row = make('div', 'mb-player', main);
    make('span', `mb-dot ${cls}`, row);
    return { name: make('span', 'mb-name', row), note: make('span', 'mb-note', row), clock: make('span', 'mb-clock', row) };
  };
  const black = player('b');
  const body = make('div', 'mb-body', main);
  const bar = make('div', 'mb-eval', body);
  const level = make('i', '', bar);
  const board = make('div', 'mb-board', body);
  const hot = [make('div', 'mb-hot', board), make('div', 'mb-hot', board)];
  const white = player('w');
  let list = null;
  let listed = []; // the text of everything in it
  let cells = []; // its moves

  const pieces = new Array(64).fill(null);
  const shown = new Array(64).fill(0);
  let received = 0;

  const click = () => emit(props['on-click'], {});
  main.addEventListener('click', click);
  main.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      click();
    }
  });

  const onKey = (ev) => {
    if (!props['on-move'] || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ev.target.closest?.('input, textarea, select')) return;
    const step = STEPS[ev.key];
    if (!step) return;
    ev.preventDefault();
    emit(props['on-move'], { step });
  };
  window.addEventListener('keydown', onKey);

  function drawBoard(squares) {
    for (let i = 0; i < 64; i++) {
      const p = squares ? squares[i] : 0;
      if (p === shown[i]) continue;
      shown[i] = p;
      if (!p) {
        pieces[i].remove();
        pieces[i] = null;
        continue;
      }
      if (!pieces[i]) {
        pieces[i] = make('img', 'mb-piece', board);
        pieces[i].alt = '';
        pieces[i].draggable = false;
        place(pieces[i], i);
      }
      pieces[i].src = PIECES[p];
    }
  }

  function drawClocks() {
    const spent = props.playing ? performance.now() - received : 0;
    for (const [side, view] of [['white', white], ['black', black]]) {
      const ms = props[`${side}-ms`];
      const running = props.playing && props.turn === side;
      view.clock.hidden = typeof ms !== 'number' || (side === 'white' && !!props.note);
      if (typeof ms === 'number') view.clock.textContent = clockText(running ? ms - spent : ms);
      view.clock.classList.toggle('on', !!running);
    }
  }

  // Add only new moves; start again when another game is shown.
  function drawMoves(rows) {
    if (!Array.isArray(rows)) return;
    if (!list) {
      list = make('div', 'mb-moves', root);
      list.addEventListener('click', (ev) => {
        const i = cells.indexOf(ev.target);
        if (i >= 0 && props['on-move']) emit(props['on-move'], { index: i + 1 });
      });
    }
    list.classList.toggle('click', !!props['on-move']);
    const texts = rows.flatMap(([number, ...sans]) => [number, ...sans.map((m) => (typeof m === 'string' ? m : null))]);
    if (texts.length < listed.length || listed.some((t, i) => t !== texts[i])) {
      list.replaceChildren();
      listed = [];
      cells = [];
    }
    let i = 0;
    for (const row of rows) {
      row.forEach((text, column) => {
        if (i++ < listed.length) return;
        const cell = make(column ? 'i' : 'span', '', list);
        const move = typeof text === 'string';
        cell.textContent = move ? text : '…';
        if (column && move) cells.push(cell);
      });
    }
    listed = texts;
    const on = props.at ?? cells.length;
    cells.forEach((c, i) => c.classList.toggle('on', i === on - 1));
    // Keep the move in view without moving the page.
    const now = cells[on - 1];
    if (!now) list.scrollTop = 0;
    else if (on === cells.length) list.scrollTop = list.scrollHeight;
    else {
      const box = list.getBoundingClientRect();
      const row = now.getBoundingClientRect();
      if (row.top < box.top || row.bottom > box.bottom) list.scrollTop += row.top - box.top - box.height / 2;
    }
  }

  function draw(next) {
    props = next;
    received = performance.now();
    const clickable = !!props['on-click'];
    main.classList.toggle('click', clickable);
    main.tabIndex = clickable ? 0 : -1;
    main.setAttribute('role', clickable ? 'button' : 'img');
    main.setAttribute('aria-label', `${props.white || 'White'} against ${props.black || 'Black'}${props.note ? `: ${props.note}` : ''}`);
    white.name.textContent = props.white ?? '';
    black.name.textContent = props.black ?? '';
    drawBoard(props.squares);
    [props.from, props.to].forEach((sq, i) => {
      hot[i].hidden = !(sq >= 0);
      if (sq >= 0) place(hot[i], sq);
    });
    bar.hidden = typeof props.eval !== 'number';
    if (typeof props.eval === 'number') level.style.height = `${share(props.eval)}%`;
    white.note.textContent = props.note || '';
    root.classList.toggle('tile', !props.moves);
    root.classList.toggle('large', !!props.moves);
    drawClocks();
    drawMoves(props.moves);
  }

  draw(props);
  const timer = setInterval(() => props.playing && drawClocks(), 100);
  return {
    update: draw,
    destroy() {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    },
  };
}
