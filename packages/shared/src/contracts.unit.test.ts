import { describe, it, expect } from 'vitest';
import { requestSchema, relativePath, catalogSchema } from './contracts';
import {
  selectTests,
  selectionPattern,
  sanitize,
  safeIntegerId,
} from './validation';
import { finalCaseStatus, metrics, nativeStatus } from './status';
const request = {
  requestId: '550e8400-e29b-41d4-a716-446655440000',
  selectionType: 'test' as const,
  selectionValue: 'natura-home',
  environment: 'natura-public' as const,
  browser: 'chromium' as const,
  evidenceMode: 'standard' as const,
};
const catalog = {
  schemaVersion: 1 as const,
  generatedAt: '2026-12-02T17:00:00.000Z',
  sourceSha: 'a'.repeat(40),
  tests: [
    {
      id: 'natura-home',
      title: 'Página inicial',
      description: '',
      system: 'natura',
      suite: 'smoke',
      file: 'home.spec.ts',
      tags: ['smoke'],
      environments: ['natura-public'],
      projects: ['chromium'],
    },
  ],
};
describe('contratos e seleção', () => {
  it('valida uma seleção exata e rejeita catálogo antigo', () => {
    expect(selectTests(catalog, request)).toHaveLength(1);
    expect(() =>
      selectTests(catalog, { ...request, catalogSha: 'b'.repeat(40) }),
    ).toThrow('desatualizado');
    expect(() =>
      selectTests(catalog, { ...request, selectionValue: 'ausente' }),
    ).toThrow('Nenhum');
  });
  it.each([';', '$(whoami)', '.*', '../a', 'https://example.com', 'a|b'])(
    'rejeita injeção %s',
    (value) => {
      expect(
        requestSchema.safeParse({ ...request, selectionValue: value }).success,
      ).toBe(false);
      expect(() => selectionPattern([value])).toThrow();
    },
  );
  it('filtra suite, tag, todos e ambiente', () => {
    for (const type of ['suite', 'tag', 'all'] as const)
      expect(
        selectTests(catalog, {
          ...request,
          selectionType: type,
          selectionValue: type === 'all' ? '' : 'smoke',
        }),
      ).toHaveLength(1);
    expect(() =>
      selectTests(
        {
          ...catalog,
          tests: [{ ...catalog.tests[0]!, projects: ['firefox'] }],
        },
        request,
      ),
    ).toThrow();
    expect(() => selectionPattern([])).toThrow();
    expect(
      new RegExp(selectionPattern(['natura-home'])).test(
        'case @id-natura-home',
      ),
    ).toBe(true);
    expect(
      new RegExp(selectionPattern(['natura-home'])).test(
        'case @id-natura-home-extra',
      ),
    ).toBe(false);
  });
  it('rejeita schema desconhecido e IDs duplicados', () => {
    expect(
      catalogSchema.safeParse({ ...catalog, schemaVersion: 2 }).success,
    ).toBe(false);
    expect(
      catalogSchema.safeParse({
        ...catalog,
        tests: [...catalog.tests, ...catalog.tests],
      }).success,
    ).toBe(false);
  });
  it.each(['../x', 'a/../b', '/x', 'C:/x', 'a\\b', 'a//b', 'a/./b'])(
    'bloqueia path %s',
    (p) => expect(relativePath.safeParse(p).success).toBe(false),
  );
  it('sanitiza secrets e valida precisão', () => {
    expect(
      sanitize('ghp_abc https://site.test/path?token=123 Bearer xxx'),
    ).not.toContain('abc');
    expect(safeIntegerId(42)).toBe('42');
    expect(safeIntegerId('42')).toBe('42');
    expect(() => safeIntegerId(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  });
});
describe('status e métricas', () => {
  it('preserva flaky, skipped, interrupted e falha esperada', () => {
    expect(finalCaseStatus([])).toBe('unknown');
    expect(
      finalCaseStatus([
        { status: 'failed', expectedStatus: 'passed' },
        { status: 'passed', expectedStatus: 'passed' },
      ]),
    ).toBe('flaky');
    for (const status of ['skipped', 'interrupted', 'timedOut'])
      expect(finalCaseStatus([{ status, expectedStatus: 'passed' }])).toBe(
        status,
      );
    expect(
      finalCaseStatus([{ status: 'failed', expectedStatus: 'failed' }]),
    ).toBe('passed');
    expect(
      finalCaseStatus([{ status: 'passed', expectedStatus: 'failed' }]),
    ).toBe('failed');
    expect(
      finalCaseStatus([{ status: 'passed', expectedStatus: 'passed' }]),
    ).toBe('passed');
  });
  it('não fabrica percentuais sem denominador', () => {
    expect(metrics([]).passRate).toBeNull();
    expect(metrics([]).medianMs).toBeNull();
    expect(nativeStatus('queued', null)).toBe('Na fila');
    expect(nativeStatus('completed', 'success')).toBe('Concluída');
    expect(nativeStatus('completed', 'new')).toContain('desconhecida');
    expect(nativeStatus('new', null)).toContain('desconhecido');
  });
});
