#!/usr/bin/env node
/**
 * Builds Ricota's in-app compendium (bestiary, spells, feats, items,
 * ancestries, heritages, backgrounds, deities, actions) from a checkout of the
 * Foundry VTT pf2e system (https://github.com/foundryvtt/pf2e).
 *
 * Output: public/pf2e-data/v1/<kind>/index.json (compact rows for lists and
 * search) and <kind>/<n>.json (full entries in shards). The web build serves
 * them as static files.
 *
 * Only documents published under the ORC License or the OGL 1.0a are kept.
 * Descriptions are converted from Foundry HTML to a small Markdown subset:
 * paragraphs, **bold**, _italic_, "- " lists, "### " headings, "---" rules,
 * "| a | b |" table rows and [label](kind/id) links between entries.
 *
 * Usage (after the sparse checkout described in scripts/import-pf2e.mjs, plus
 * 'packs/pf2e/spells/*', the bestiary packs below, 'packs/pf2e/deities/*',
 * 'packs/pf2e/actions/*' and '/static/lang/*.json'):
 *   node scripts/build-compendium.mjs ../pf2e
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('Usage: node scripts/build-compendium.mjs <path-to-foundry-pf2e>');
  process.exit(1);
}
const packs = join(root, 'packs', 'pf2e');
const out = join(import.meta.dirname, '..', 'public', 'pf2e-data', 'v1');

const BESTIARIES = [
  'pathfinder-monster-core',
  'pathfinder-monster-core-2',
  'pathfinder-npc-core',
  'pathfinder-bestiary',
  'pathfinder-bestiary-2',
  'pathfinder-bestiary-3',
  'lost-omens-bestiary',
  'howl-of-the-wild-bestiary',
  'rage-of-elements-bestiary',
  'book-of-the-dead-bestiary',
  'pathfinder-dark-archive',
  'npc-gallery',
];
const LICENSES = new Set(['ORC', 'OGL']);
const SHARD = { creatures: 40, items: 120, feats: 150, spells: 100 };

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------
function walk(dir) {
  let files = [];
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return files;
  }
  for (const name of names) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files = files.concat(walk(path));
    else if (name.endsWith('.json') && !name.startsWith('_')) files.push(path);
  }
  return files.sort();
}

const publicationOf = (doc) => doc.system?.publication ?? doc.system?.details?.publication ?? {};

function load(pack) {
  return walk(join(packs, pack)).flatMap((path) => {
    const doc = JSON.parse(readFileSync(path, 'utf8'));
    if (!doc || typeof doc !== 'object' || Array.isArray(doc) || !doc.system) return [];
    if (!LICENSES.has(publicationOf(doc).license)) return [];
    return [{ ...doc, _pack: pack, _path: relative(packs, path) }];
  });
}

const lang = {};
for (const file of ['en.json', 're-en.json', 'action-en.json']) {
  try {
    const data = JSON.parse(readFileSync(join(root, 'static', 'lang', file), 'utf8'));
    mergeDeep(lang, data);
  } catch {
    // optional file
  }
}
function mergeDeep(dst, src) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) mergeDeep((dst[k] ??= {}), v);
    else dst[k] = v;
  }
}
const localize = (key) =>
  key.split('.').reduce((d, k) => (d && typeof d === 'object' ? d[k] : undefined), lang);

// ---------------------------------------------------------------------------
// Ids and cross-links
// ---------------------------------------------------------------------------
const slug = (name) =>
  String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .replace(/-$/, '');

/** kind -> docs, filled before any description is converted. */
const docs = {};
/** "kind|lowercase name" and Foundry _id -> { kind, id } */
const byName = new Map();
const byFoundryId = new Map();

function register(kind, list) {
  const seen = new Map();
  docs[kind] = list.map((doc) => {
    const base = slug(doc.name) || 'x';
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const id = n === 1 ? base : `${base}-${n}`;
    const ref = { kind, id };
    if (!byName.has(`${kind}|${doc.name.toLowerCase()}`))
      byName.set(`${kind}|${doc.name.toLowerCase()}`, ref);
    if (doc._id) byFoundryId.set(doc._id, ref);
    return { ...doc, _id2: id };
  });
}

