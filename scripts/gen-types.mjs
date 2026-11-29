#!/usr/bin/env node
/**
 * Generates src/lib/database.types.ts by introspecting a Postgres database that
 * has the migrations applied, emitting the same shape as `supabase gen types`.
 *
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/ricota node scripts/gen-types.mjs
 *
 * With the Supabase CLI and Docker available you can use the official
 * generator instead: `pnpm gen:types` (see package.json).
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const url = process.env.DATABASE_URL;
if (!url) {
  process.stderr.write('DATABASE_URL is required\n');
  process.exit(1);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = resolve(root, 'src/lib/database.types.ts');

const query = (sql) =>
  JSON.parse(
    execFileSync('psql', [url, '-X', '-At', '-c', `select coalesce(json_agg(t), '[]') from (${sql}) t`], {
      encoding: 'utf8',
    }).trim() || '[]',
  );

const tables = query(`
  select c.relname as table, a.attname as column, format_type(a.atttypid, a.atttypmod) as type,
         not a.attnotnull as nullable, a.atthasdef as has_default,
         a.attidentity as identity, a.attnum
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
  where n.nspname = 'public' and c.relkind = 'r'
  order by c.relname, a.attnum`);

const fks = query(`
  select con.conname as name, src.relname as table, tgt.relname as target,
         array(select att.attname from unnest(con.conkey) k join pg_attribute att
               on att.attrelid = con.conrelid and att.attnum = k) as columns,
         array(select att.attname from unnest(con.confkey) k join pg_attribute att
               on att.attrelid = con.confrelid and att.attnum = k) as target_columns,
         exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indisunique
                 and i.indpred is null and (i.indkey::int2[])::int2[] @> con.conkey
                 and array_length(i.indkey::int2[], 1) = array_length(con.conkey, 1)) as one_to_one
  from pg_constraint con
  join pg_class src on src.oid = con.conrelid
  join pg_class tgt on tgt.oid = con.confrelid
  join pg_namespace n on n.oid = src.relnamespace
  where con.contype = 'f' and n.nspname = 'public' and tgt.relnamespace = n.oid
  order by src.relname, con.conname`);

const functions = query(`
  select p.proname as name,
         coalesce(p.proargnames, '{}') as arg_names,
         coalesce(array(select format_type(t, null) from unnest(p.proargtypes) t), '{}') as arg_types,
         coalesce(p.proargmodes::text[], '{}') as arg_modes,
         p.pronargdefaults as n_defaults,
         p.proretset as returns_set,
         format_type(p.prorettype, null) as return_type,
         (select c.relname from pg_type ty join pg_class c on c.oid = ty.typrelid
          where ty.oid = p.prorettype and c.relkind = 'r') as return_table,
         pg_get_function_result(p.oid) as result_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
    and format_type(p.prorettype, null) <> 'trigger'
    and has_function_privilege('authenticated', p.oid, 'execute')
  order by p.proname`);

const scalar = (pgType) => {
  const base = pgType.replace(/\(.*\)/, '').replace(/\[\]$/, '');
  const isArray = pgType.endsWith('[]');
  let ts;
  switch (base) {
    case 'uuid':
    case 'text':
    case 'character varying':
    case 'timestamp with time zone':
    case 'timestamp without time zone':
    case 'date':
      ts = 'string';
      break;
    case 'smallint':
    case 'integer':
    case 'bigint':
    case 'numeric':
    case 'real':
    case 'double precision':
      ts = 'number';
      break;
    case 'boolean':
      ts = 'boolean';
      break;
    case 'jsonb':
    case 'json':
      ts = 'Json';
      break;
    default:
      ts = 'unknown';
  }
  return isArray ? `${ts}[]` : ts;
};

const byTable = new Map();
for (const col of tables) {
  if (!byTable.has(col.table)) byTable.set(col.table, []);
  byTable.get(col.table).push(col);
}

const indent = (s, n) =>
  s
    .split('\n')
    .map((l) => (l ? ' '.repeat(n) + l : l))
    .join('\n');

const tableBlocks = [...byTable.entries()].map(([name, cols]) => {
  const row = cols.map((c) => `${c.column}: ${scalar(c.type)}${c.nullable ? ' | null' : ''}`).join('\n');
  const insert = cols
    .map((c) => {
      if (c.identity === 'a') return `${c.column}?: never`;
      const optional = c.nullable || c.has_default || c.identity === 'd';
      return `${c.column}${optional ? '?' : ''}: ${scalar(c.type)}${c.nullable ? ' | null' : ''}`;
    })
    .join('\n');
  const update = cols
    .map((c) =>
      c.identity === 'a'
        ? `${c.column}?: never`
        : `${c.column}?: ${scalar(c.type)}${c.nullable ? ' | null' : ''}`,
    )
    .join('\n');
  const rels = fks
    .filter((f) => f.table === name)
    .map(
      (f) =>
        `{\n  foreignKeyName: "${f.name}"\n  columns: [${f.columns.map((c) => `"${c}"`).join(', ')}]\n  isOneToOne: ${f.one_to_one}\n  referencedRelation: "${f.target}"\n  referencedColumns: [${f.target_columns.map((c) => `"${c}"`).join(', ')}]\n},`,
    )
    .join('\n');
  return `${name}: {\n  Row: {\n${indent(row, 4)}\n  }\n  Insert: {\n${indent(insert, 4)}\n  }\n  Update: {\n${indent(update, 4)}\n  }\n  Relationships: [${rels ? `\n${indent(rels, 4)}\n  ` : ''}]\n}`;
});

const fnBlocks = functions.map((f) => {
  const inputs = [];
  f.arg_types.forEach((type, i) => {
    const mode = f.arg_modes[i] ?? 'i';
    if (mode === 'i' || mode === 'b') inputs.push({ name: f.arg_names[i], type });
  });
  const firstOptional = inputs.length - f.n_defaults;
  const args = inputs.length
    ? `{\n${inputs.map((a, i) => `    ${a.name}${i >= firstOptional ? '?' : ''}: ${scalar(a.type)}`).join('\n')}\n  }`
    : 'never';

  let returns;
  if (f.return_table) {
    returns = `Database["public"]["Tables"]["${f.return_table}"]["Row"]${f.returns_set ? '[]' : ''}`;
  } else if (f.result_def.startsWith('TABLE(')) {
    const inner = f.result_def.slice(6, -1);
    const fields = inner.split(/,\s*(?![^()]*\))/).map((part) => {
      const [col, ...type] = part.trim().split(' ');
      return `    ${col}: ${scalar(type.join(' '))}`;
    });
    returns = `{\n${fields.join('\n')}\n  }[]`;
  } else if (f.return_type === 'void') {
    returns = 'undefined';
  } else {
    returns = `${scalar(f.return_type)}${f.returns_set ? '[]' : ''}`;
  }
  return `${f.name}: {\n  Args: ${args}\n  Returns: ${returns}\n}`;
});

const out = `// AUTO-GENERATED by scripts/gen-types.mjs from the migrations. Do not edit.
// Regenerate: pnpm gen:types (Supabase CLI) or pnpm gen:types:pg (any Postgres).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12"
  }
  public: {
    Tables: {
${indent(tableBlocks.join('\n'), 6)}
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
${indent(fnBlocks.join('\n'), 6)}
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Functions<T extends keyof PublicSchema["Functions"]> = PublicSchema["Functions"][T];
`;

writeFileSync(outFile, out);
process.stdout.write(`✓ wrote ${outFile} (${byTable.size} tables, ${functions.length} functions)\n`);
