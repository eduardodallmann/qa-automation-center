import { describe, it, expect, vi } from 'vitest';
import {
  GitHubClient,
  runSchema,
  GitHubError,
  AmbiguousDispatch,
  safeGitHubLink,
} from './github';
import {
  catalog,
  request,
  summary,
  index,
  run,
} from '../../../../packages/shared/fixtures/data';
const json = (
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
) => new Response(JSON.stringify(data), { status, headers });
const make = (f: ReturnType<typeof vi.fn>) =>
  new GitHubClient(
    'test-session',
    'owner',
    'repo',
    f as typeof fetch,
    async () => {},
  );
describe('GitHub API', () => {
  it('conecta no endpoint exato e nunca põe token na URL', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({ login: 'qa' }))
      .mockResolvedValueOnce(json({ default_branch: 'main', private: true }))
      .mockResolvedValueOnce(json({}));
    expect(await make(f).connect()).toEqual({
      login: 'qa',
      defaultBranch: 'main',
      isPrivate: true,
    });
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      'https://api.github.com/user',
      'https://api.github.com/repos/owner/repo',
      'https://api.github.com/repos/owner/repo/actions/workflows/run-tests.yml',
    ]);
    expect(f.mock.calls[0]![1].credentials).toBe('omit');
  });
  it('não serializa credencial, rejeita hosts e encerra sessão', async () => {
    const c = make(vi.fn());
    expect(JSON.stringify(c)).not.toContain('test-session');
    await expect(c.request('https://evil.test')).rejects.toThrow('Destino');
    c.clear();
    await expect(c.runs()).rejects.toMatchObject({ status: 401 });
  });
  it.each([
    ['', 'repo', 'x'],
    ['owner', '..', 'x'],
    ['a/b', 'repo', 'x'],
    ['owner', 'repo', ''],
  ])('rejeita conexão inválida', (owner, repo, token) =>
    expect(() => new GitHubClient(token, owner, repo)).toThrow(),
  );
  it.each([200, 204])(
    'dispatch %s sem leitura JSON indevida',
    async (status) => {
      const f = vi
        .fn()
        .mockResolvedValue(
          status === 204
            ? new Response(null, { status })
            : json({ workflow_run_id: 123 }),
        );
      expect(await make(f).dispatch(request, 'main')).toBe(
        status === 204 ? null : '123',
      );
      expect(JSON.parse(f.mock.calls[0]![1].body).inputs.request_id).toBe(
        request.requestId,
      );
      expect(f).toHaveBeenCalledTimes(1);
    },
  );
  it('timeout de dispatch é ambíguo e nunca repete mutação', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('offline'));
    await expect(make(f).dispatch(request, 'main')).rejects.toBeInstanceOf(
      AmbiguousDispatch,
    );
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('body inválido de dispatch é ambíguo; rejeição explícita não é', async () => {
    await expect(
      make(vi.fn().mockResolvedValue(json({}))).dispatch(request, 'main'),
    ).rejects.toBeInstanceOf(AmbiguousDispatch);
    await expect(
      make(vi.fn().mockResolvedValue(json({}, 403))).dispatch(request, 'main'),
    ).rejects.toBeInstanceOf(GitHubError);
  });
  it('retries somente leituras transitórias', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({}, 503))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(json({ ok: true }));
    expect(await make(f).json('/user')).toEqual({ ok: true });
    expect(f).toHaveBeenCalledTimes(3);
  });
  it.each([401, 403, 404, 409, 410, 422, 418])(
    'explica HTTP %s',
    async (status) => {
      const f = vi.fn().mockResolvedValue(json({}, status));
      await expect(make(f).json('/user')).rejects.toMatchObject({ status });
      expect(f).toHaveBeenCalledTimes(1);
    },
  );
  it('respeita Retry-After e não insiste em reset distante', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({}, 429, { 'Retry-After': '1' }))
      .mockResolvedValueOnce(json({ ok: true }));
    expect(await make(f).json('/user')).toEqual({ ok: true });
    await expect(
      make(
        vi.fn().mockResolvedValue(
          json({}, 403, {
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Date.now() / 1000 + 3600),
          }),
        ),
      ).json('/user'),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('interrompe leitura cancelada e limita retries offline', async () => {
    const c = new AbortController();
    c.abort();
    const f = vi.fn().mockRejectedValue(new TypeError('offline'));
    await expect(
      make(f).request('/user', 'GET', undefined, c.signal),
    ).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
    const other = vi.fn().mockRejectedValue(new TypeError('offline'));
    await expect(make(other).json('/user')).rejects.toMatchObject({
      status: 0,
    });
    expect(other).toHaveBeenCalledTimes(3);
  });
  it('decodifica e valida conteúdo remoto', async () => {
    const content = (value: unknown) =>
      json({
        encoding: 'base64',
        content: Buffer.from(JSON.stringify(value)).toString('base64'),
      });
    const f = vi
      .fn()
      .mockResolvedValueOnce(content(catalog))
      .mockResolvedValueOnce(content(index))
      .mockResolvedValueOnce(content(summary));
    const c = make(f);
    expect((await c.catalog()).tests).toHaveLength(3);
    expect((await c.history('2026/12')).runs).toHaveLength(1);
    expect((await c.summary('123', 1, '2026/12/02'))?.outcome).toBe('failed');
    await expect(c.history('../')).rejects.toThrow();
    await expect(c.summary('123', 1, '../')).rejects.toThrow();
  });
  it('resumo ausente difere de falha de permissão', async () => {
    expect(
      await make(vi.fn().mockResolvedValue(json({}, 404))).summary(
        '123',
        1,
        '2026/12/02',
      ),
    ).toBeNull();
    await expect(
      make(vi.fn().mockResolvedValue(json({}, 403))).summary(
        '123',
        1,
        '2026/12/02',
      ),
    ).rejects.toThrow();
  });
  it('normaliza runs, jobs e correlação sem depender da posição', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({ total_count: 1, workflow_runs: [run] }))
      .mockResolvedValueOnce(json(run))
      .mockResolvedValueOnce(json({ jobs: [] }))
      .mockResolvedValueOnce(
        json({
          total_count: 2,
          workflow_runs: [{ ...run, id: 456, display_title: 'Outro' }, run],
        }),
      );
    const c = make(f);
    expect((await c.runs()).workflow_runs[0]!.id).toBe('123');
    expect((await c.run('123', 1)).run_attempt).toBe(1);
    expect((await c.jobs('123', 1)).jobs).toEqual([]);
    expect((await c.correlate(request.requestId))?.id).toBe('123');
    await expect(c.runs(0)).rejects.toThrow();
    expect(() => c.validateRun('123', 0)).toThrow();
  });
  it('paginação valida origem e filtra roles por attempt', async () => {
    const artifact = {
      id: 1,
      name: 'qa-failures-a1',
      size_in_bytes: 3,
      expired: false,
      expires_at: summary.finishedAt,
    };
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        json(
          {
            artifacts: [artifact, { ...artifact, id: 2, name: 'qa-result-a2' }],
          },
          200,
          {
            Link: '<https://api.github.com/repos/owner/repo/actions/runs/123/artifacts?page=2>; rel="next"',
          },
        ),
      )
      .mockResolvedValueOnce(
        json({ artifacts: [{ ...artifact, id: 3, name: 'qa-result-a1' }] }),
      );
    expect(await make(f).artifacts('123', 1)).toHaveLength(2);
    await expect(
      make(
        vi.fn().mockResolvedValue(
          json({ artifacts: [] }, 200, {
            Link: '<https://evil.test/x>; rel="next"',
          }),
        ),
      ).artifacts('123', 1),
    ).rejects.toThrow('insegura');
  });
  it('limita paginação e download, executa cancel sem retry', async () => {
    const looping = vi.fn().mockImplementation(() =>
      Promise.resolve(
        json({ artifacts: [] }, 200, {
          Link: '<https://api.github.com/repos/owner/repo/actions/runs/123/artifacts?page=2>; rel="next"',
        }),
      ),
    );
    await expect(make(looping).artifacts('123', 1)).rejects.toThrow('Limite');
    const c = make(vi.fn().mockResolvedValue(new Response('zip')));
    expect((await c.downloadArtifact('1')).size).toBe(3);
    await expect(
      make(
        vi.fn().mockResolvedValue(
          new Response('x', {
            headers: { 'Content-Length': String(65 * 1024 * 1024) },
          }),
        ),
      ).downloadArtifact('1'),
    ).rejects.toThrow('64');
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    await make(f).action('123', 'cancel');
    expect(f.mock.calls[0]![1].method).toBe('POST');
  });
  it.each([
    'http://github.com/x',
    'https://evil.test',
    'javascript:alert(1)',
    'invalid',
    'https://name:pass@github.com/x',
  ])('rejeita link externo %s', (u) => expect(safeGitHubLink(u)).toBeNull());
  it('permite links seguros GitHub', () =>
    expect(safeGitHubLink('https://github.com/owner/repo')).toBe(
      'https://github.com/owner/repo',
    ));
});

