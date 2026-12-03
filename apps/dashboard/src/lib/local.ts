import { z } from 'zod';
import {
  catalogSchema,
  indexSchema,
  summarySchema,
  type RunRequest,
} from '../../../../packages/shared/src/contracts';
import {
  artifactSchema,
  jobsSchema,
  runSchema,
  type GitHubClient,
} from './github';

/** Superfície do cliente usada pelo painel; GitHubClient e LocalClient a cumprem. */
export type DashboardClient = Pick<
  GitHubClient,
  | 'owner'
  | 'repo'
  | 'clear'
  | 'catalog'
  | 'history'
  | 'summary'
  | 'runs'
  | 'run'
  | 'jobs'
  | 'artifacts'
  | 'dispatch'
  | 'correlate'
  | 'action'
  | 'downloadArtifact'
>;

const RUNNER = 'http://127.0.0.1:5174';
const detailSchema = runSchema.extend({
  jobs: jobsSchema.shape.jobs,
  summary: summarySchema.nullable(),
});

export class LocalClient implements DashboardClient {
  constructor(
    readonly owner: string,
    readonly repo: string,
  ) {}
  clear() {}
  private async request(path: string, init?: RequestInit) {
    let response: Response;
    try {
      response = await fetch(RUNNER + path, { credentials: 'omit', ...init });
    } catch (e) {
      if (init?.signal?.aborted) throw e;
      throw new Error(
        'Executor local indisponível. Suba o painel com "pnpm dev:local".',
        { cause: e },
      );
    }
    if (response.ok) return response;
    const error = z
      .object({ message: z.string() })
      .safeParse(await response.json().catch(() => null));
    throw new Error(
      error.success
        ? error.data.message
        : `Executor local respondeu HTTP ${response.status}.`,
    );
  }
  private async json(path: string, init?: RequestInit): Promise<unknown> {
    return (await this.request(path, init)).json();
  }
  private post(path: string, body: unknown) {
    return this.json(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
  private async detail(runId: string) {
    return detailSchema.parse(await this.json(`/runs/${runId}`));
  }
  async catalog() {
    return catalogSchema.parse(await this.json('/catalog'));
  }
  async history(month?: string) {
    const index = indexSchema.parse(await this.json('/history'));
    return month
      ? {
          ...index,
          runs: index.runs.filter((r) =>
            r.summary.startedAt.startsWith(month.replace('/', '-')),
          ),
        }
      : { ...index, runs: index.runs.slice(0, 100) };
  }
  async summary(runId: string) {
    return (await this.detail(runId)).summary;
  }
  async runs(page = 1) {
    const data = z
      .object({ total_count: z.number(), workflow_runs: z.array(runSchema) })
      .parse(await this.json('/runs'));
    return {
      total_count: data.total_count,
      workflow_runs: data.workflow_runs.slice((page - 1) * 25, page * 25),
    };
  }
  async run(runId: string) {
    return runSchema.parse(await this.detail(runId));
  }
  async jobs(runId: string) {
    return { jobs: (await this.detail(runId)).jobs };
  }
  async artifacts(runId: string) {
    return z
      .object({ artifacts: z.array(artifactSchema) })
      .parse(await this.json(`/runs/${runId}/artifacts`)).artifacts;
  }
  async dispatch(request: RunRequest) {
    return z
      .object({ workflow_run_id: z.string() })
      .parse(await this.post('/runs', request)).workflow_run_id;
  }
  async correlate(uuid: string) {
    const data = z
      .object({ workflow_runs: z.array(runSchema) })
      .parse(await this.json('/runs'));
    return (
      data.workflow_runs.find((r) => r.display_title.includes(uuid)) ?? null
    );
  }
  async action(
    runId: string,
    action: 'cancel' | 'rerun' | 'rerun-failed-jobs',
  ) {
    // Localmente não há jobs separados: reexecutar sempre repete a seleção.
    await this.post(
      `/runs/${runId}/${action === 'cancel' ? 'cancel' : 'rerun'}`,
      {},
    );
  }
  async downloadArtifact(artifactId: string, signal?: AbortSignal) {
    // ID do artifact = ID da execução + índice do pacote.
    const runId = artifactId.slice(0, -1);
    const file = (await this.artifacts(runId)).find((a) => a.id === artifactId);
    const role = file?.name.match(/^qa-(result|failures|success|report)-/)?.[1];
    if (!role) throw new Error('Evidência não encontrada');
    return (
      await this.request(`/runs/${runId}/artifacts/${role}/zip`, { signal })
    ).blob();
  }
}
