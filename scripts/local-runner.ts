/**
 * Executor local do painel (modo VITE_QA_MODE=local).
 * Substitui o GitHub Actions nesta máquina: sem token e sem publicar nada.
 * Escuta somente em 127.0.0.1 e aceita somente a origem do Vite local.
 */
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js';
import {
  catalogSchema,
  manifestSchema,
  progressSchema,
  requestSchema,
  summarySchema,
  type RunRequest,
  type RunSummary,
} from '../packages/shared/src/contracts';
import { sanitize, selectTests } from '../packages/shared/src/validation';
import { testEnvironment } from '../packages/automation/scripts/run-selection';
import { resolveEnvironment } from '../packages/automation/environments';

const HOST = '127.0.0.1';
const PORT = 5174;
const ORIGIN = 'http://127.0.0.1:5173';
const ROOT = '.local-artifacts/runs';
const ROLES = ['result', 'failures', 'success', 'report'] as const;
type Role = (typeof ROLES)[number];

type Run = {
  id: string;
  request: RunRequest;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion: 'success' | 'failure' | 'cancelled' | null;
  sourceSha: string;
  createdAt: string;
  startedAt: string | null;
  updatedAt: string;
};

const runs = new Map<string, Run>();
const queue: string[] = [];
let current: { id: string; child: ChildProcess } | null = null;
let lastId = 0;

const dir = (run: Run) => `${ROOT}/${run.request.requestId}`;

function save(run: Run) {
  run.updatedAt = new Date().toISOString();
  mkdirSync(dir(run), { recursive: true });
  writeFileSync(`${dir(run)}/run.tmp`, JSON.stringify(run, null, 2));
  renameSync(`${dir(run)}/run.tmp`, `${dir(run)}/run.json`);
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
}

function summaryOf(run: Run): RunSummary | null {
  if (run.status !== 'completed') return null;
  const parsed = summarySchema.safeParse(
    readJson(`${dir(run)}/result/summary.json`),
  );
  return parsed.success ? parsed.data : null;
}

function load() {
  if (!existsSync(ROOT)) return;
  for (const name of readdirSync(ROOT)) {
    const run = readJson(`${ROOT}/${name}/run.json`) as Run | undefined;
    if (!run?.id || run.request?.requestId !== name) continue;
    runs.set(run.id, run);
    lastId = Math.max(lastId, Number(run.id));
    if (run.status !== 'completed') finish(run, 'cancelled');
  }
}

/** Garante resumo e manifest quando o reporter não chegou a escrevê-los. */
function finish(run: Run, conclusion: NonNullable<Run['conclusion']>) {
  run.status = 'completed';
  run.conclusion = conclusion;
  const result = `${dir(run)}/result`;
  mkdirSync(result, { recursive: true });
  if (!existsSync(`${result}/summary.json`)) {
    const now = new Date().toISOString();
    const summary = summarySchema.parse({
      schemaVersion: 1,
      runId: run.id,
      runAttempt: 1,
      requestId: run.request.requestId,
      sourceSha: run.sourceSha,
      selection: {
        type: run.request.selectionType,
        value: run.request.selectionValue,
      },
      environment: run.request.environment,
      browser: run.request.browser,
      evidenceMode: run.request.evidenceMode,
      startedAt: run.startedAt ?? run.createdAt,
      finishedAt: now,
      durationMs: null,
      outcome:
        conclusion === 'cancelled' ? 'cancelled' : 'infrastructure_error',
      counts: null,
      tests: [],
      partial: true,
      diagnostic:
        'A execução local não produziu resumo (interrupção ou falha de setup). Veja o console.log na pasta da execução.',
    });
    writeFileSync(`${result}/summary.json`, JSON.stringify(summary, null, 2));
  }
  if (!existsSync(`${result}/manifest.json`))
    writeFileSync(
      `${result}/manifest.json`,
      JSON.stringify(
        manifestSchema.parse({
          schemaVersion: 1,
          runId: run.id,
          runAttempt: 1,
          files: [
            {
              id: 'summary.json',
              kind: 'json',
              relativePath: 'summary.json',
              mimeType: 'application/json',
              sizeBytes: statSync(`${result}/summary.json`).size,
              artifactRole: 'result',
            },
          ],
        }),
      ),
    );
  save(run);
}