/** Foundry compendium names -> our kinds. */
const PACK_KIND = {
  actionspf2e: 'actions',
  'spells-srd': 'spells',
  'feats-srd': 'feats',
  'equipment-srd': 'items',
  deities: 'deities',
  backgrounds: 'backgrounds',
  ancestries: 'ancestries',
  heritages: 'heritages',
  conditionitems: 'conditions',
};
for (const b of BESTIARIES) PACK_KIND[b] = 'creatures';

function resolveUuid(uuid) {
  // Compendium.pf2e.<pack>.<Item|Actor>.<name or id>
  const parts = uuid.split('.');
  const pack = parts[2];
  const last = parts.slice(4).join('.') || parts[parts.length - 1];
  const kind = PACK_KIND[pack];
  const ref = (kind && byName.get(`${kind}|${last.toLowerCase()}`)) || byFoundryId.get(last) || null;
  const looksLikeId = /^[A-Za-z0-9]{16}$/.test(last);
  return { ref, name: looksLikeId ? null : last };
}

// ---------------------------------------------------------------------------
// HTML + Foundry enrichers -> Markdown subset
// ---------------------------------------------------------------------------
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Finds `opener` ... matching ']' (bracket-balanced) and an optional {label}. */
function replaceBalanced(text, opener, close, handler) {
  let result = '';
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf(opener, i);
    if (start === -1) break;
    result += text.slice(i, start);
    let depth = 0;
    let j = start + opener.length;
    const openChar = '[';
    // opener already contains the first '[' (or '[['); count it
    depth = (opener.match(/\[/g) ?? []).length;
    while (j < text.length && depth > 0) {
      if (text[j] === openChar) depth++;
      else if (text[j] === ']') depth--;
      j++;
    }
    const body = text.slice(start + opener.length, j - close.length);
    let label = null;
    if (text[j] === '{') {
      const end = text.indexOf('}', j);
      if (end !== -1) {
        label = text.slice(j + 1, end);
        j = end + 1;
      }
    }
    result += handler(body, label);
    i = j;
  }
  return result + text.slice(i);
}

const TEMPLATE = {
  burst: 'burst',
  cone: 'cone',
  line: 'line',
  emanation: 'emanation',
  square: 'square',
  cube: 'cube',
  cylinder: 'cylinder',
};

