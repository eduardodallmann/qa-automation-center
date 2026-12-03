import {
  readMonth,
  mergeEntries,
  recentIndex,
  monthlyUpdates,
} from './data-index';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { bootstrap } from './bootstrap-data';
import { ghApi, repository } from './data-store';
import { publishSummary } from './publish-data';
import {
  summarySchema,
  indexSchema,
  type RunSummary,
} from '../packages/shared/src/contracts';
import { safeIntegerId } from '../packages/shared/src/validation';
import { runSchema, artifactSchema } from '../apps/dashboard/src/lib/github';
import { readEvidenceArchive } from '../apps/dashboard/src/lib/evidence';
const execute = promisify(execFile);
const store = await bootstrap();
const repo = await repository();
const checkpoint = await store.read<{ updatedAt: string }>(
  'checkpoints/reconcile.json',
);
const cutoff = checkpoint
  ? Date.parse(checkpoint.updatedAt) - 86400000
  : Date.now() - 7 * 86400000;
let repaired = 0;
let inspected = 0;
for (let page = 1; page <= 4; page++) {
  const response = await ghApi.call<{ workflow_runs: unknown[] }>(
    'GET',
    `repos/${repo.fullName}/actions/workflows/run-tests.yml/runs?per_page=25&page=${page}`,
  );
  if (!response.workflow_runs.length) break;
  for (const raw of response.workflow_runs) {
    const run = runSchema.parse(raw);
    if (run.status !== 'completed' || Date.parse(run.updated_at) < cutoff)
      continue;
    for (let attempt = 1; attempt <= Math.min(run.run_attempt, 20); attempt++) {
      inspected++;
      const detail = runSchema.parse(
        await ghApi.call(
          'GET',
          `repos/${repo.fullName}/actions/runs/${run.id}/attempts/${attempt}`,
        ),
      );
      const date = (detail.run_started_at ?? detail.created_at)
        .slice(0, 10)
        .replaceAll('-', '/');
      const existing = await store.read<RunSummary>(
        `history/${date}/${run.id}-${attempt}.json`,
      );
      if (existing && !summarySchema.parse(existing).partial) continue;
      let result: RunSummary | null = null;
      const data = await ghApi.call<{ artifacts: unknown[] }>(
        'GET',
        `repos/${repo.fullName}/actions/runs/${run.id}/artifacts?per_page=100`,
      );
      const artifact = data.artifacts
        .map((x) => artifactSchema.parse(x))
        .find(
          (a) =>
            a.name === `qa-result-a${attempt}` &&
            !a.expired &&
            a.size_in_bytes < 64 * 1024 * 1024,
        );
      if (artifact) {
        try {
          const { stdout } = await execute(
            'gh',
            [
              'api',
              `repos/${repo.fullName}/actions/artifacts/${safeIntegerId(artifact.id)}/zip`,
            ],
            { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 },
          );
          const imported = await readEvidenceArchive(
            new Blob([new Uint8Array(stdout)]),
            run.id,
            attempt,
          );
          const json = imported.files.get('summary.json');
          if (json) result = summarySchema.parse(JSON.parse(await json.text()));
        } catch {
          console.warn(
            `Artifact ${artifact.id} indisponível ou inválido; resumo parcial será preservado.`,
          );
        }
      }
      if (!result) {
        const outcome =
          detail.conclusion === 'cancelled'
            ? 'cancelled'
            : detail.conclusion === 'timed_out'
              ? 'timed_out'
              : detail.conclusion === 'failure'
                ? 'infrastructure_error'
                : 'unknown';
        result = summarySchema.parse({
          schemaVersion: 1,
          runId: run.id,
          runAttempt: attempt,
          requestId:
            run.display_title.match(
              /[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/i,
            )?.[0] ?? randomUUID(),
          sourceSha: run.head_sha,
          selection: null,
          environment: null,
          browser: null,
          evidenceMode: null,
          startedAt: detail.run_started_at ?? detail.created_at,
          finishedAt: detail.updated_at,
          durationMs: null,
          actor: detail.actor?.login,
          outcome,
          counts: null,
          tests: [],
          partial: true,
          diagnostic:
            'Reconciliação pela API Actions: resultados por teste e inputs indisponíveis; seleção, ambiente e modo desconhecidos representados por null.',
        });
      }
      if (
        result.partial &&
        ['cancelled', 'timed_out'].includes(detail.conclusion ?? '')
      ) {
        result = {
          ...result,
          outcome:
            detail.conclusion === 'cancelled' ? 'cancelled' : 'timed_out',
          startedAt: detail.run_started_at ?? detail.created_at,
          finishedAt: detail.updated_at,
          diagnostic:
            'Resumo parcial reconciliado com o estado terminal do GitHub; contagens e contexto sem evidência permanecem desconhecidos.',
        };
      }
      await publishSummary(store, result);
      repaired++;
    }
  }
  if (response.workflow_runs.length < 25) break;
}
// Os índices são derivados. Reconstrução completa é uma operação manual explícita.
if (process.argv.includes('--rebuild-indexes')) {
  const ref = await ghApi.call<{ object: { sha: string } }>(
    'GET',
    `repos/${repo.fullName}/git/ref/heads/qa-data`,
  );
  const tree = await ghApi.call<{
    tree: { path: string; type: string }[];
    truncated: boolean;
  }>('GET', `repos/${repo.fullName}/git/trees/${ref.object.sha}?recursive=1`);
  if (tree.truncated)
    throw new Error(
      'Árvore truncada: reconstrução exige paginação por subárvore',
    );
  const entries: { path: string; summary: RunSummary }[] = [];
  for (const item of tree.tree.filter(
    (t) =>
      t.type === 'blob' &&
      t.path.startsWith('history/') &&
      t.path.endsWith('.json'),
  )) {
    const summary = summarySchema.parse(await store.read(item.path));
    entries.push({ path: item.path, summary });
  }
  const months = [...new Set(entries.map((e) => e.path.slice(8, 15)))]
    .sort()
    .reverse();
  await store.transaction(async () => {
    const latest = indexSchema.parse(await store.read('indexes/latest.json'));
    const allMonths = [...new Set([...months, ...latest.months])]
      .sort()
      .reverse();
    let all = mergeEntries(entries, latest.runs);
    const updates: Record<string, string | null> = {};
    for (const month of allMonths) {
      const current = await readMonth(store, month);
      const monthly = mergeEntries(
        all.filter((e) => e.path.slice(8, 15) === month),
        current.runs,
      );
      Object.assign(updates, monthlyUpdates(month, monthly, current.pages));
      all = mergeEntries(all, monthly);
    }
    updates['indexes/latest.json'] = recentIndex(all, allMonths);
    return updates;
  }, 'qa: reconstruir índices mensais e métricas');
}
await store.transaction(
  async () => ({
    'checkpoints/reconcile.json': JSON.stringify({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      inspected,
      repaired,
    }),
  }),
  'qa: checkpoint de reconciliação',
);
console.log(
  `Reconciliação: ${inspected} tentativas conferidas, ${repaired} reparadas. Janela: até 100 runs recentes, 20 attempts/run; para runs antigos específicos use gh e nova reconciliação revisada.`,
);
