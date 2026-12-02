import { spawnSync, execFileSync } from 'node:child_process';
import { catalogSchema } from '../../shared/src/contracts';
import { readFileSync } from 'node:fs';
export function discover() {
  const sourceSha =
    process.env.GITHUB_SHA ??
    execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/@playwright/test/cli.js',
      'test',
      '--config',
      'packages/automation/playwright.config.ts',
      '--list',
      '--reporter',
      './packages/automation/reporters/catalog.ts',
    ],
    {
      stdio: 'inherit',
      env: { ...process.env, QA_SOURCE_SHA: sourceSha, QA_FIXTURE: '' },
      shell: false,
    },
  );
  if (result.status !== 0) throw new Error('Descoberta falhou');
  return catalogSchema.parse(
    JSON.parse(readFileSync('.local-artifacts/catalog.json', 'utf8')),
  );
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/discover.ts')) {
  const c = discover();
  console.log(`Catálogo validado: ${c.tests.length} casos; SHA ${c.sourceSha}`);
}