function next() {
  if (current) return;
  const id = queue.shift();
  if (!id) return;
  const run = runs.get(id)!;
  run.status = 'in_progress';
  run.startedAt = new Date().toISOString();
  save(run);
  // Gravado no fim: o run-selection recria a pasta da execução ao começar.
  let log = '';
  const { request } = run;
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'packages/automation/scripts/run-selection.ts'],
    {
      shell: false,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        // testEnvironment remove tokens e credenciais do processo dos testes.
        ...testEnvironment(process.env),
        QA_RUN_OUTPUT: dir(run),
        QA_REQUEST_ID: request.requestId,
        QA_SELECTION_TYPE: request.selectionType,
        QA_SELECTION_VALUE: request.selectionValue,
        QA_ENVIRONMENT: request.environment,
        QA_BROWSER: request.browser,
        QA_EVIDENCE: request.evidenceMode,
        QA_CATALOG_SHA: request.catalogSha ?? '',
        GITHUB_RUN_ID: run.id,
        GITHUB_RUN_ATTEMPT: '1',
        GITHUB_ACTOR: 'local',
      },
    },
  );
  current = { id, child };
  for (const stream of [child.stdout, child.stderr])
    stream?.on('data', (chunk: Buffer) => {
      process.stdout.write(chunk);
      log = (log + sanitize(chunk.toString(), 100_000)).slice(-200_000);
    });
  let done = false;
  const end = (code: number | null) => {
    if (done) return;
    done = true;
    mkdirSync(dir(run), { recursive: true });
    writeFileSync(`${dir(run)}/console.log`, log);
    if (run.status !== 'completed')
      finish(run, code === 0 ? 'success' : 'failure');
    else finish(run, run.conclusion ?? 'cancelled');
    current = null;
    next();
  };
  child.on('error', () => end(1));
  child.on('close', end);
}

function kill(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else process.kill(-child.pid, 'SIGTERM');
}

let discovering: Promise<unknown> | null = null;
function catalog() {
  discovering ??= new Promise<unknown>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--import', 'tsx', 'packages/automation/scripts/discover.ts'],
      {
        shell: false,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: testEnvironment(process.env),
      },
    );
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error('Descoberta do catálogo falhou'));
      resolve(
        catalogSchema.parse(readJson('.local-artifacts/catalog.json') ?? {}),
      );
    });
  }).finally(() => {
    discovering = null;
  });
  return discovering;
}

async function enqueue(input: unknown) {
  const request = requestSchema.parse(input);
  const existing = [...runs.values()].find(
    (r) => r.request.requestId === request.requestId,
  );
  if (existing) return existing;
  resolveEnvironment(request.environment, request.browser);
  const found = catalogSchema.parse(await catalog());
  selectTests(found, request);
  lastId = Math.max(Date.now(), lastId + 1);
  const now = new Date().toISOString();
  const run: Run = {
    id: String(lastId),
    request,
    status: 'queued',
    conclusion: null,
    sourceSha: found.sourceSha,
    createdAt: now,
    startedAt: null,
    updatedAt: now,
  };
  runs.set(run.id, run);
  save(run);
  queue.push(run.id);
  next();
  return run;
}

function view(run: Run) {
  return {
    id: run.id,
    run_attempt: 1,
    display_title: `QA ${run.request.requestId}`,
    status: run.status,
    conclusion: run.conclusion,
    head_sha: run.sourceSha,
    created_at: run.createdAt,
    updated_at: run.updatedAt,
    run_started_at: run.startedAt,
    html_url: `http://${HOST}:${PORT}/runs/${run.id}`,
    actor: { login: 'local' },
  };
}

function jobs(run: Run) {
  const progress = progressSchema.safeParse(
    readJson(`${dir(run)}/progress.json`),
  );
  const p = progress.success ? progress.data : null;
  const tests = p
    ? `Executar testes (${p.total - p.counts.pending - p.counts.running}/${p.total})${
        p.activeTests[0] ? ` · ${p.activeTests[0].step}` : ''
      }`
    : 'Executar testes';
  return {
    jobs: [
      {
        id: run.id,
        name: 'Execução local',
        status: run.status,
        conclusion: run.conclusion,
        steps: [
          {
            number: 1,
            name: tests,
            status: run.status,
            conclusion: run.conclusion,
          },
        ],
      },
    ],
  };
}

function walk(root: string, prefix = ''): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(root, entry.name), `${prefix}${entry.name}/`)
      : entry.isFile()
        ? [`${prefix}${entry.name}`]
        : [],
  );
}

function artifactFiles(run: Run, role: Role) {
  if (run.status !== 'completed') return [];
  const root = `${dir(run)}/${role}`;
  if (role === 'report') return walk(root);
  const manifest = manifestSchema.safeParse(readJson(`${root}/manifest.json`));
  if (!manifest.success) return [];
  if (role !== 'result' && !manifest.data.files.length) return [];
  return [
    'manifest.json',
    ...manifest.data.files.map((file) => file.relativePath),
  ];
}

