// controls.js -- The 'maui/controls element (see src/maui/ui.eta): a row of
// buttons of one size, each an icon with its name under it.
//
// Props:
//   label      what the row is for, for screen readers
//   buttons    [icon, name, key] for each, from the left: an icon from ICONS,
//              and a key that does the same, if any, shown when pointed at
//   on-press   called with { index }, which button it was
const CSS = `
.mc { display: flex; flex-wrap: wrap; gap: 6px; }
.mc .button { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 86px; height: 44px; padding: 0; }
.mc .button span { font-size: 10px; line-height: 1; font-weight: 500; white-space: nowrap; color: var(--text-secondary); pointer-events: none; }
.mc svg { width: 16px; height: 16px; fill: currentColor; pointer-events: none; }
`;

// Each is drawn in a square of 16.
const ICONS = {
  all: 'M7.5 2.5 9 4 6 7h8v2H6l3 3-1.5 1.5L2 8z',
  previous: 'M7.5 3 9 4.5 5.5 8 9 11.5 7.5 13l-5-5zM13 3l1.5 1.5L11 8l3.5 3.5L13 13 8 8z',
  next: 'M8.5 3 7 4.5 10.5 8 7 11.5 8.5 13l5-5zM3 3 1.5 4.5 5 8l-3.5 3.5L3 13l5-5z',
  download: 'M7 2h2v5h3l-4 4-4-4h3zM2 12.5h12V14H2z',
  start: 'M2 3h2v10H2zM14 3v10L5 8z',
  play: 'M4 2.5v11L13.5 8z',
  pause: 'M4 3h3v10H4zM9 3h3v10H9z',
  end: 'M12 3h2v10h-2zM2 3v10l9-5z',
  back: 'M10.5 2.5 12 4 8 8l4 4-1.5 1.5L5 8z',
  forward: 'M5.5 2.5 4 4l4 4-4 4 1.5 1.5L11 8z',
};

const SVG = 'http://www.w3.org/2000/svg';

export default function mount(el, props, emit) {
  if (!document.getElementById('maui-controls-css')) {
    const style = document.createElement('style');
    style.id = 'maui-controls-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const root = document.createElement('div');
  root.className = 'mc';
  root.setAttribute('role', 'group');
  el.append(root);

  const make = (index) => {
    const button = document.createElement('button');
    button.className = 'button';
    button.setAttribute('type', 'button');
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    svg.append(path);
    const name = document.createElement('span');
    button.append(svg, name);
    button.addEventListener('click', () => emit(props['on-press'], { index }));
    root.append(button);
    return { button, path, name };
  };

  // A button changes in place, so that the one pressed keeps the focus.
  const views = [];
  const draw = (next) => {
    props = next;
    root.setAttribute('aria-label', props.label ?? '');
    const buttons = props.buttons ?? [];
    while (views.length > buttons.length) views.pop().button.remove();
    buttons.forEach(([icon, name, key], i) => {
      const view = (views[i] ??= make(i));
      view.path.setAttribute('d', ICONS[icon] ?? '');
      view.name.textContent = name;
      view.button.setAttribute('title', key ? `${name} (${key})` : name);
    });
  };
  draw(props);
  return { update: draw };
}
