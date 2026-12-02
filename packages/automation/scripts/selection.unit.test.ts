import { resolveEnvironment } from '../environments';
import { describe, it, expect } from 'vitest';
import { options, testEnvironment, fixtureSelection } from './run-selection';
import { catalogFromSuite } from '../reporters/catalog';
import type { FullConfig, Suite, TestCase } from '@playwright/test/reporter';
function declaration(project = 'chromium', line = 1, id = 'case-a'): TestCase {
  return {
    title: 'Caso real',
    tags: [`@id-${id}`, '@smoke'],
    location: { file: '/repo/tests/system/home.spec.ts', line, column: 1 },
    annotations: [
      { type: 'system', description: 'system' },
      { type: 'suite', description: 'smoke' },
      { type: 'environments', description: 'natura-public' },
    ],
    parent: { project: () => ({ name: project }) },
  } as unknown as TestCase;
}
const config = { rootDir: '/repo/tests' } as FullConfig;
const suite = (tests: TestCase[]) => ({ allTests: () => tests }) as Suite;
describe('runner e discovery', () => {
  it('aceita flags documentadas e rejeita combinações ambíguas', () => {
    expect(
      options(['--', '--test', 'case-a', '--evidence', 'standard'])['--test'],
    ).toBe('case-a');
    for (const args of [
      ['--test'],
      ['--test', 'a', '--suite', 'b'],
      ['--url', 'https://evil.test'],
      ['--test', 'a', '--test', 'b'],
    ])
      expect(() => options(args)).toThrow();
  });
  it('não transmite credenciais ao subprocesso de teste', () => {
    expect(
      testEnvironment({
        PATH: '/bin',
        QA_REQUEST_ID: 'id',
        GH_TOKEN: 'secret',
        GITHUB_TOKEN: 'secret',
        PASSWORD: 'secret',
        NODE_OPTIONS: '--require evil',
        GIT_CONFIG_KEY_0: 'header',
        DATABASE_SECRET: 'secret',
      }),
    ).toEqual({ PATH: '/bin', QA_REQUEST_ID: 'id' });
  });
  it('agrupa browsers do mesmo caso, rejeita IDs repetidos entre declarações', () => {
    const c = catalogFromSuite(
      config,
      suite([declaration(), declaration('firefox')]),
      'a'.repeat(40),
    );
    expect(c.tests).toHaveLength(1);
    expect(c.tests[0]!.projects).toEqual(['chromium', 'firefox']);
    expect(() =>
      catalogFromSuite(
        config,
        suite([declaration(), declaration('chromium', 2)]),
        'a'.repeat(40),
      ),
    ).toThrow('duplicado');
  });
  it('exige exatamente um ID e metadata de ambiente', () => {
    const t = declaration();
    t.tags = [];
    expect(() => catalogFromSuite(config, suite([t]), 'a'.repeat(40))).toThrow(
      'ID',
    );
    t.tags = ['@id-a', '@id-b'];
    expect(() => catalogFromSuite(config, suite([t]), 'a'.repeat(40))).toThrow(
      'ID',
    );
  });
});

it('ambiente e browser são allowlists no motor, sem URL ou projeto livre', () => {
  expect(resolveEnvironment('natura-public', 'chromium').baseURL).toBe(
    'https://www.natura.com.br/',
  );
  expect(() => resolveEnvironment('https://evil.test', 'chromium')).toThrow(
    'Ambiente',
  );
  expect(() => resolveEnvironment('natura-public', 'firefox')).toThrow(
    'Browser',
  );
});

it('none do workflow significa execução real e nunca nome de fixture', () => {
  expect(fixtureSelection('none')).toBe('');
  expect(fixtureSelection('')).toBe('');
  expect(fixtureSelection('failure')).toBe('failure');
  expect(() => fixtureSelection('$(whoami)')).toThrow('Fixture');
});

it('IDs iguais em describes diferentes são casos distintos mesmo na mesma linha', () => {
  const a = declaration();
  const b = declaration();
  b.parent.title = 'Outra suite';
  expect(() => catalogFromSuite(config, suite([a, b]), 'a'.repeat(40))).toThrow(
    'duplicado',
  );
});
