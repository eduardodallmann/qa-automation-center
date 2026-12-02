import { describe, it, expect } from 'vitest';
import { indexSchema } from '../packages/shared/src/contracts';
import { summary } from '../packages/shared/fixtures/data';
import {
  mergeEntries,
  recentIndex,
  monthIndexes,
  readMonth,
  monthlyUpdates,
} from './data-index';
import { DataStore } from './data-store';
const entry = { path: 'history/2026/12/02/123-1.json', summary };
describe('índices com orçamento', () => {
  it('guarda projeção leve sem perder resumos completos', () => {
    const merged = mergeEntries([entry]);
    expect(merged[0]!.summary.tests[0]!.attempts).toEqual([]);
    expect(summary.tests[0]!.attempts).toHaveLength(1);
    expect(
      mergeEntries(
        [entry],
        [{ ...entry, summary: { ...summary, outcome: 'passed' } }],
      ),
    ).toHaveLength(1);
  });
  it('limita latest a 100 e ao orçamento de bytes', () => {
    const entries = Array.from({ length: 150 }, (_, i) => ({
      ...entry,
      summary: { ...summary, runId: String(i) },
    }));
    expect(
      indexSchema.parse(JSON.parse(recentIndex(entries, ['2026/12']))).runs,
    ).toHaveLength(100);
    const small = recentIndex(entries, ['2026/12'], 4000);
    expect(Buffer.byteLength(small)).toBeLessThanOrEqual(4000);
    expect(indexSchema.parse(JSON.parse(small)).runs.length).toBeLessThan(100);
  });
  it('pagina mês com ponteiros válidos e remove páginas obsoletas', async () => {
    const entries = Array.from({ length: 6 }, (_, i) => ({
      ...entry,
      summary: { ...summary, runId: String(i) },
    }));
    const updates = monthIndexes('2026/12', entries, 3000);
    const first = indexSchema.parse(
      JSON.parse(updates['indexes/2026/12.json']!),
    );
    expect(first.pages!.length).toBeGreaterThan(0);
    for (const value of Object.values(updates))
      expect(Buffer.byteLength(value!)).toBeLessThan(4000);
    const store = new DataStore('o/r');
    store.read = async <T>(path: string) => JSON.parse(updates[path]!) as T;
    expect((await readMonth(store, '2026/12')).runs).toHaveLength(6);
    expect(
      monthlyUpdates('2026/12', [entry], ['indexes/2026/12/page-2.json'])[
        'indexes/2026/12/page-2.json'
      ],
    ).toBeNull();
  });
  it('rejeita mês e ponteiro inseguros', async () => {
    expect(() => monthIndexes('../x', [entry])).toThrow();
    expect(() => monthIndexes('2026/12', [entry], 5)).toThrow();
    const store = new DataStore('o/r');
    store.read = async <T>() =>
      ({
        schemaVersion: 1,
        generatedAt: summary.startedAt,
        months: [],
        runs: [],
        pages: ['history/other.json'],
      }) as T;
    await expect(readMonth(store, '2026/12')).rejects.toThrow('inválida');
  });
});

it('bootstrap mensal ausente é vazio e orçamento impossível é rejeitado', async () => {
  const store = new DataStore('o/r');
  store.read = async () => null;
  expect((await readMonth(store, '2026/12')).runs).toEqual([]);
  expect(() => recentIndex([], [], 2)).toThrow('orçamento');
});

it('recusa uma entrada grande depois de entradas pequenas', () => {
  const big = {
    ...entry,
    summary: {
      ...summary,
      runId: '456',
      tests: Array.from({ length: 20 }, (_, i) => ({
        ...summary.tests[0]!,
        testId: `case-${i}`,
        title: 'a'.repeat(300),
      })),
    },
  };
  expect(() => monthIndexes('2026/12', [entry, big], 3000)).toThrow(
    'orçamento',
  );
});
