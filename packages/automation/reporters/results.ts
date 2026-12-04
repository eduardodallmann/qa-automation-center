import type {
  Reporter,
  FullConfig,
  Suite,
  TestCase,
  TestResult,
  TestStep,
  FullResult,
  TestError,
} from '@playwright/test/reporter';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  statSync,
} from 'node:fs';
import { resolve, extname } from 'node:path';
import {
  summarySchema,
  manifestSchema,
  progressSchema,
  type RunSummary,
  type EvidenceManifest,
} from '../../shared/src/contracts';
import { sanitize } from '../../shared/src/validation';
import { finalCaseStatus } from '../../shared/src/status';
export default class ResultsReporter implements Reporter {
  private suite!: Suite;
  private startedAt = new Date().toISOString();
  private seq = 0;
  private logs: string[] = [];
  private errors: string[] = [];
  private active = new Map<
    string,
    {
      testId: string;
      project: string;
      retry: number;
      step: string;
      startedAt: string;
    }
  >();
  private maxFileBytes =
    Math.min(50, Math.max(1, Number(process.env.QA_MAX_FILE_MB ?? 50))) *
    1024 *
    1024;
  private maxRunBytes =
    Math.min(100, Math.max(1, Number(process.env.QA_MAX_RUN_MB ?? 100))) *
    1024 *
    1024;
  private output = resolve(process.env.QA_OUTPUT ?? '.local-artifacts/current');
  private runId = process.env.GITHUB_RUN_ID ?? `local-${Date.now()}`;
  private runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT ?? 1);
  private requestId = process.env.QA_REQUEST_ID!;
  private id(t: TestCase) {
    return t.tags.find((x) => x.startsWith('@id-'))!.slice(4);
  }
  private key(t: TestCase) {
    return `${this.id(t)}:${t.parent.project()!.name}`;
  }
  private snapshot() {
    const tests = this.suite.allTests();
    const counts = { pending: 0, running: 0, passed: 0, failed: 0, skipped: 0 };
    for (const t of tests) {
      if (this.active.has(this.key(t))) counts.running++;
      else if (!t.results.length) counts.pending++;
      else {
        const last = t.results.at(-1)!;
        if (last.status === 'skipped') counts.skipped++;
        else if (last.status === t.expectedStatus) counts.passed++;
        else counts.failed++;
      }
    }
    const p = progressSchema.parse({
      schemaVersion: 1,
      runId: this.runId,
      runAttempt: this.runAttempt,
      requestId: this.requestId,
      sequence: this.seq++,
      updatedAt: new Date().toISOString(),
      total: tests.length,
      counts,
      activeTests: [...this.active.values()],
    });
    writeFileSync(`${this.output}/progress.tmp`, JSON.stringify(p));
    renameSync(`${this.output}/progress.tmp`, `${this.output}/progress.json`);
  }
  onBegin(_config: FullConfig, suite: Suite) {
    this.suite = suite;
    mkdirSync(`${this.output}/result`, { recursive: true });
    this.snapshot();
  }
  onTestBegin(test: TestCase, result: TestResult) {
    this.active.set(this.key(test), {
      testId: this.id(test),
      project: test.parent.project()!.name,
      retry: result.retry,
      step: 'Iniciando',
      startedAt: result.startTime.toISOString(),
    });
    this.snapshot();
  }
  onStepBegin(test: TestCase, _result: TestResult, step: TestStep) {
    const active = this.active.get(this.key(test));
    if (active && step.category === 'test.step') {
      active.step = sanitize(step.title, 300);
      this.snapshot();
    }
  }
  onStepEnd(test: TestCase, _result: TestResult, step: TestStep) {
    if (step.category === 'test.step' && this.active.has(this.key(test)))
      this.snapshot();
  }
  onTestEnd(test: TestCase) {
    this.active.delete(this.key(test));
    this.snapshot();
  }
  onStdOut(chunk: string | Buffer) {
    if (this.logs.join('').length < 60000)
      this.logs.push(sanitize(chunk.toString(), 2000));
  }
  onStdErr(chunk: string | Buffer) {
    this.onStdOut(chunk);
  }
  onError(error: TestError) {
    this.errors.push(sanitize(error.message ?? 'Erro de infraestrutura'));
  }
  onEnd(result: FullResult) {
    const req = JSON.parse(
      readFileSync(`${this.output}/result/request.json`, 'utf8'),
    );
    const tests = this.suite.allTests().map((t) => ({
      testId: this.id(t),
      project: t.parent.project()!.name,
      title: sanitize(t.title, 300),
      knownIssue: t.annotations.find((a) => a.type === 'known-issue')
        ?.description,
      status: finalCaseStatus(
        t.results.map((r) => ({
          status: r.status,
          expectedStatus: t.expectedStatus,
        })),
      ),
      durationMs: t.results.reduce((a, b) => a + b.duration, 0),
      attempts: t.results.map((r) => ({
        retry: r.retry,
        status: r.status,
        expectedStatus: t.expectedStatus,
        durationMs: r.duration,
        error: r.error ? sanitize(r.error.message ?? 'Falha') : undefined,
        steps: r.steps
          .filter((s) => s.category === 'test.step')
          .slice(0, 50)
          .map((s) => ({
            title: sanitize(s.title, 300),
            durationMs: s.duration,
            error: s.error
              ? sanitize(s.error.message ?? 'Falha', 1000)
              : undefined,
          })),
      })),
    }));
    const counts = {
      passed: 0,
      failed: 0,
      flaky: 0,
      skipped: 0,
      interrupted: 0,
      timedOut: 0,
      unknown: 0,
    };
    for (const t of tests) counts[t.status]++;
    const blocked = tests.some((t) =>
      t.attempts.some((a) => a.error?.includes('BLOQUEIO_EXTERNO')),
    );
    let summary = summarySchema.parse({
      schemaVersion: 1,
      runId: this.runId,
      runAttempt: this.runAttempt,
      requestId: this.requestId,
      sourceSha: req.sourceSha,
      selection: { type: req.selectionType, value: req.selectionValue },
      environment: req.environment,
      browser: req.browser,
      evidenceMode: req.evidenceMode,
      startedAt: this.startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: result.duration,
      actor: process.env.GITHUB_ACTOR,
      outcome:
        blocked || this.errors.length
          ? 'infrastructure_error'
          : result.status === 'interrupted'
            ? 'cancelled'
            : result.status === 'timedout'
              ? 'timed_out'
              : result.status === 'failed'
                ? 'failed'
                : counts.flaky
                  ? 'flaky'
                  : 'passed',
      counts,
      tests,
      diagnostic: this.errors.length
        ? this.errors.join('\n').slice(0, 4000)
        : undefined,
    });
    if (Buffer.byteLength(JSON.stringify(summary)) > 256 * 1024) {
      const compact: RunSummary = {
        ...summary,
        truncated: true,
        tests: summary.tests.map((t) => ({
          ...t,
          attempts: t.attempts.map((a) => ({
            ...a,
            steps: [],
            error: a.error?.slice(0, 500),
          })),
        })),
      };
      summary = compact;
    }
    const manifests: Record<string, EvidenceManifest> = {};
    for (const role of ['result', 'failures', 'success']) {
      mkdirSync(`${this.output}/${role}`, { recursive: true });
      manifests[role] = {
        schemaVersion: 1,
        runId: this.runId,
        runAttempt: this.runAttempt,
        files: [],
        omitted: [],
      };
    }
    let size = 0;
    let counter = 0;
    for (const t of this.suite.allTests())
      for (const attempt of t.results)
        for (const attachment of attempt.attachments) {
          if (!attachment.path) continue;
          const ext = extname(attachment.path);
          const kind =
            ext === '.webm' || ext === '.mp4'
              ? 'video'
              : ext === '.png'
                ? 'screenshot'
                : ext === '.zip'
                  ? 'trace'
                  : null;
          if (!kind) continue;
          const role =
            attempt.status === t.expectedStatus ? 'success' : 'failures';
          const bytes = statSync(attachment.path).size;
          const name = `${this.id(t)}-${t.parent.project()!.name}-r${attempt.retry}-${counter++}${ext}`;
          if (
            !Number.isFinite(this.maxFileBytes) ||
            !Number.isFinite(this.maxRunBytes) ||
            bytes > this.maxFileBytes ||
            size + bytes > this.maxRunBytes
          ) {
            manifests[role]!.omitted.push(name);
            continue;
          }
          size += bytes;
          copyFileSync(attachment.path, `${this.output}/${role}/${name}`);
          manifests[role]!.files.push({
            id: name,
            testId: this.id(t),
            project: t.parent.project()!.name,
            retry: attempt.retry,
            kind,
            relativePath: name,
            label: sanitize(attachment.name, 120),
            mimeType:
              kind === 'video'
                ? 'video/webm'
                : kind === 'screenshot'
                  ? 'image/png'
                  : 'application/zip',
            sizeBytes: bytes,
            artifactRole: role as 'success' | 'failures',
          });
          const target = summary.tests.find(
            (test) =>
              test.testId === this.id(t) &&
              test.project === t.parent.project()!.name,
          );
          if (target)
            target.evidence = [
              ...(target.evidence ?? []),
              manifests[role]!.files.at(-1)!,
            ];
        }
    writeFileSync(
      `${this.output}/result/summary.json`,
      JSON.stringify(summary, null, 2),
    );
    writeFileSync(`${this.output}/result/log.txt`, this.logs.join('\n'));
    for (const name of ['summary.json', 'log.txt'])
      manifests.result!.files.push({
        id: name,
        kind: name.endsWith('.json') ? 'json' : 'log',
        relativePath: name,
        mimeType: name.endsWith('.json') ? 'application/json' : 'text/plain',
        sizeBytes: statSync(`${this.output}/result/${name}`).size,
        artifactRole: 'result',
      });
    for (const [role, manifest] of Object.entries(manifests))
      writeFileSync(
        `${this.output}/${role}/manifest.json`,
        JSON.stringify(manifestSchema.parse(manifest), null, 2),
      );
    this.snapshot();
  }
}
