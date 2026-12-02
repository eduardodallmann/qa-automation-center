import { describe, it, expect, vi } from 'vitest';
import { DataStore, ApiFailure, type DataApi } from './data-store';
import { publishSummary } from './publish-data';
import { summary, index } from '../packages/shared/fixtures/data';
const api = (call: ReturnType<typeof vi.fn>) => ({ call }) as DataApi;
describe('publicação concorrente', () => {
  it('retry de CAS relê branch e recalcula atualizações', async () => {
    let patches = 0;
    let reads = 0;
    const call = vi.fn(async (method: string, path: string) => {
      if (path.includes('/git/ref/'))
        return { object: { sha: `head-${++reads}` } };
      if (method === 'GET') return { tree: { sha: 'tree' } };
      if (path.endsWith('/trees')) return { sha: 'tree' };
      if (path.endsWith('/commits')) return { sha: 'commit' };
      if (method === 'PATCH') {
        if (++patches === 1) throw new ApiFailure(422, 'Not fast forward');
        return {};
      }
      throw new Error(path);
    });
    const fn = vi.fn(async () => ({ 'history/123-1.json': String(reads) }));
    await new DataStore('owner/repo', api(call), async () => {}).transaction(
      fn,
      'publicar',
    );
    expect(fn).toHaveBeenCalledTimes(2);
    expect(reads).toBe(2);
    expect(call.mock.calls.filter((c) => c[0] === 'PATCH')).toHaveLength(2);
  });
  it('não insiste em erros de permissão e tem retry limitado', async () => {
    for (const status of [403, 422]) {
      const call = vi.fn(async (method: string, path: string) => {
        if (path.includes('/git/ref/')) return { object: { sha: 'head' } };
        if (method === 'GET') return { tree: { sha: 'tree' } };
        if (path.endsWith('/trees') || path.endsWith('/commits'))
          return { sha: 'new' };
        throw new ApiFailure(status, 'falha');
      });
      await expect(
        new DataStore('o/r', api(call), async () => {}).transaction(
          async () => ({ x: 'x' }),
          'x',
        ),
      ).rejects.toMatchObject({ status });
      expect(call.mock.calls.filter((c) => c[0] === 'PATCH')).toHaveLength(
        status === 403 ? 1 : 5,
      );
    }
  });
  it('transação vazia não cria commit', async () => {
    const call = vi
      .fn()
      .mockResolvedValueOnce({ object: { sha: 'head' } })
      .mockResolvedValueOnce({ tree: { sha: 'tree' } });
    await new DataStore('o/r', api(call)).transaction(async () => ({}), 'x');
    expect(call).toHaveBeenCalledTimes(2);
  });
  it('read diferencia ausência de erro e decodifica JSON', async () => {
    expect(
      await new DataStore(
        'o/r',
        api(vi.fn().mockRejectedValue(new ApiFailure(404, 'ausente'))),
      ).read('x'),
    ).toBeNull();
    await expect(
      new DataStore(
        'o/r',
        api(vi.fn().mockRejectedValue(new ApiFailure(403, 'acesso'))),
      ).read('x'),
    ).rejects.toThrow('acesso');
    expect(
      await new DataStore(
        'o/r',
        api(
          vi.fn().mockResolvedValue({
            content: Buffer.from('{"x":1}').toString('base64'),
          }),
        ),
      ).read('x'),
    ).toEqual({ x: 1 });
  });
  it('bootstrap é idempotente e cria branch sem parents', async () => {
    const existing = vi.fn().mockResolvedValue({});
    await new DataStore('o/r', api(existing)).bootstrap({ x: 'x' });
    expect(existing).toHaveBeenCalledTimes(1);
    let first = true;
    const call = vi.fn(async (method: string, path: string) => {
      if (first) {
        first = false;
        throw new ApiFailure(404, 'missing');
      }
      if (path.endsWith('/trees') || path.endsWith('/commits'))
        return { sha: 'x' };
      if (method === 'POST' && path.endsWith('/refs'))
        throw new ApiFailure(422, 'already exists');
      return {};
    });
    await new DataStore('o/r', api(call)).bootstrap({ x: 'x', removed: null });
    expect(call).toHaveBeenCalledWith(
      'POST',
      'repos/o/r/git/commits',
      expect.objectContaining({ parents: [] }),
    );
    expect(() => new DataStore('../r')).toThrow();
  });
  it('histórico final é imutável; parcial pode ser reparado com índices', async () => {
    const store = new DataStore('o/r');
    let updates: unknown;
    store.transaction = async (fn) => {
      updates = await fn();
    };
    store.read = async <T>(path: string) =>
      path.startsWith('history') ? (summary as T) : (index as T);
    await publishSummary(store, summary);
    expect(updates).toEqual({});
    store.read = async <T>(path: string) =>
      path.startsWith('history')
        ? ({ ...summary, partial: true } as T)
        : path.startsWith('progress')
          ? ({} as T)
          : (index as T);
    await publishSummary(store, summary);
    expect(Object.keys(updates as object)).toContain(
      'history/2026/12/02/123-1.json',
    );
    expect(
      (updates as Record<string, unknown>)['progress/123-1.json'],
    ).toBeNull();
  });
});

it('publicação repetida do mesmo parcial é idempotente', async () => {
  const store = new DataStore('o/r');
  let updates: unknown;
  store.transaction = async (fn) => {
    updates = await fn();
  };
  store.read = async <T>() => ({ ...summary, partial: true }) as T;
  await publishSummary(store, { ...summary, partial: true });
  expect(updates).toEqual({});
});

it('publicador não apresenta execução local como Actions', async () => {
  await expect(
    publishSummary(new DataStore('o/r'), { ...summary, runId: 'local-1' }),
  ).rejects.toThrow('Resumo local');
});