it('histórico mensal usa somente ponteiros de paginação permitidos', async () => {
  const content = (value: unknown) =>
    json({
      encoding: 'base64',
      content: Buffer.from(JSON.stringify(value)).toString('base64'),
    });
  const c = make(
    vi
      .fn()
      .mockResolvedValueOnce(
        content({ ...index, pages: ['indexes/2026/12/page-2.json'] }),
      )
      .mockResolvedValueOnce(content(index)),
  );
  expect((await c.history('2026/12', 2)).runs).toHaveLength(1);
  await expect(
    make(
      vi
        .fn()
        .mockResolvedValue(
          content({ ...index, pages: ['history/other.json'] }),
        ),
    ).history('2026/12', 2),
  ).rejects.toThrow('Página mensal');
  await expect(c.history('2026/12', 0)).rejects.toThrow('Página');
});

it('run queued aceita horário de início desconhecido', () =>
  expect(
    runSchema.parse({
      ...run,
      status: 'queued',
      conclusion: null,
      run_started_at: null,
    }).run_started_at,
  ).toBeNull());

it('HTTP 503 de dispatch é ambíguo e exige correlação sem reenvio', async () => {
  const f = vi.fn().mockResolvedValue(json({}, 503));
  await expect(make(f).dispatch(request, 'main')).rejects.toBeInstanceOf(
    AmbiguousDispatch,
  );
  expect(f).toHaveBeenCalledTimes(1);
});
