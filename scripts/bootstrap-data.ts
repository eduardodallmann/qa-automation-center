import { execFileSync } from 'node:child_process';
import { DataStore, repository } from './data-store';
import { catalogSchema, indexSchema } from '../packages/shared/src/contracts';
export async function bootstrap() {
  const repo = await repository();
  const store = new DataStore(repo.fullName);
  const now = new Date().toISOString();
  await store.bootstrap({
    'catalog/catalog.json': JSON.stringify(
      catalogSchema.parse({
        schemaVersion: 1,
        generatedAt: now,
        sourceSha:
          process.env.GITHUB_SHA ??
          execFileSync('git', ['rev-parse', 'HEAD'], {
            encoding: 'utf8',
          }).trim(),
        tests: [],
      }),
    ),
    'indexes/latest.json': JSON.stringify(
      indexSchema.parse({
        schemaVersion: 1,
        generatedAt: now,
        runs: [],
        months: [],
      }),
    ),
  });
  catalogSchema.parse(await store.read('catalog/catalog.json'));
  indexSchema.parse(await store.read('indexes/latest.json'));
  console.log(`qa-data validada em ${repo.fullName}`);
  return store;
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/bootstrap-data.ts'))
  await bootstrap();
