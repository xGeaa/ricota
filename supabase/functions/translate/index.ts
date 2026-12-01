// Ricota · translate
//
// Machine-translates one compendium entry to Spanish with DeepL and stores it
// in public.compendium_translations so every user reads the same cached copy.
//
// Secrets: DEEPL_API_KEY (required), COMPENDIUM_URL (default: the published
// site's /pf2e-data). SUPABASE_URL and the secret key are provided by
// Supabase. verify_jwt is off (config.toml): the function checks the user's
// session itself, which works with both the legacy and the new API keys.
//
// Deploy:  npx supabase functions deploy translate --use-api
//          npx supabase secrets set DEEPL_API_KEY=xxxxxxxx:fx
import { createClient } from 'npm:@supabase/supabase-js@2';

const KINDS = new Set([
  'creatures',
  'spells',
  'feats',
  'items',
  'ancestries',
  'heritages',
  'backgrounds',
  'deities',
  'actions',
]);
const MONTHLY_LIMIT = 450_000; // DeepL Free allows 500k characters a month
const USER_MONTHLY_LIMIT = 120_000;
const COMPENDIUM_URL = (
  Deno.env.get('COMPENDIUM_URL') ?? 'https://ricota.xgea.workers.dev/pf2e-data'
).replace(/\/$/, '');
const GLOSSARY_NAME = 'ricota-pf2e-v1';

