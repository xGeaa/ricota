/**
 * Compendium data: static JSON served next to the app. Indexes are fetched
 * once per session and kept in the query cache; full entries come from small
 * shards fetched on demand.
 */
import { useQueries, useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { compendiumBaseUrl } from '@/lib/env';

import { COMPENDIUM_KINDS, type CompendiumKind, type EntryByKind, type RowByKind } from './types';

const base = () => `${compendiumBaseUrl(Platform.OS === 'web')}/v1`;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${base()}/${path}`);
  if (!res.ok) throw new Error(`compendium ${path}: ${res.status}`);
  return (await res.json()) as T;
}

const indexCache = new Map<CompendiumKind, Promise<readonly unknown[]>>();
const shardCache = new Map<string, Promise<Record<string, unknown>>>();

export function loadIndex<K extends CompendiumKind>(kind: K): Promise<readonly RowByKind[K][]> {
  let p = indexCache.get(kind);
  if (!p) {
    p = getJson<unknown[]>(`${kind}/index.json`);
    p.catch(() => indexCache.delete(kind));
    indexCache.set(kind, p);
  }
  return p as Promise<readonly RowByKind[K][]>;
}

export async function loadEntry<K extends CompendiumKind>(
  kind: K,
  id: string,
): Promise<EntryByKind[K] | null> {
  const rows = await loadIndex(kind);
  const row = rows.find((r) => r.id === id);
  if (!row) return null;
  const key = `${kind}/${row.s}`;
  let p = shardCache.get(key);
  if (!p) {
    p = getJson<Record<string, unknown>>(`${key}.json`);
    p.catch(() => shardCache.delete(key));
    shardCache.set(key, p);
  }
  const shard = await p;
  return (shard[id] as EntryByKind[K] | undefined) ?? null;
}

export const compendiumKeys = {
  index: (kind: CompendiumKind) => ['compendium', 'index', kind] as const,
  entry: (kind: CompendiumKind, id: string) => ['compendium', 'entry', kind, id] as const,
};

export const useCompendiumIndex = <K extends CompendiumKind>(kind: K, enabled = true) =>
  useQuery({
    queryKey: compendiumKeys.index(kind),
    queryFn: () => loadIndex(kind),
    staleTime: Infinity,
    gcTime: Infinity,
    enabled,
  });

/** Every index at once (for the global search). */
export const useAllIndexes = (enabled: boolean) =>
  useQueries({
    queries: COMPENDIUM_KINDS.map((kind) => ({
      queryKey: compendiumKeys.index(kind),
      queryFn: () => loadIndex(kind),
      staleTime: Infinity,
      gcTime: Infinity,
      enabled,
    })),
  });

export const useCompendiumEntry = <K extends CompendiumKind>(kind: K, id: string | undefined) =>
  useQuery({
    queryKey: compendiumKeys.entry(kind, id ?? ''),
    queryFn: () => loadEntry(kind, id ?? ''),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    enabled: !!id,
  });

/** Accent- and case-insensitive normalisation for search. */
export const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Ranks rows for a query: exact name, then prefix, then word prefix, then
 * substring of the name, then traits. Rows not matching are dropped.
 */
export function searchRows<R extends { n: string; t?: string[] }>(
  rows: readonly R[],
  query: string,
  limit = 200,
): R[] {
  const q = norm(query.trim());
  if (!q) return rows.slice(0, limit);
  const scored: { row: R; score: number }[] = [];
  for (const row of rows) {
    const name = norm(row.n);
    let score = -1;
    if (name === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (name.includes(` ${q}`) || name.includes(`(${q}`)) score = 2;
    else if (name.includes(q)) score = 3;
    else if (row.t?.some((t) => norm(t) === q)) score = 4;
    if (score >= 0) scored.push({ row, score });
  }
  scored.sort((a, b) => a.score - b.score || a.row.n.localeCompare(b.row.n));
  return scored.slice(0, limit).map((s) => s.row);
}
