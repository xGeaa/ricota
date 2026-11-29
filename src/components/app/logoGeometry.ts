/**
 * Geometry of the Ricota emblem (a d20 seen face-on inside a seal ring).
 * Shared by the in-app <Logo/> and scripts/generate-assets.mjs.
 */
const C = 50;
const R = 34;
const r = 18;

const point = (radius: number, deg: number): [number, number] => {
  const rad = (deg * Math.PI) / 180;
  return [
    Math.round((C + radius * Math.cos(rad)) * 100) / 100,
    Math.round((C + radius * Math.sin(rad)) * 100) / 100,
  ];
};

export const HEX = [-90, -30, 30, 90, 150, 210].map((d) => point(R, d));
export const TRI = [-90, 30, 150].map((d) => point(r, d));

const p = ([x, y]: [number, number]) => `${x},${y}`;

export const hexPath = `M${HEX.map(p).join(' L')} Z`;
export const triPath = `M${TRI.map(p).join(' L')} Z`;

/** Lines from each inner-triangle vertex to its three nearest hexagon vertices. */
export const facetPath = (() => {
  const [t0, t1, t2] = TRI as [[number, number], [number, number], [number, number]];
  const h = HEX as [number, number][];
  const pairs: [[number, number], [number, number]][] = [
    [t0, h[0]!],
    [t0, h[1]!],
    [t0, h[5]!],
    [t1, h[1]!],
    [t1, h[2]!],
    [t1, h[3]!],
    [t2, h[3]!],
    [t2, h[4]!],
    [t2, h[5]!],
  ];
  return pairs.map(([a, b]) => `M${p(a)} L${p(b)}`).join(' ');
})();
