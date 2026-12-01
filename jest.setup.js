/* global __dirname, jest */
// The compendium is fetched over HTTP in the app; in tests it is read from
// public/pf2e-data on disk.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, 'public');

globalThis.fetch = jest.fn(async (input) => {
  const path = String(input).replace(/^https?:\/\/[^/]+/, '');
  try {
    const body = readFileSync(join(root, path), 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(body) };
  } catch {
    return { ok: false, status: 404, json: async () => ({}) };
  }
});
