import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { summarySchema } from '../packages/shared/src/contracts';
const path = '.local-artifacts/current/result/summary.json';
if (!existsSync(path)) {
  mkdirSync('.local-artifacts/current/result', { recursive: true });
  const now = new Date().toISOString();
  writeFileSync(
    path,
    JSON.stringify(
      summarySchema.parse({
        schemaVersion: 1,
        runId: process.env.GITHUB_RUN_ID!,
        runAttempt: Number(process.env.GITHUB_RUN_ATTEMPT ?? 1),
        requestId: z.uuid().safeParse(process.env.QA_REQUEST_ID).success
          ? process.env.QA_REQUEST_ID
          : randomUUID(),
        sourceSha: process.env.GITHUB_SHA!,
        selection: null,
        environment: null,
        browser: null,
        evidenceMode: null,
        startedAt: now,
        finishedAt: now,
        durationMs: null,
        outcome: 'infrastructure_error',
        counts: null,
        tests: [],
        partial: true,
        diagnostic:
          'O runner não produziu resumo; setup, interrupção ou cancelamento. Consulte os logs nativos.',
      }),
    ),
  );
}

if (!existsSync('.local-artifacts/current/result/manifest.json')) {
  const data = JSON.parse((await import('node:fs')).readFileSync(path, 'utf8'));
  writeFileSync(
    '.local-artifacts/current/result/manifest.json',
    JSON.stringify({
      schemaVersion: 1,
      runId: data.runId,
      runAttempt: data.runAttempt,
      files: [
        {
          id: 'summary.json',
          kind: 'json',
          relativePath: 'summary.json',
          mimeType: 'application/json',
          sizeBytes: statSync(path).size,
          artifactRole: 'result',
        },
      ],
      omitted: [],
    }),
  );
}
