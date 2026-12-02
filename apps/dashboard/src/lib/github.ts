import { z } from 'zod';
import {
  catalogSchema,
  indexSchema,
  summarySchema,
  type RunRequest,
} from '../../../../packages/shared/src/contracts';
import { safeIntegerId } from '../../../../packages/shared/src/validation';
const id = z.union([z.number(), z.string()]).transform(safeIntegerId);
export const runSchema = z.object({
  id,
  run_attempt: z.number().int().positive(),
  display_title: z.string(),
  status: z.string(),
  conclusion: z.string().nullable(),
  head_sha: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  html_url: z.string().url(),
  actor: z.object({ login: z.string() }).nullable().optional(),
  run_started_at: z.string().nullable().optional(),
});
export type WorkflowRun = z.infer<typeof runSchema>;
export const artifactSchema = z.object({
  id,
  name: z.string(),
  size_in_bytes: z.number(),
  expired: z.boolean(),
  expires_at: z.string(),
});
export const jobsSchema = z.object({
  jobs: z.array(
    z.object({
      id,
      name: z.string(),
      status: z.string(),
      conclusion: z.string().nullable(),
      steps: z
        .array(
          z.object({
            name: z.string(),
            status: z.string(),
            conclusion: z.string().nullable(),
            number: z.number(),
          }),
        )
        .default([]),
    }),
  ),
});
export class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAt?: number,
  ) {
    super(message);
  }
}
export class AmbiguousDispatch extends Error {
  constructor(public requestId: string) {
    super(
      'Solicitação sem confirmação. Procurando o UUID no GitHub; não envie novamente.',
    );
  }
}
export function safeGitHubLink(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' &&
      u.hostname === 'github.com' &&
      !u.username &&
      !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export class GitHubClient {
  #token: string;
  #abort = new AbortController();
  readonly prefix: string;
  constructor(
    token: string,
    readonly owner: string,
    readonly repo: string,
    private fetcher: typeof fetch = (input, init) =>
      globalThis.fetch(input, init),
    private wait: (ms: number) => Promise<unknown> = (ms) =>
      new Promise((r) => setTimeout(r, ms)),
  ) {
    if (
      !/^[a-zA-Z0-9-]{1,39}$/.test(owner) ||
      !/^(?!\.{1,2}$)[a-zA-Z0-9_.-]{1,100}$/.test(repo) ||
      !token.trim()
    )
      throw new Error('Owner, repositório ou token inválido.');
    this.#token = token;
    this.prefix = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }
  clear() {
    this.#token = '';
    this.#abort.abort();
  }
  async request(
    path: string,
    method = 'GET',
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<Response> {
    if (!this.#token) throw new GitHubError(401, 'Sessão encerrada.');
    const url = new URL(path, 'https://api.github.com');
    if (url.origin !== 'https://api.github.com' || !path.startsWith('/'))
      throw new Error('Destino da API inválido.');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await this.fetcher(url.href, {
          method,
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${this.#token}`,
            'X-GitHub-Api-Version': '2026-03-10',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          credentials: 'omit',
          signal: AbortSignal.any([
            AbortSignal.timeout(15_000),
            this.#abort.signal,
            ...(signal ? [signal] : []),
          ]),
        });
        if (response.ok) return response;
        const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
        const after = Number(response.headers.get('Retry-After'));
        const rate =
          response.status === 429 ||
          (response.status === 403 &&
            (response.headers.get('X-RateLimit-Remaining') === '0' ||
              response.headers.has('Retry-After')));
        if (
          method === 'GET' &&
          attempt < 2 &&
          (response.status >= 500 || rate)
        ) {
          const sleep = rate
            ? after
              ? after * 1000
              : Math.max(1000, reset - Date.now())
            : 300 * 2 ** attempt + Math.random() * 200;
          if (sleep <= 30000) {
            await this.wait(sleep);
            continue;
          }
        }
        const message = rate
          ? 'Limite da API atingido. Aguarde antes de atualizar.'
          : ((
              {
                401: 'Token inválido ou expirado. Reconecte.',
                403: 'Permissão insuficiente, política da organização ou limite da API.',
                404: 'Recurso não encontrado ou repositório privado sem acesso.',
                409: 'Conflito no GitHub. Atualize e confira o estado.',
                410: 'Evidência expirada.',
                422: 'O GitHub rejeitou os parâmetros. Confira seleção e permissões.',
              } as Record<number, string>
            )[response.status] ?? `GitHub respondeu HTTP ${response.status}.`);
        throw new GitHubError(
          response.status,
          message,
          rate ? reset : undefined,
        );
      } catch (e) {
        if (e instanceof GitHubError) throw e;
        if (signal?.aborted || this.#abort.signal.aborted) throw e;
        if (method === 'GET' && attempt < 2) {
          await this.wait(300 * 2 ** attempt);
          continue;
        }
        throw new GitHubError(
          0,
          'Sem resposta da API. Verifique a conexão; o estado remoto pode ter mudado.',
        );
      }
    }
    throw new Error('Leitura interrompida.');
  }
  async json(path: string, signal?: AbortSignal): Promise<unknown> {
    return (await this.request(path, 'GET', undefined, signal)).json();
  }
  async connect() {
    const user = z
      .object({ login: z.string() })
      .parse(await this.json('/user'));
    const repository = z
      .object({
        default_branch: z.string(),
        private: z.boolean(),
        permissions: z.object({ push: z.boolean() }).optional(),
      })
      .parse(await this.json(this.prefix));
    await this.json(`${this.prefix}/actions/workflows/run-tests.yml`);
    return {
      login: user.login,
      defaultBranch: repository.default_branch,
      isPrivate: repository.private,
    };
  }
  async content(path: string) {
    const file = z
      .object({ content: z.string(), encoding: z.literal('base64') })
      .parse(
        await this.json(
          `${this.prefix}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=qa-data`,
        ),
      );
    const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), (c) =>
      c.charCodeAt(0),
    );
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  }
  async catalog() {
    return catalogSchema.parse(await this.content('catalog/catalog.json'));
  }
  async history(month?: string, page = 1) {
    if (month && !/^\d{4}\/\d{2}$/.test(month)) throw new Error('Mês inválido');
    if (!Number.isInteger(page) || page < 1) throw new Error('Página inválida');
    const first = indexSchema.parse(
      await this.content(
        month ? `indexes/${month}.json` : 'indexes/latest.json',
      ),
    );
    if (page === 1) return first;
    const path = first.pages?.[page - 2];
    if (
      !month ||
      !path ||
      !new RegExp(`^indexes/${month}/page-[0-9]+\\.json$`).test(path)
    )
      throw new Error('Página mensal inválida');
    return indexSchema.parse(await this.content(path));
  }

  async summary(runId: string, attempt: number, date: string) {
    this.validateRun(runId, attempt);
    if (!/^\d{4}\/\d{2}\/\d{2}$/.test(date)) throw new Error('Data inválida');
    try {
      return summarySchema.parse(
        await this.content(`history/${date}/${runId}-${attempt}.json`),
      );
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return null;
      throw e;
    }
  }
  validateRun(runId: string, attempt = 1) {
    safeIntegerId(runId);
    if (!Number.isSafeInteger(attempt) || attempt < 1)
      throw new Error('Tentativa inválida');
  }
  async runs(page = 1) {
    if (!Number.isInteger(page) || page < 1 || page > 100)
      throw new Error('Página inválida');
    return z
      .object({ total_count: z.number(), workflow_runs: z.array(runSchema) })
      .parse(
        await this.json(
          `${this.prefix}/actions/workflows/run-tests.yml/runs?per_page=25&page=${page}`,
        ),
      );
  }
  async run(runId: string, attempt: number) {
    this.validateRun(runId, attempt);
    return runSchema.parse(
      await this.json(
        `${this.prefix}/actions/runs/${runId}/attempts/${attempt}`,
      ),
    );
  }
  async jobs(runId: string, attempt: number) {
    this.validateRun(runId, attempt);
    return jobsSchema.parse(
      await this.json(
        `${this.prefix}/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`,
      ),
    );
  }
  async artifacts(runId: string, attempt: number) {
    this.validateRun(runId, attempt);
    const files: z.infer<typeof artifactSchema>[] = [];
    let path: string | null =
      `${this.prefix}/actions/runs/${runId}/artifacts?per_page=100`;
    for (let p = 0; path && p < 20; p++) {
      const response = await this.request(path);
      const data = z
        .object({ artifacts: z.array(artifactSchema) })
        .parse(await response.json());
      files.push(
        ...data.artifacts.filter((a) =>
          new RegExp(`^qa-(result|failures|success|report)-a${attempt}$`).test(
            a.name,
          ),
        ),
      );
      const next = response.headers
        .get('Link')
        ?.split(',')
        .find((l) => l.includes('rel="next"'))
        ?.match(/<([^>]+)>/)?.[1];
      if (next) {
        const u = new URL(next);
        if (
          u.origin !== 'https://api.github.com' ||
          u.pathname !== `${this.prefix}/actions/runs/${runId}/artifacts`
        )
          throw new Error('Paginação insegura');
        path = u.pathname + u.search;
      } else path = null;
    }
    if (path) throw new Error('Limite de paginação de artifacts atingido');
    return files;
  }
  async dispatch(request: RunRequest, ref: string) {
    const inputs = {
      request_id: request.requestId,
      selection_type: request.selectionType,
      selection_value: request.selectionValue,
      environment: request.environment,
      browser: request.browser,
      evidence_mode: request.evidenceMode,
      ...(request.catalogSha ? { catalog_sha: request.catalogSha } : {}),
    };
    let response: Response;
    try {
      response = await this.request(
        `${this.prefix}/actions/workflows/run-tests.yml/dispatches`,
        'POST',
        { ref, inputs },
      );
    } catch (e) {
      if (
        e instanceof GitHubError &&
        e.status !== 0 &&
        e.status < 500 &&
        e.status !== 408
      )
        throw e;
      throw new AmbiguousDispatch(request.requestId);
    }
    if (response.status === 204) return null;
    try {
      const data = z
        .object({ workflow_run_id: id })
        .parse(await response.json());
      return data.workflow_run_id;
    } catch {
      throw new AmbiguousDispatch(request.requestId);
    }
  }
  async correlate(uuid: string) {
    const runs = await this.runs();
    return (
      runs.workflow_runs.find((r) => r.display_title.includes(uuid)) ?? null
    );
  }
  async action(
    runId: string,
    action: 'cancel' | 'rerun' | 'rerun-failed-jobs',
  ) {
    this.validateRun(runId);
    await this.request(
      `${this.prefix}/actions/runs/${runId}/${action}`,
      'POST',
    );
  }
  async downloadArtifact(artifactId: string, signal?: AbortSignal) {
    safeIntegerId(artifactId);
    const response = await this.request(
      `${this.prefix}/actions/artifacts/${artifactId}/zip`,
      'GET',
      undefined,
      signal,
    );
    if (Number(response.headers.get('Content-Length')) > 64 * 1024 * 1024)
      throw new Error('ZIP excede 64 MiB');
    const reader = response.body!.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 64 * 1024 * 1024) throw new Error('ZIP excede 64 MiB');
        chunks.push(new Uint8Array(value));
      }
      return new Blob(chunks, { type: 'application/zip' });
    } finally {
      await reader.cancel();
    }
  }
}