function params(body) {
  const out = { _: [] };
  for (const part of body.split('|')) {
    const idx = part.indexOf(':');
    if (idx === -1) out._.push(part.trim());
    else out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

function damageText(body) {
  const [formulaPart] = body.split('|');
  // split on top-level commas
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of formulaPart) {
    if (ch === '[' || ch === '(') depth++;
    if (ch === ']' || ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts
    .map((p) => {
      const m = /^(.*)\[([^\]]*)\]$/.exec(p.trim());
      let formula = (m ? m[1] : p).trim();
      const types = m ? m[2].split(',').map((x) => x.trim()) : [];
      while (formula.startsWith('(') && formula.endsWith(')')) formula = formula.slice(1, -1);
      formula = formula.replace(/\[([a-z-]+)\]/g, ' $1').replace(/[{}]/g, '');
      return [formula, ...types].join(' ');
    })
    .join(' plus ');
}

function enrich(text, depth = 0) {
  if (depth > 3 || !text) return text ?? '';
  let t = text;
  t = replaceBalanced(t, '@Localize[', ']', (body) => enrich(String(localize(body) ?? ''), depth + 1));
  t = replaceBalanced(t, '@UUID[', ']', (body, label) => {
    const { ref, name } = resolveUuid(body);
    const text = label ?? name ?? '';
    if (!text) return '';
    return ref ? `[${text.replace(/[[\]]/g, '')}](${ref.kind}/${ref.id})` : text;
  });
  t = replaceBalanced(t, '@Check[', ']', (body, label) => {
    if (label) return label;
    const p = params(body);
    const type = p.type ?? p._[0] ?? '';
    const basic = p.basic === 'true' || p._.includes('basic');
    const name = cap(type.replace(/-/g, ' '));
    const kind = ['fortitude', 'reflex', 'will'].includes(type) ? 'save' : 'check';
    return `${p.dc && /^\d+$/.test(p.dc) ? `DC ${p.dc} ` : ''}${basic ? 'basic ' : ''}${name} ${kind}`.trim();
  });
  t = replaceBalanced(t, '@Damage[', ']', (body, label) => label ?? damageText(body));
  t = replaceBalanced(t, '@Template[', ']', (body, label) => {
    if (label) return label;
    const p = params(body);
    const type = TEMPLATE[p.type ?? p._[0]] ?? p.type ?? p._[0] ?? '';
    return p.distance ? `${p.distance}-foot ${type}` : type;
  });
  t = replaceBalanced(t, '@Embed[', ']', () => '');
  t = replaceBalanced(t, '[[/', ']]', (body, label) => {
    if (label) return label;
    const space = body.indexOf(' ');
    const cmd = space === -1 ? body : body.slice(0, space);
    let rest = space === -1 ? '' : body.slice(space + 1);
    if (cmd === 'act') return cap(rest.split(/\s/)[0].replace(/-/g, ' '));
    rest = rest.replace(/#.*$/, '').trim();
    return damageText(rest.replace(/^\{|\}$/g, ''));
  });
  return t;
}

const ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  hellip: '…',
  times: '×',
  minus: '−',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
};
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

function toMd(html) {
  if (!html) return '';
  let s = enrich(String(html));
  s = s.replace(/\r/g, '');
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  // tables: one "| a | b |" line per row
  s = s.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) =>
      [...r[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => inline(c[1])),
    );
    return `\n\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n\n`;
  });
  s = s.replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (_, x) => `\n\n### ${inline(x)}\n\n`);
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, x) => `\n- ${inline(x).replace(/\n+/g, ' ')}`);
  s = s.replace(/<\/?(ul|ol)[^>]*>/gi, '\n\n');
  s = s.replace(/<hr[^>]*>/gi, '\n\n---\n\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, x) => `\n\n${inline(x)}\n\n`);
  s = inline(s);
  return s
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^(---\n\n)+|(\n\n---)+$/g, '')
    .trim();
}

function inline(html) {
  return decode(
    html
      .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, x) => (x.trim() ? `**${x.trim()}** ` : ''))
      .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, x) => (x.trim() ? `_${x.trim()}_` : ''))
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\*\* ([.,;:)])/g, '**$1')
    .replace(/[ \t]+/g, ' ');
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
const sourceOf = (doc) => (publicationOf(doc).title ?? '').replace(/^Pathfinder\s+/, '');
const rarityOf = (s) => s.traits?.rarity ?? 'common';
const traitsOf = (s) => s.traits?.value ?? [];
const actionsOf = (s) => {
  const type = s.actionType?.value ?? s.time?.value;
  if (type === 'action') return String(s.actions?.value ?? 1);
  if (type === 'reaction' || type === 'free') return type;
  return null;
};
const priceCp = (s) => {
  const v = s.price?.value ?? {};
  return (v.pp ?? 0) * 1000 + (v.gp ?? 0) * 100 + (v.sp ?? 0) * 10 + (v.cp ?? 0);
};
const bulkOf = (s) => {
  const v = s.bulk?.value ?? 0;
  return v === 0.1 || v === 'L' ? 0.1 : Number(v) || 0;
};
const DAMAGE = { bludgeoning: 'B', piercing: 'P', slashing: 'S' };
const SIZE = { tiny: 'tiny', sm: 'small', med: 'medium', lg: 'large', huge: 'huge', grg: 'gargantuan' };
const compact = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0),
    ),
  );

// ---------------------------------------------------------------------------
// Register every kind first so descriptions can link to each other
// ---------------------------------------------------------------------------
const creatureDocs = BESTIARIES.flatMap((p) => load(p)).filter((d) => d.type === 'npc');
register('creatures', creatureDocs);
register(
  'spells',
  load('spells').filter((d) => d.type === 'spell'),
);
register(
  'feats',
  load('feats').filter((d) => d.type === 'feat'),
);
register(
  'items',
  load('equipment').filter((d) =>
    ['weapon', 'armor', 'shield', 'equipment', 'consumable', 'treasure', 'backpack', 'kit', 'ammo'].includes(
      d.type,
    ),
  ),
);
register('ancestries', load('ancestries'));
register('heritages', load('heritages'));
register('backgrounds', load('backgrounds'));
register(
  'deities',
  load('deities').filter((d) => d.type === 'deity'),
);
register(
  'actions',
  load('actions').filter((d) => d.type === 'action'),
);

