#!/usr/bin/env node
/**
 * Imports the small PF2e tables bundled with the app (ancestries, heritages,
 * backgrounds, class options) from a checkout of the Foundry VTT pf2e system
 * (https://github.com/foundryvtt/pf2e) into compact JSON tables under
 * src/rules/data/pf2e/.
 *
 * Only mechanics are kept (names, numbers, traits, prerequisites). No rules
 * text is copied: the app links to Archives of Nethys for descriptions.
 * Game mechanics are used under the ORC License / OGL 1.0a; see
 * docs/DECISIONS.md for the attribution notice.
 *
 * Usage:
 *   git clone --depth 1 --filter=blob:none --sparse https://github.com/foundryvtt/pf2e.git ../pf2e
 *   (cd ../pf2e && git sparse-checkout set --no-cone 'packs/pf2e/ancestries/*' \
 *     'packs/pf2e/heritages/*' 'packs/pf2e/backgrounds/*' 'packs/pf2e/feats/*' \
 *     'packs/pf2e/equipment/*' 'packs/pf2e/class-features/*')
 *   node scripts/import-pf2e.mjs ../pf2e
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('Usage: node scripts/import-pf2e.mjs <path-to-foundry-pf2e>');
  process.exit(1);
}
const packs = join(root, 'packs', 'pf2e');
const out = join(import.meta.dirname, '..', 'src', 'rules', 'data', 'pf2e');
mkdirSync(out, { recursive: true });

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SKILLS = new Set([
  'acrobatics',
  'arcana',
  'athletics',
  'crafting',
  'deception',
  'diplomacy',
  'intimidation',
  'medicine',
  'nature',
  'occultism',
  'performance',
  'religion',
  'society',
  'stealth',
  'survival',
  'thievery',
]);
/** Classes the app models; feats and subclass options are limited to these. */
const APP_CLASSES = [
  'alchemist',
  'barbarian',
  'bard',
  'champion',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'ranger',
  'rogue',
  'sorcerer',
  'wizard',
];
const SUBCLASS_TAGS = {
  'alchemist-research-field': 'alchemist',
  'barbarian-instinct': 'barbarian',
  'bard-muse': 'bard',
  'champion-cause': 'champion',
  'cleric-doctrine': 'cleric',
  'druid-order': 'druid',
  'ranger-hunters-edge': 'ranger',
  'rogue-racket': 'rogue',
  'sorcerer-bloodline': 'sorcerer',
  'wizard-arcane-school': 'wizard',
  'wizard-arcane-thesis': 'wizard',
};

function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else if (name.endsWith('.json') && !name.startsWith('_')) files.push(path);
  }
  return files.sort();
}

function load(pack) {
  return walk(join(packs, pack)).flatMap((path) => {
    const doc = JSON.parse(readFileSync(path, 'utf8'));
    return doc && typeof doc === 'object' && !Array.isArray(doc) && doc.system
      ? [{ ...doc, _path: relative(join(packs, pack), path) }]
      : [];
  });
}

const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
    .replace(/-$/, '');

const rarityOf = (s) => s.traits?.rarity ?? 'common';
const sourceOf = (s) => (s.publication?.title ?? '').replace(/^Pathfinder\s+/, '');

/** Unique ids within one table (slug collisions get a numeric suffix). */
function uniqueIds(rows) {
  const seen = new Map();
  for (const row of rows) {
    const base = row.id;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    if (n > 0) row.id = `${base.slice(0, 37)}-${n + 1}`;
  }
  return rows;
}

function write(name, data) {
  const json = JSON.stringify(data);
  writeFileSync(join(out, `${name}.json`), `${json}\n`);
  console.log(
    `${name}.json  ${Array.isArray(data) ? data.length : Object.keys(data).length} entries  ${(json.length / 1024).toFixed(0)} KB`,
  );
}

// ---------------------------------------------------------------------------
// Ancestries and heritages
// ---------------------------------------------------------------------------
const SIZE = { tiny: 'tiny', sm: 'small', med: 'medium', lg: 'large' };
const VISION = { normal: 'normal', 'low-light-vision': 'low-light', darkvision: 'darkvision' };

const heritages = uniqueIds(
  load('heritages').flatMap((doc) => {
    const s = doc.system;
    // Beginner Box duplicates of Player Core heritages.
    if (/\(BB\)$/.test(doc.name)) return [];
    return [
      {
        id: slug(doc.name),
        name: doc.name,
        ancestry: s.ancestry?.slug ?? null,
        rarity: rarityOf(s),
        source: sourceOf(s),
      },
    ];
  }),
);

