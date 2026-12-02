import { indexSchema, type RunSummary } from '../packages/shared/src/contracts';
import { metrics } from '../packages/shared/src/status';
import type { DataStore, Updates } from './data-store';
export type Entry = { path: string; summary: RunSummary };
export const INDEX_BUDGET = 480 * 1024;
export function projectEntry(entry: Entry): Entry {
  return {
    path: entry.path,
    summary: {
      ...entry.summary,
      truncated: true,
      tests: entry.summary.tests.map((t) => ({
        ...t,
        attempts: [],
        evidence: [],
      })),
    },
  };
}
export function mergeEntries(...lists: Entry[][]) {
  return [
    ...new Map(
      lists
        .flat()
        .map((e) => [
          `${e.summary.runId}-${e.summary.runAttempt}`,
          projectEntry(e),
        ]),
    ).values(),
  ].sort((a, b) => b.summary.startedAt.localeCompare(a.summary.startedAt));
}
export function indexDocument(
  runs: Entry[],
  months: string[],
  pages: string[] = [],
  generatedAt = new Date().toISOString(),
) {
  return indexSchema.parse({
    schemaVersion: 1,
    generatedAt,
    months,
    runs,
    ...(pages.length ? { pages } : {}),
  });
}
export function recentIndex(
  entries: Entry[],
  months: string[],
  budget = INDEX_BUDGET,
) {
  const runs = mergeEntries(entries).slice(0, 100);
  while (
    Buffer.byteLength(JSON.stringify(indexDocument(runs, months))) > budget
  ) {
    if (!runs.length) throw new Error('Metadados do índice excedem orçamento');
    runs.pop();
  }
  return JSON.stringify(indexDocument(runs, months));
}
export function monthIndexes(
  month: string,
  entries: Entry[],
  budget = INDEX_BUDGET,
): Updates {
  if (!/^\d{4}\/\d{2}$/.test(month)) throw new Error('Mês inválido');
  const chunks: Entry[][] = [[]];
  for (const entry of mergeEntries(entries)) {
    let chunk = chunks.at(-1)!;
    if (
      Buffer.byteLength(
        JSON.stringify(indexDocument([...chunk, entry], [month])),
      ) > budget
    ) {
      if (
        !chunk.length ||
        Buffer.byteLength(JSON.stringify(indexDocument([entry], [month]))) >
          budget
      )
        throw new Error('Entrada do índice excede orçamento');
      chunk = [];
      chunks.push(chunk);
    }
    chunk.push(entry);
  }
  const paths = chunks.map((_, i) =>
    i === 0 ? `indexes/${month}.json` : `indexes/${month}/page-${i + 1}.json`,
  );
  return Object.fromEntries(
    chunks.map((runs, i) => [
      paths[i]!,
      JSON.stringify(
        indexDocument(runs, [month], i === 0 ? paths.slice(1) : []),
      ),
    ]),
  );
}
export async function readMonth(store: DataStore, month: string) {
  const first = indexSchema.parse(
    (await store.read(`indexes/${month}.json`)) ?? indexDocument([], [month]),
  );
  const runs = [...first.runs];
  for (const path of first.pages ?? []) {
    if (!new RegExp(`^indexes/${month}/page-[0-9]+\\.json$`).test(path))
      throw new Error('Página mensal inválida');
    runs.push(...indexSchema.parse(await store.read(path)).runs);
  }
  return { runs, pages: first.pages ?? [] };
}
export function monthlyUpdates(
  month: string,
  entries: Entry[],
  oldPages: string[] = [],
): Updates {
  const updates = monthIndexes(month, entries);
  for (const path of oldPages) if (!(path in updates)) updates[path] = null;
  updates[`metrics/${month}.json`] = JSON.stringify({
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    ...metrics(mergeEntries(entries).map((e) => e.summary)),
  });
  return updates;
}
