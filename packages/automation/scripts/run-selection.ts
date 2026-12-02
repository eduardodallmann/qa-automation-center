import { resolveEnvironment } from '../environments';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { requestSchema } from '../../shared/src/contracts';
import { selectTests, selectionPattern } from '../../shared/src/validation';
import { discover } from './discover';
export function options(args: string[]) {
  const parsed: Record<string, string> = {};
  if (args[0] === '--') args = args.slice(1);
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i]!;
    if (
      ![
        '--test',
        '--suite',
        '--tag',
        '--all',
        '--environment',
        '--browser',
        '--evidence',
        '--fixture',
      ].includes(flag) ||
      !args[i + 1] ||
      parsed[flag] !== undefined
    )
      throw new Error('Flags inválidas');
    parsed[flag] = args[i + 1]!;
  }
  if (
    ['--test', '--suite', '--tag', '--all'].filter((k) => parsed[k]).length > 1
  )
    throw new Error('Seleções mutuamente exclusivas');
  return parsed;
}
export function testEnvironment(env: NodeJS.ProcessEnv) {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([k]) =>
        !/TOKEN|SECRET|PASSWORD|AUTH|CREDENTIAL|PRIVATE_KEY|GH_CONFIG_DIR|NODE_OPTIONS|GIT_CONFIG/i.test(
          k,
        ),
    ),
  );
}
export function fixtureSelection(input: string) {
  if (input === '' || input === 'none') return '';
  if (!['success', 'failure', 'slow', 'flaky'].includes(input))
    throw new Error('Fixture inválida');
  return input;
}
function main() {
  const opts = options(process.argv.slice(2));
  const fixture = fixtureSelection(
    opts['--fixture'] ?? process.env.QA_FIXTURE ?? '',
  );
  const selectionType = opts['--test']
    ? 'test'
    : opts['--suite']
      ? 'suite'
      : opts['--tag']
        ? 'tag'
        : (process.env.QA_SELECTION_TYPE ?? 'all');
  const request = requestSchema.parse({
    requestId: process.env.QA_REQUEST_ID ?? randomUUID(),
    selectionType,
    selectionValue:
      opts['--test'] ??
      opts['--suite'] ??
      opts['--tag'] ??
      process.env.QA_SELECTION_VALUE ??
      '',
    environment:
      opts['--environment'] ?? process.env.QA_ENVIRONMENT ?? 'natura-public',
    browser: opts['--browser'] ?? process.env.QA_BROWSER ?? 'chromium',
    evidenceMode: opts['--evidence'] ?? process.env.QA_EVIDENCE ?? 'standard',
    ...(process.env.QA_CATALOG_SHA
      ? { catalogSha: process.env.QA_CATALOG_SHA }
      : {}),
  });
  resolveEnvironment(request.environment, request.browser);
  const catalog = discover();
  const selected = selectTests(catalog, request);
  const output = '.local-artifacts/current';
  rmSync(output, { recursive: true, force: true });
  mkdirSync(`${output}/result`, { recursive: true });
  writeFileSync(
    `${output}/result/request.json`,
    JSON.stringify({
      ...request,
      sourceSha: catalog.sourceSha,
      fixture: fixture || null,
      selectedIds: fixture ? ['pipeline-fixture'] : selected.map((t) => t.id),
    }),
  );
  console.log(
    `Executando ${fixture ? 'fixture ' + fixture : selected.length + ' caso(s)'}; evidência ${request.evidenceMode}`,
  );
  const child = spawnSync(
    process.execPath,
    [
      'node_modules/@playwright/test/cli.js',
      'test',
      '--config',
      'packages/automation/playwright.config.ts',
      '--project',
      request.browser,
      '--grep',
      selectionPattern(
        fixture ? ['pipeline-fixture'] : selected.map((t) => t.id),
      ),
    ],
    {
      stdio: 'inherit',
      shell: false,
      env: {
        ...testEnvironment(process.env),
        QA_FIXTURE: fixture,
        QA_ENVIRONMENT: request.environment,
        QA_BROWSER: request.browser,
        QA_OUTPUT: output,
        QA_EVIDENCE: request.evidenceMode,
        QA_REQUEST_ID: request.requestId,
        QA_SOURCE_SHA: catalog.sourceSha,
      },
    },
  );
  process.exitCode = child.status ?? 1;
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/run-selection.ts'))
  main();