function artifacts(run: Run) {
  const expires = new Date(
    Date.parse(run.createdAt) + 365 * 86_400_000,
  ).toISOString();
  return ROLES.flatMap((role, index) => {
    const files = artifactFiles(run, role);
    if (!files.length) return [];
    return [
      {
        id: `${run.id}${index}`,
        name: `qa-${role}-a1`,
        size_in_bytes: files.reduce(
          (total, file) => total + statSync(`${dir(run)}/${role}/${file}`).size,
          0,
        ),
        expired: false,
        expires_at: expires,
      },
    ];
  });
}

async function zip(run: Run, role: Role) {
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  for (const file of artifactFiles(run, role))
    await writer.add(
      file,
      new Uint8ArrayReader(
        new Uint8Array(readFileSync(`${dir(run)}/${role}/${file}`)),
      ),
    );
  return writer.close();
}

function history() {
  const entries = [...runs.values()]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .flatMap((run) => {
      const summary = summaryOf(run);
      return summary
        ? [{ path: `history/${run.request.requestId}.json`, summary }]
        : [];
    });
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    months: [
      ...new Set(
        entries.map((e) => e.summary.startedAt.slice(0, 7).replace('-', '/')),
      ),
    ],
    runs: entries,
  };
}

async function body(request: IncomingMessage) {
  if (!request.headers['content-type']?.startsWith('application/json'))
    throw new Error('Content-Type deve ser application/json');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > 16 * 1024) throw new Error('Corpo grande demais');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

function send(response: ServerResponse, status: number, data: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(data));
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  // Host e Origin fixos: bloqueia outros sites abertos no navegador e DNS rebinding.
  if (
    request.headers.host !== `${HOST}:${PORT}` ||
    request.headers.origin !== ORIGIN
  )
    return send(response, 403, { message: 'Origem não permitida' });
  response.setHeader('Access-Control-Allow-Origin', ORIGIN);
  response.setHeader('Vary', 'Origin');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return response.end();
  }
  const [first, id, third, role, last, ...rest] = new URL(
    request.url ?? '/',
    ORIGIN,
  ).pathname
    .split('/')
    .filter(Boolean);
  const method = request.method;
  if (method === 'GET' && first === 'catalog' && !id)
    return send(response, 200, await catalog());
  if (method === 'GET' && first === 'history' && !id)
    return send(response, 200, history());
  if (first !== 'runs' || rest.length)
    return send(response, 404, { message: 'Rota inexistente' });
  if (!id) {
    if (method === 'POST') {
      const run = await enqueue(await body(request));
      return send(response, 201, { workflow_run_id: run.id });
    }
    const all = [...runs.values()].sort((a, b) => Number(b.id) - Number(a.id));
    return send(response, 200, {
      total_count: all.length,
      workflow_runs: all.map(view),
    });
  }
  const run = runs.get(id);
  if (!run) return send(response, 404, { message: 'Execução não encontrada' });
  if (method === 'POST' && third === 'cancel') {
    if (current?.id === run.id) {
      run.status = 'completed';
      run.conclusion = 'cancelled';
      kill(current.child);
    } else if (run.status === 'queued') {
      queue.splice(queue.indexOf(run.id), 1);
      finish(run, 'cancelled');
    }
    return send(response, 202, {});
  }
  if (method === 'POST' && third === 'rerun') {
    const created = await enqueue({
      ...run.request,
      requestId: randomUUID(),
      catalogSha: undefined,
    });
    return send(response, 201, { workflow_run_id: created.id });
  }
  if (method !== 'GET')
    return send(response, 405, { message: 'Método não permitido' });
  if (!third)
    return send(response, 200, {
      ...view(run),
      ...jobs(run),
      summary: summaryOf(run),
    });
  if (third === 'artifacts' && !role)
    return send(response, 200, { artifacts: artifacts(run) });
  if (third === 'artifacts' && last === 'zip') {
    const found = ROLES.find((r) => r === role);
    if (!found || !artifactFiles(run, found).length)
      return send(response, 404, { message: 'Evidência não encontrada' });
    const bytes = await zip(run, found);
    response.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Length': bytes.length,
    });
    return response.end(bytes);
  }
  return send(response, 404, { message: 'Rota inexistente' });
}

load();
createServer((request, response) => {
  handle(request, response).catch((error: unknown) => {
    send(response, 422, {
      message: sanitize(
        error instanceof Error ? error.message : 'Falha no executor local',
        500,
      ),
    });
  });
}).listen(PORT, HOST, () =>
  console.log(`Executor local em http://${HOST}:${PORT} (origem ${ORIGIN})`),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    if (current) kill(current.child);
    process.exit(0);
  });
