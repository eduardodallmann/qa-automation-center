import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import {
  catalogSchema,
  summarySchema,
  indexSchema,
  type RunSummary,
} from '../packages/shared/src/contracts';
import {
  readMonth,
  mergeEntries,
  recentIndex,
  monthlyUpdates,
} from './data-index';
import { bootstrap } from './bootstrap-data';
import { type DataStore, ghApi, repository } from './data-store';
export async function publishSummary(store: DataStore, input: RunSummary) {
  const summary = summarySchema.parse(input);
  if (!/^\d+$/.test(summary.runId))
    throw new Error(
      'Resumo local não é uma execução Actions; mantenha-o em .local-artifacts.',
    );
  if (Buffer.byteLength(JSON.stringify(summary)) > 256 * 1024)
    throw new Error('Resumo excede 256 KiB');
  const date = summary.startedAt.slice(0, 10).replaceAll('-', '/');
  const month = date.slice(0, 7);
  const path = `history/${date}/${summary.runId}-${summary.runAttempt}.json`;
  await store.transaction(async () => {
    const old = await store.read<RunSummary>(path);
    if (old) {
      const previous = summarySchema.parse(old);
      if (
        !previous.partial ||
        JSON.stringify(previous) === JSON.stringify(summary)
      )
        return {};
    }
    const latest = indexSchema.parse(await store.read('indexes/latest.json'));
    const monthly = await readMonth(store, month);
    const entry = { path, summary };
    const runs = mergeEntries(monthly.runs, [entry]);
    const months = [...new Set([month, ...latest.months])].sort().reverse();
    const updates: Record<string, string | null> = {
      [path]: JSON.stringify(summary),
      ...monthlyUpdates(month, runs, monthly.pages),
      'indexes/latest.json': recentIndex(
        mergeEntries(latest.runs, [entry]),
        months,
      ),
    };
    if (
      await store.read(`progress/${summary.runId}-${summary.runAttempt}.json`)
    )
      updates[`progress/${summary.runId}-${summary.runAttempt}.json`] = null;
    return updates;
  }, `qa: persistir ${summary.runId}-${summary.runAttempt}`);
}
async function main() {
  const store = await bootstrap();
  if (process.argv.includes('--catalog')) {
    if (
      execFileSync('git', ['status', '--porcelain'], {
        encoding: 'utf8',
      }).trim()
    )
      throw new Error(
        'Faça commit/push das alterações antes de publicar catálogo remoto.',
      );
    const catalog = catalogSchema.parse(
      JSON.parse(readFileSync('.local-artifacts/catalog.json', 'utf8')),
    );
    const repo = await repository();
    const head = await ghApi.call<{ sha: string }>(
      'GET',
      `repos/${repo.fullName}/commits/${repo.defaultBranch}`,
    );
    if (head.sha !== catalog.sourceSha)
      throw new Error(
        'Catálogo gerado em commit antigo; gere novamente na branch padrão',
      );
    await store.transaction(
      async () => ({ 'catalog/catalog.json': JSON.stringify(catalog) }),
      'qa: atualizar catálogo',
    );
    console.log('Catálogo publicado');
    return;
  }
  const path =
    process.env.QA_SUMMARY_PATH ??
    '.local-artifacts/current/result/summary.json';
  if (!existsSync(path))
    throw new Error('Resumo indisponível: usar reconciliação');
  const summary = summarySchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  if (process.env.GITHUB_RUN_ID && summary.runId !== process.env.GITHUB_RUN_ID)
    throw new Error('Run ID divergente');
  if (
    process.env.GITHUB_RUN_ATTEMPT &&
    summary.runAttempt !== Number(process.env.GITHUB_RUN_ATTEMPT)
  )
    throw new Error('Attempt divergente');
  await publishSummary(store, summary);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Resultado QA\n\n${summary.outcome} · tentativa ${summary.runAttempt} · ${summary.tests.length} casos\n`,
    );
  console.log(`Resumo publicado: ${summary.runId}-${summary.runAttempt}`);
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/publish-data.ts'))
  await main();
