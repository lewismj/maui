/* The dial's arithmetic: positions on the arc (0 to 1), values, and what may be typed. */

// Steps such as 0.1 are not exact in binary: round to 12 figures.
const tidy = (v) => Number(v.toPrecision(12));

export const show = (v) => String(tidy(v));

/** Where `v` is on the arc. With `log`, equal turns multiply equally. */
export function toPos(v, p) {
  const x = Math.min(p.max, Math.max(p.min, v));
  return p.log ? Math.log(x / p.min) / Math.log(p.max / p.min) : (x - p.min) / (p.max - p.min);
}

/** The value at `pos`. On a log dial, two significant figures: 130, not 127. */
export function toValue(pos, p) {
  if (!p.log) return p.min + pos * (p.max - p.min);
  return Number((p.min * (p.max / p.min) ** pos).toPrecision(2));
}

/** The nearest step to `v`, in range. Steps are multiples of `step`. */
export function clean(v, p) {
  const onStep = tidy(Math.round(tidy(v / p.step)) * p.step);
  return Math.min(p.max, Math.max(p.min, onStep));
}

export function allowed(p) {
  const kind = p.strict ? `, in steps of ${show(p.step)}` : p.whole ? ', a whole number' : '';
  return `${show(p.min)} to ${show(p.max)}${kind}`;
}

/** What is wrong with the typed text, or ''. */
export function problem(text, p) {
  const v = Number(text);
  const steps = v / p.step;
  const ok =
    /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text) &&
    v >= p.min &&
    v <= p.max &&
    (!p.whole || Number.isInteger(v)) &&
    (!p.strict || Math.abs(steps - Math.round(steps)) < 1e-9);
  return ok ? '' : `Enter ${allowed(p)}.`;
}
