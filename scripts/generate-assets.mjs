#!/usr/bin/env node
/**
 * Renders the app icon, Android adaptive icon layers, splash and favicon from
 * the emblem geometry in src/components/app/logoGeometry.ts.
 * Requires `rsvg-convert` (librsvg): brew install librsvg / apt install librsvg2-bin.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets/images');
const tmp = mkdtempSync(join(tmpdir(), 'ricota-assets-'));

// Same math as logoGeometry.ts (kept dependency-free on purpose).
const C = 50,
  R = 34,
  r = 18;
const pt = (radius, deg) =>
  [C + radius * Math.cos((deg * Math.PI) / 180), C + radius * Math.sin((deg * Math.PI) / 180)].map((n) =>
    n.toFixed(2),
  );
const HEX = [-90, -30, 30, 90, 150, 210].map((d) => pt(R, d));
const TRI = [-90, 30, 150].map((d) => pt(r, d));
const P = (p) => p.join(',');
const hexPath = `M${HEX.map(P).join(' L')} Z`;
const triPath = `M${TRI.map(P).join(' L')} Z`;
const pairs = [
  [0, 0],
  [0, 1],
  [0, 5],
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 3],
  [2, 4],
  [2, 5],
];
const facetPath = pairs.map(([t, h]) => `M${P(TRI[t])} L${P(HEX[h])}`).join(' ');

const defs = `
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F6D08A"/><stop offset="0.55" stop-color="#E0A43F"/><stop offset="1" stop-color="#8A5D14"/>
    </linearGradient>
    <radialGradient id="bg" cx="0.5" cy="0.42" r="0.75">
      <stop offset="0" stop-color="#2E2721"/><stop offset="0.6" stop-color="#1C1814"/><stop offset="1" stop-color="#0F0D0B"/>
    </radialGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#E0A43F" stop-opacity="0.35"/><stop offset="1" stop-color="#E0A43F" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

const emblem = (mono = false) => {
  const stroke = mono ? '#FFFFFF' : 'url(#gold)';
  const face = mono ? 'none' : '#231E19';
  return `
  <circle cx="50" cy="50" r="46" fill="none" stroke="${stroke}" stroke-width="2.5"/>
  <circle cx="50" cy="50" r="41.5" fill="none" stroke="${mono ? '#FFFFFF' : '#B87F22'}" stroke-opacity="0.5" stroke-width="1" stroke-dasharray="2 3"/>
  <path d="${hexPath}" fill="${face}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
  <path d="${facetPath}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="${triPath}" fill="${mono ? '#FFFFFF' : 'url(#gold)'}" fill-opacity="${mono ? 1 : 0.2}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`;
};

const svg = (inner, { background = true, scale = 1 } = {}) => {
  const offset = (100 - 100 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024">${defs}
  ${background ? '<rect width="100" height="100" fill="url(#bg)"/><circle cx="50" cy="50" r="40" fill="url(#glow)"/>' : ''}
  <g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g></svg>`;
};

const render = (name, content, size) => {
  const file = join(tmp, `${name}.svg`);
  writeFileSync(file, content);
  execFileSync('rsvg-convert', [
    '-w',
    String(size),
    '-h',
    String(size),
    '-o',
    join(out, `${name}.png`),
    file,
  ]);
  process.stdout.write(`✓ ${name}.png (${size}px)\n`);
};

render('icon', svg(emblem(), { scale: 0.78 }), 1024);
render('android-icon-foreground', svg(emblem(), { background: false, scale: 0.58 }), 1024);
render('android-icon-monochrome', svg(emblem(true), { background: false, scale: 0.58 }), 1024);
render('splash-icon', svg(emblem(), { background: false, scale: 0.9 }), 1024);
render('favicon', svg(emblem(), { scale: 0.86 }), 196);