const ancestries = load('ancestries').map((doc) => {
  const s = doc.system;
  const boosts = [];
  for (const entry of Object.values(s.boosts ?? {})) {
    const value = entry.value ?? [];
    if (value.length >= 6) boosts.push('free');
    else if (value.length === 1 && ABILITIES.includes(value[0])) boosts.push(value[0]);
  }
  const flaws = Object.values(s.flaws ?? {}).flatMap((entry) =>
    (entry.value ?? []).length === 1 ? entry.value : [],
  );
  const id = slug(doc.name);
  return {
    id,
    name: doc.name,
    hp: s.hp,
    size: SIZE[s.size] ?? 'medium',
    speed: s.speed,
    boosts,
    flaws,
    vision: VISION[s.vision] ?? 'normal',
    rarity: rarityOf(s),
    traits: (s.traits?.value ?? []).filter((t) => t !== id),
    languages: s.languages?.value ?? [],
    source: sourceOf(s),
    heritages: heritages.filter((h) => h.ancestry === id).map((h) => h.id),
  };
});

const missing = heritages.filter((h) => h.ancestry && !ancestries.some((a) => a.id === h.ancestry));
if (missing.length) console.warn('Heritages without ancestry:', missing.map((h) => h.id).join(', '));

write('ancestries', ancestries);
write('heritages', heritages);

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------
const loreId = (lore) => slug(lore.replace(/\s+Lore$/i, ''));
const backgrounds = uniqueIds(
  load('backgrounds').flatMap((doc) => {
    const s = doc.system;
    const choice = s.boosts?.['0']?.value ?? [];
    if (!choice.length || choice.length >= 6) return [];
    return [
      {
        id: slug(doc.name),
        name: doc.name,
        boosts: choice.filter((a) => ABILITIES.includes(a)),
        skills: (s.trainedSkills?.value ?? []).filter((k) => SKILLS.has(k)),
        lores: (s.trainedSkills?.lore ?? []).map((lore) => ({ id: loreId(lore), name: lore })),
        feats: Object.values(s.items ?? {})
          .filter((item) => String(item.uuid ?? '').includes('feats-srd'))
          .map((item) => item.name),
        rarity: rarityOf(s),
        source: sourceOf(s),
      },
    ];
  }),
);
write('backgrounds', backgrounds);

// ---------------------------------------------------------------------------
// Class options (feats and equipment live in the compendium: build-compendium.mjs)
// ---------------------------------------------------------------------------
const ACTIONS = { action: null, reaction: 'reaction', free: 'free', passive: null };
const actionsOf = (s) => {
  const type = s.actionType?.value;
  if (type === 'action') return String(s.actions?.value ?? 1);
  return ACTIONS[type] ?? null;
};

const ancestryIds = new Set(ancestries.map((a) => a.id));
const versatileIds = new Set(heritages.filter((h) => !h.ancestry).map((h) => h.id));
const featCategories = new Set(['ancestry', 'class', 'skill', 'general']);

const subclasses = uniqueIds(
  load('class-features').flatMap((doc) => {
    const s = doc.system;
    const tag = (s.traits?.otherTags ?? []).find((t) => SUBCLASS_TAGS[t]);
    if (!tag) return [];
    const skills = (s.rules ?? []).flatMap((rule) => {
      const match =
        rule.key === 'ActiveEffectLike' && typeof rule.path === 'string'
          ? /^system\.skills\.([a-z]+)\.rank$/.exec(rule.path)
          : null;
      return match && SKILLS.has(match[1]) && Number(rule.value) >= 1 ? [match[1]] : [];
    });
    // Sorcerer bloodlines name their tradition in their rule elements.
    const traditions = [
      ...new Set(JSON.stringify(s.rules ?? []).match(/\b(arcane|divine|occult|primal)\b/g) ?? []),
    ];
    const tradition =
      tag === 'sorcerer-bloodline' ? (traditions.length === 1 ? traditions[0] : 'choice') : undefined;
    return [
      {
        id: slug(doc.name.replace(/^Bloodline:\s*/, '')),
        name: doc.name.replace(/^Bloodline:\s*/, ''),
        class: SUBCLASS_TAGS[tag],
        group: tag,
        skills: [...new Set(skills)],
        ...(tradition ? { tradition } : {}),
        rarity: rarityOf(s),
        source: sourceOf(s),
      },
    ];
  }),
).sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
write('subclasses', subclasses);