// ---------------------------------------------------------------------------
// Builders: [indexRow, fullEntry]
// ---------------------------------------------------------------------------
function creature(doc) {
  const s = doc.system;
  const a = s.attributes ?? {};
  const items = doc.items ?? [];
  const spellsByEntry = new Map();
  for (const it of items.filter((i) => i.type === 'spell')) {
    const entry = it.system.location?.value;
    if (!entry) continue;
    const list = spellsByEntry.get(entry) ?? [];
    const cantrip = (it.system.traits?.value ?? []).includes('cantrip');
    const rank = it.system.location?.heightenedLevel ?? it.system.level?.value ?? 1;
    const ref = byName.get(`spells|${it.name.toLowerCase()}`);
    list.push({ n: it.name, r: rank, c: cantrip || undefined, id: ref?.id });
    spellsByEntry.set(entry, list);
  }
  const strikes = items
    .filter((i) => i.type === 'melee')
    .map((i) => {
      const m = i.system;
      const dmg = Object.values(m.damageRolls ?? {})
        .map((d) =>
          [d.damage, d.category === 'persistent' ? 'persistent' : '', d.damageType].filter(Boolean).join(' '),
        )
        .join(' plus ');
      const effects = (m.attackEffects?.value ?? []).map((e) => cap(String(e).replace(/-/g, ' ')));
      const traits = traitsOf(m);
      return compact({
        n: i.name,
        b: m.bonus?.value ?? 0,
        r: traits.some((t) => t.startsWith('range')) || !!m.range ? 1 : undefined,
        ri: m.range?.increment ?? null,
        t: traits,
        d: [dmg, ...effects].filter(Boolean).join(' plus '),
      });
    });
  const abilities = items
    .filter((i) => i.type === 'action')
    .map((i) =>
      compact({
        n: i.name,
        a: actionsOf(i.system),
        t: traitsOf(i.system),
        c: i.system.category ?? 'offensive',
        md: toMd(i.system.description?.value),
      }),
    );
  const casting = items
    .filter((i) => i.type === 'spellcastingEntry')
    .map((i) =>
      compact({
        n: i.name,
        dc: i.system.spelldc?.dc ?? null,
        atk: i.system.spelldc?.value ?? null,
        trad: i.system.tradition?.value,
        kind: i.system.prepared?.value,
        spells: (spellsByEntry.get(i._id) ?? []).sort((x, y) => (x.c ? 0 : x.r) - (y.c ? 0 : y.r)),
      }),
    );
  const lores = items
    .filter((i) => i.type === 'lore')
    .map((i) => ({ n: i.name, v: i.system.mod?.value ?? 0 }));
  const gear = items
    .filter((i) =>
      ['weapon', 'armor', 'shield', 'equipment', 'consumable', 'treasure', 'backpack'].includes(i.type),
    )
    .map((i) => i.name);
  const level = s.details?.level?.value ?? 0;
  const size = SIZE[s.traits?.size?.value] ?? 'medium';
  const row = compact({
    id: doc._id2,
    n: doc.name,
    l: level,
    z: size,
    r: rarityOf(s),
    t: traitsOf(s),
    hp: a.hp?.max ?? 0,
    ac: a.ac?.value ?? 0,
    src: sourceOf(doc),
  });
  const entry = compact({
    ...row,
    md: toMd(s.details?.publicNotes),
    per: s.perception?.mod ?? 0,
    sen: (s.perception?.senses ?? []).map((x) =>
      [
        x.type?.replace(/-/g, ' '),
        x.acuity && x.acuity !== 'precise' ? `(${x.acuity})` : '',
        x.range ? `${x.range} feet` : '',
      ]
        .filter(Boolean)
        .join(' '),
    ),
    perd: s.perception?.details,
    lang: [...(s.details?.languages?.value ?? []), s.details?.languages?.details].filter(Boolean),
    sk: [
      ...Object.entries(s.skills ?? {}).map(([k, v]) => ({ n: cap(k), v: v.base ?? v.value ?? 0 })),
      ...lores,
    ],
    ab: ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => s.abilities?.[k]?.mod ?? 0),
    gear,
    acd: a.ac?.details,
    sv: [s.saves?.fortitude?.value ?? 0, s.saves?.reflex?.value ?? 0, s.saves?.will?.value ?? 0],
    svd: a.allSaves?.value,
    hpd: a.hp?.details,
    imm: (a.immunities ?? []).map((x) => x.type?.replace(/-/g, ' ')),
    weak: (a.weaknesses ?? []).map((x) => `${x.type?.replace(/-/g, ' ')} ${x.value}`),
    res: (a.resistances ?? []).map(
      (x) =>
        `${x.type?.replace(/-/g, ' ')} ${x.value}${x.exceptions?.length ? ` (except ${x.exceptions.join(', ')})` : ''}`,
    ),
    sp: [
      `${a.speed?.value ?? 0} feet`,
      ...(a.speed?.otherSpeeds ?? []).map((o) => `${o.type} ${o.value} feet`),
    ].join(', '),
    st: strikes,
    act: abilities,
    cast: casting,
  });
  return [row, entry];
}