// Official Spanish edition terms, so the machine translation stays consistent.
const GLOSSARY: [string, string][] = [
  ['Strike', 'Golpe'],
  ['Stride', 'Zancada'],
  ['Step', 'Paso'],
  ['Seek', 'Buscar'],
  ['Interact', 'Interactuar'],
  ['Raise a Shield', 'Alzar un escudo'],
  ['Shield Block', 'Bloqueo con el escudo'],
  ['Take Cover', 'Ponerse a cubierto'],
  ['Demoralize', 'Desmoralizar'],
  ['Grapple', 'Presa'],
  ['Trip', 'Derribar'],
  ['Shove', 'Empujar'],
  ['Disarm', 'Desarmar'],
  ['Feint', 'Finta'],
  ['Recall Knowledge', 'Recordar conocimiento'],
  ['Sustain', 'Mantener'],
  ['Hide', 'Esconderse'],
  ['Sneak', 'Movimiento furtivo'],
  ['Escape', 'Huir'],
  ['Delay', 'Retrasar'],
  ['Ready', 'Preparar'],
  ['Hit Points', 'Puntos de Golpe'],
  ['Armor Class', 'Clase de Armadura'],
  ['Fortitude', 'Fortaleza'],
  ['Reflex', 'Reflejos'],
  ['Will', 'Voluntad'],
  ['Perception', 'Percepción'],
  ['basic save', 'salvación básica'],
  ['critical success', 'éxito crítico'],
  ['critical failure', 'fallo crítico'],
  ['Critical Success', 'Éxito crítico'],
  ['Critical Failure', 'Fallo crítico'],
  ['Success', 'Éxito'],
  ['Failure', 'Fallo'],
  ['DC', 'CD'],
  ['off-guard', 'desprevenido'],
  ['frightened', 'asustado'],
  ['sickened', 'indispuesto'],
  ['clumsy', 'torpe'],
  ['enfeebled', 'debilitado'],
  ['stupefied', 'estupefacto'],
  ['drained', 'drenado'],
  ['slowed', 'lentificado'],
  ['quickened', 'acelerado'],
  ['stunned', 'aturdido'],
  ['dazzled', 'deslumbrado'],
  ['blinded', 'cegado'],
  ['deafened', 'ensordecido'],
  ['grabbed', 'agarrado'],
  ['restrained', 'neutralizado'],
  ['immobilized', 'inmovilizado'],
  ['prone', 'tumbado'],
  ['fatigued', 'fatigado'],
  ['paralyzed', 'paralizado'],
  ['petrified', 'petrificado'],
  ['unconscious', 'inconsciente'],
  ['dying', 'moribundo'],
  ['wounded', 'herido'],
  ['doomed', 'condenado'],
  ['persistent damage', 'daño persistente'],
  ['spell slot', 'espacio de conjuro'],
  ['cantrip', 'truco'],
  ['Focus Point', 'Punto de Foco'],
  ['Focus Points', 'Puntos de Foco'],
  ['Hero Point', 'Punto de Héroe'],
  ['Bulk', 'Impedimenta'],
  ['reaction', 'reacción'],
  ['free action', 'acción gratuita'],
  ['Heightened', 'Potenciado'],
  ['Trigger', 'Desencadenante'],
  ['Requirements', 'Requisitos'],
  ['Effect', 'Efecto'],
  ['Frequency', 'Frecuencia'],
  ['Activate', 'Activar'],
  ['Access', 'Acceso'],
  ['Prerequisites', 'Prerrequisitos'],
  ['Special', 'Especial'],
];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// --------------------------------------------------------------- markdown ---
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inlineToHtml(s: string): string {
  return esc(s)
    .replace(/\[([^\]]+)\]\(([a-z]+\/[^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])_([^_]+)_/g, '$1<i>$2</i>');
}
export function mdToHtml(md: string): string {
  return md
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (b === '---') return '<hr/>';
      if (b.startsWith('### ')) return `<h3>${inlineToHtml(b.slice(4))}</h3>`;
      const lines = b.split('\n');
      if (lines.every((l) => l.startsWith('- ')))
        return `<ul>${lines.map((l) => `<li>${inlineToHtml(l.slice(2))}</li>`).join('')}</ul>`;
      if (lines.every((l) => l.startsWith('|')))
        return `<table>${lines
          .map(
            (l) =>
              `<tr>${l
                .replace(/^\||\|$/g, '')
                .split('|')
                .map((c) => `<td>${inlineToHtml(c.trim())}</td>`)
                .join('')}</tr>`,
          )
          .join('')}</table>`;
      return `<p>${lines.map(inlineToHtml).join('<br/>')}</p>`;
    })
    .join('');
}
const unesc = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
function inlineToMd(s: string): string {
  return unesc(
    s
      .replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, '[$2]($1)')
      .replace(/<b>([\s\S]*?)<\/b>/g, '**$1**')
      .replace(/<i>([\s\S]*?)<\/i>/g, '_$1_')
      .replace(/<br\s*\/?>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  );
}
export function htmlToMd(html: string): string {
  const out: string[] = [];
  const re =
    /<hr\/?>|<h3>([\s\S]*?)<\/h3>|<ul>([\s\S]*?)<\/ul>|<table>([\s\S]*?)<\/table>|<p>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<hr')) out.push('---');
    else if (m[1] !== undefined) out.push(`### ${inlineToMd(m[1])}`);
    else if (m[2] !== undefined)
      out.push(
        [...m[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((li) => `- ${inlineToMd(li[1] ?? '')}`).join('\n'),
      );
    else if (m[3] !== undefined)
      out.push(
        [...m[3].matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
          .map(
            (tr) =>
              `| ${[...(tr[1] ?? '').matchAll(/<td>([\s\S]*?)<\/td>/g)].map((td) => inlineToMd(td[1] ?? '')).join(' | ')} |`,
          )
          .join('\n'),
      );
    else if (m[4] !== undefined) out.push(inlineToMd(m[4]));
  }
  return out.join('\n\n');
}

// ------------------------------------------------------------------ DeepL ---
const deeplKey = () => Deno.env.get('DEEPL_API_KEY') ?? '';
const deeplBase = () =>
  Deno.env.get('DEEPL_API_URL') ??
  (deeplKey().endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com');
let glossaryId: string | null = null;

async function deepl(path: string, init: RequestInit = {}) {
  const res = await fetch(`${deeplBase()}${path}`, {
    ...init,
    headers: {
      Authorization: `DeepL-Auth-Key ${deeplKey()}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`deepl ${path} ${res.status}`);
  return res.json();
}

async function ensureGlossary(): Promise<string | null> {
  if (glossaryId) return glossaryId;
  try {
    const list = await deepl('/v2/glossaries');
    const found = (list.glossaries ?? []).find((g: { name: string }) => g.name === GLOSSARY_NAME);
    if (found) return (glossaryId = found.glossary_id);
    const created = await deepl('/v2/glossaries', {
      method: 'POST',
      body: JSON.stringify({
        name: GLOSSARY_NAME,
        source_lang: 'en',
        target_lang: 'es',
        entries: GLOSSARY.map(([en, es]) => `${en}\t${es}`).join('\n'),
        entries_format: 'tsv',
      }),
    });
    return (glossaryId = created.glossary_id ?? null);
  } catch {
    return null; // translate without glossary rather than fail
  }
}

async function translateAll(texts: string[]): Promise<string[]> {
  const glossary = await ensureGlossary();
  const out: string[] = [];
  for (let i = 0; i < texts.length; i += 40) {
    const chunk = texts.slice(i, i + 40);
    const res = await deepl('/v2/translate', {
      method: 'POST',
      body: JSON.stringify({
        text: chunk,
        source_lang: 'EN',
        target_lang: 'ES',
        tag_handling: 'html',
        ...(glossary ? { glossary_id: glossary } : {}),
      }),
    });
    out.push(...res.translations.map((t: { text: string }) => t.text));
  }
  return out;
}

// ------------------------------------------------------------- compendium ---
const indexCache = new Map<string, { id: string; s: number }[]>();
async function fetchEntry(kind: string, id: string): Promise<Record<string, unknown> | null> {
  let index = indexCache.get(kind);
  if (!index) {
    const res = await fetch(`${COMPENDIUM_URL}/v1/${kind}/index.json`);
    if (!res.ok) throw new Error(`index ${res.status}`);
    index = await res.json();
    indexCache.set(kind, index!);
  }
  const row = index!.find((r) => r.id === id);
  if (!row) return null;
  const res = await fetch(`${COMPENDIUM_URL}/v1/${kind}/${row.s}.json`);
  if (!res.ok) throw new Error(`shard ${res.status}`);
  const shard = await res.json();
  return shard[id] ?? null;
}

// ---------------------------------------------------------------- handler ---
// Works with the new secret keys (SUPABASE_SECRET_KEYS) and the legacy ones.
function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
  } catch {
    // fall through to the legacy key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!deeplKey()) return json({ error: 'not_configured' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, secretKey(), { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
  if (!auth.user) return json({ error: 'unauthorized' }, 401);

  let body: { kind?: string; id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const kind = String(body.kind ?? '');
  const id = String(body.id ?? '');
  if (!KINDS.has(kind) || !/^[a-z0-9-]{1,80}$/.test(id)) return json({ error: 'bad_request' }, 400);

  const cached = await admin
    .from('compendium_translations')
    .select('data')
    .eq('kind', kind)
    .eq('entry_id', id)
    .eq('lang', 'es')
    .maybeSingle();
  if (cached.data) return json(cached.data.data);

  const entry = await fetchEntry(kind, id);
  if (!entry) return json({ error: 'not_found' }, 404);

  // Texts to translate: the description and, for creatures, every ability.
  const parts: { key: string; md: string }[] = [];
  if (typeof entry.md === 'string' && entry.md) parts.push({ key: 'md', md: entry.md });
  if (Array.isArray(entry.act))
    entry.act.forEach((a: { md?: string }, i: number) => {
      if (a.md) parts.push({ key: `act.${i}`, md: a.md });
    });
  if (!parts.length) return json({});
  const chars = parts.reduce((n, p) => n + p.md.length, 0);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const usage = await admin
    .from('compendium_translations')
    .select('chars, created_by')
    .gte('created_at', monthStart.toISOString());
  const rows = usage.data ?? [];
  const total = rows.reduce((n, r) => n + (r.chars ?? 0), 0);
  const mine = rows.filter((r) => r.created_by === auth.user!.id).reduce((n, r) => n + (r.chars ?? 0), 0);
  if (total + chars > MONTHLY_LIMIT || mine + chars > USER_MONTHLY_LIMIT)
    return json({ error: 'quota' }, 429);

  let translated: string[];
  try {
    translated = await translateAll(parts.map((p) => mdToHtml(p.md)));
  } catch (e) {
    console.error(e);
    return json({ error: 'translator' }, 502);
  }

  const data: { md?: string; act?: Record<string, string> } = {};
  parts.forEach((p, i) => {
    const md = htmlToMd(translated[i] ?? '');
    if (p.key === 'md') data.md = md;
    else (data.act ??= {})[p.key.slice(4)] = md;
  });

  await admin.from('compendium_translations').upsert({
    kind,
    entry_id: id,
    lang: 'es',
    data,
    chars,
    created_by: auth.user.id,
  });
  return json(data);
});