function spell(doc) {
  const s = doc.system;
  const traits = traitsOf(s);
  const area = s.area?.value ? `${s.area.value}-foot ${s.area.type}` : '';
  const save = s.defense?.save?.statistic
    ? `${s.defense.save.basic ? 'basic ' : ''}${s.defense.save.statistic}`
    : (s.defense?.passive?.statistic ?? '');
  const row = compact({
    id: doc._id2,
    n: doc.name,
    l: s.level?.value ?? 1,
    c: traits.includes('cantrip') ? 1 : undefined,
    f: traits.includes('focus') ? 1 : undefined,
    ri: s.ritual ? 1 : undefined,
    tr: s.traits?.traditions ?? [],
    t: traits.filter((x) => x !== 'cantrip' && x !== 'focus'),
    a: s.time?.value ?? '',
    r: rarityOf(s),
    src: sourceOf(doc),
  });
  const entry = compact({
    ...row,
    rng: s.range?.value,
    area,
    tgt: s.target?.value,
    dur: [s.duration?.sustained ? 'sustained' : '', s.duration?.value].filter(Boolean).join(', '),
    def: save,
    cost: s.cost?.value,
    req: s.requirements,
    md: toMd(s.description?.value),
  });
  return [row, entry];
}

function feat(doc) {
  const s = doc.system;
  const row = compact({
    id: doc._id2,
    n: doc.name,
    l: s.level?.value ?? 1,
    ty: s.category,
    t: traitsOf(s),
    a: actionsOf(s),
    pr: (s.prerequisites?.value ?? []).map((p) => p.value).filter(Boolean),
    r: rarityOf(s),
    src: sourceOf(doc),
  });
  const freq = s.frequency?.max ? `${s.frequency.max}/${String(s.frequency.per).replace(/^PT/, '')}` : '';
  return [row, compact({ ...row, freq, md: toMd(s.description?.value) })];
}

function item(doc) {
  const s = doc.system;
  const stats = {};
  if (doc.type === 'weapon') {
    const die = Number(String(s.damage?.die ?? '').replace('d', ''));
    Object.assign(stats, {
      w: compact({
        c: s.category,
        g: s.group,
        die,
        dc: s.damage?.dice ?? 1,
        dt: DAMAGE[s.damage?.damageType] ?? s.damage?.damageType,
        rg: typeof s.range === 'number' ? s.range : null,
        h: String(s.usage?.value ?? '').includes('two-hands') ? 2 : 1,
      }),
    });
  } else if (doc.type === 'armor') {
    Object.assign(stats, {
      ar: compact({
        c: s.category,
        ac: s.acBonus ?? 0,
        dx: s.dexCap ?? null,
        cp: s.checkPenalty ?? 0,
        sp: s.speedPenalty ?? 0,
        st: s.strength == null ? null : 10 + 2 * s.strength,
        g: s.group,
      }),
    });
  } else if (doc.type === 'shield') {
    Object.assign(stats, {
      sh: compact({ ac: s.acBonus ?? 0, hd: s.hardness ?? 0, hp: s.hp?.max ?? 0, sp: s.speedPenalty ?? 0 }),
    });
  }
  const row = compact({
    id: doc._id2,
    n: doc.name,
    l: s.level?.value ?? 0,
    ty: doc.type,
    p: priceCp(s),
    b: bulkOf(s),
    t: traitsOf(s),
    r: rarityOf(s),
    src: sourceOf(doc),
    ...stats,
  });
  const usage = String(s.usage?.value ?? '')
    .replace(/^worn(?=[a-z])/, 'worn ')
    .replace(/-/g, ' ');
  return [row, compact({ ...row, use: usage, md: toMd(s.description?.value) })];
}

function simple(doc, extra = {}) {
  const s = doc.system;
  const row = compact({
    id: doc._id2,
    n: doc.name,
    r: rarityOf(s),
    t: traitsOf(s),
    src: sourceOf(doc),
    ...extra,
  });
  return [row, compact({ ...row, md: toMd(s.description?.value) })];
}

const BUILDERS = {
  creatures: creature,
  spells: spell,
  feats: feat,
  items: item,
  ancestries: (d) =>
    simple(d, {
      hp: d.system.hp,
      z: SIZE[d.system.size] ?? 'medium',
      sp: d.system.speed,
    }),
  heritages: (d) => {
    const anc = d.system.ancestry?.slug
      ? byName.get(`ancestries|${d.system.ancestry.name?.toLowerCase()}`)
      : null;
    return simple(d, { an: anc?.id ?? (d.system.ancestry ? undefined : 'versatile') });
  },
  backgrounds: (d) => simple(d),
  deities: (d) => {
    const s = d.system;
    const [row, entry] = simple(d, { cat: s.category });
    return [
      row,
      compact({
        ...entry,
        font: s.font,
        san: s.sanctification?.what,
        dom: s.domains?.primary,
        alt: s.domains?.alternate,
        sk: s.skill,
        wp: s.weapons,
        attr: s.attribute,
        sp: Object.entries(s.spells ?? {}).map(([rank, uuid]) => {
          const { ref, name } = resolveUuid(String(uuid));
          return compact({ r: Number(rank), n: name, id: ref?.id });
        }),
      }),
    ];
  },
  actions: (d) => simple(d, { a: actionsOf(d.system), cat: d.system.category }),
};

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------
rmSync(out, { recursive: true, force: true });
const manifest = { version: 1, built: new Date().toISOString().slice(0, 10), kinds: {} };
let totalBytes = 0;
for (const [kind, build] of Object.entries(BUILDERS)) {
  const dir = join(out, kind);
  mkdirSync(dir, { recursive: true });
  const size = SHARD[kind] ?? 200;
  const rows = [];
  const shards = [];
  docs[kind].forEach((doc, i) => {
    const [row, entry] = build(doc);
    const shard = Math.floor(i / size);
    rows.push({ ...row, s: shard });
    (shards[shard] ??= {})[row.id] = entry;
  });
  const index = JSON.stringify(rows);
  writeFileSync(join(dir, 'index.json'), index);
  totalBytes += index.length;
  shards.forEach((shard, n) => {
    const json = JSON.stringify(shard);
    totalBytes += json.length;
    writeFileSync(join(dir, `${n}.json`), json);
  });
  manifest.kinds[kind] = { count: rows.length, shards: shards.length };
  console.log(
    `${kind.padEnd(12)} ${String(rows.length).padStart(5)} entries  ${shards.length} shards  index ${(index.length / 1024).toFixed(0)} KB`,
  );
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
writeFileSync(
  join(out, 'NOTICE.txt'),
  `Ricota compendium data
=======================

Game mechanics and rules text in this folder come from material published by
Paizo Inc. under the ORC License (https://paizo.com/orclicense) and the Open
Game License 1.0a (https://opengamingfoundation.org/ogl.html), as packaged by
the Pathfinder Second Edition system for Foundry VTT
(https://github.com/foundryvtt/pf2e, Apache 2.0). Each entry names its source
book. Pathfinder is a trademark of Paizo Inc.; Ricota is not affiliated with,
endorsed or sponsored by Paizo Inc.
`,
);
console.log(`total ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
