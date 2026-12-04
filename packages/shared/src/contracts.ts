import { z } from 'zod';
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
export const sha = z.string().regex(/^[a-f0-9]{40}$/);
export const timestamp = z.iso.datetime();
export const evidenceMode = z.enum([
  'economic',
  'standard',
  'complete',
  'debug',
]);
export const selectionType = z.enum(['test', 'suite', 'all', 'tag']);
export const requestSchema = z
  .object({
    requestId: z.uuid(),
    selectionType,
    selectionValue: z.string().max(80),
    environment: slug,
    browser: slug,
    evidenceMode,
    catalogSha: sha.optional(),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      v.selectionType === 'all'
        ? v.selectionValue !== ''
        : !slug.safeParse(v.selectionValue).success
    )
      c.addIssue({
        code: 'custom',
        message: 'Seleção inválida',
        path: ['selectionValue'],
      });
  });
export type RunRequest = z.infer<typeof requestSchema>;
export const catalogTestSchema = z
  .object({
    id: slug,
    title: z.string().min(1).max(300),
    description: z.string().max(1000),
    system: slug,
    suite: slug,
    file: z.string().max(300),
    tags: z.array(slug),
    environments: z.array(slug).min(1),
    projects: z.array(slug).min(1),
  })
  .strict();
export const catalogSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: timestamp,
    sourceSha: sha,
    tests: z.array(catalogTestSchema),
  })
  .strict()
  .refine(
    (c) => new Set(c.tests.map((t) => t.id)).size === c.tests.length,
    'IDs duplicados',
  );
export type Catalog = z.infer<typeof catalogSchema>;
export const caseStatus = z.enum([
  'passed',
  'failed',
  'flaky',
  'skipped',
  'interrupted',
  'timedOut',
  'unknown',
]);
export const countsSchema = z.object({
  passed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  flaky: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  interrupted: z.number().int().nonnegative(),
  timedOut: z.number().int().nonnegative(),
  unknown: z.number().int().nonnegative(),
});
export const attemptSchema = z
  .object({
    retry: z.number().int().nonnegative(),
    status: z.enum(['passed', 'failed', 'timedOut', 'skipped', 'interrupted']),
    expectedStatus: z.string(),
    durationMs: z.number().nonnegative(),
    error: z.string().max(4000).optional(),
    steps: z
      .array(
        z.object({
          title: z.string().max(300),
          durationMs: z.number().nonnegative(),
          error: z.string().max(1000).optional(),
        }),
      )
      .max(50),
  })
  .strict();
export const summarySchema = z
  .object({
    schemaVersion: z.literal(1),
    runId: z.string().max(80),
    runAttempt: z.number().int().positive(),
    requestId: z.uuid(),
    sourceSha: sha,
    selection: z
      .object({ type: selectionType, value: z.string().max(80) })
      .nullable(),
    environment: slug.nullable(),
    browser: slug.nullable(),
    evidenceMode: evidenceMode.nullable(),
    startedAt: timestamp,
    finishedAt: timestamp,
    durationMs: z.number().nonnegative().nullable(),
    actor: z.string().max(100).optional(),
    outcome: z.enum([
      'passed',
      'failed',
      'flaky',
      'cancelled',
      'timed_out',
      'infrastructure_error',
      'unknown',
    ]),
    counts: countsSchema.nullable(),
    tests: z
      .array(
        z.object({
          testId: slug,
          project: slug,
          title: z.string().max(300),
          status: caseStatus,
          durationMs: z.number().nonnegative(),
          attempts: z.array(attemptSchema),
          /** Defeito já conhecido, declarado pelo teste (anotação known-issue). */
          knownIssue: z.string().max(300).optional(),
          evidence: z.array(z.lazy(() => evidenceFileSchema)).optional(),
        }),
      )
      .max(200),
    partial: z.boolean().default(false),
    truncated: z.boolean().default(false),
    diagnostic: z.string().max(4000).optional(),
  })
  .strict();
export type RunSummary = z.infer<typeof summarySchema>;
export const relativePath = z
  .string()
  .min(1)
  .max(400)
  .refine(
    (p) =>
      !p.startsWith('/') &&
      !p.includes('\\') &&
      !p.split('/').some((s) => s === '..' || s === '.' || s === '') &&
      !/^[a-zA-Z]:/.test(p) &&
      ![...p].some((character) => character.charCodeAt(0) < 32),
    'Caminho inseguro',
  );
export const evidenceFileSchema = z
  .object({
    id: z.string().max(100),
    testId: slug.optional(),
    project: slug.optional(),
    retry: z.number().int().nonnegative().optional(),
    kind: z.enum(['video', 'screenshot', 'trace', 'log', 'report', 'json']),
    relativePath,
    /** Nome dado pelo teste à evidência (o passo que ela registra). */
    label: z.string().max(300).optional(),
    mimeType: z.string().max(100),
    sizeBytes: z
      .number()
      .int()
      .nonnegative()
      .max(100 * 1024 * 1024),
    artifactRole: z.enum(['result', 'failures', 'success', 'report']),
  })
  .strict();
export const manifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    runId: z.string().max(80),
    runAttempt: z.number().int().positive(),
    files: z.array(evidenceFileSchema).max(500),
    omitted: z.array(z.string()).default([]),
  })
  .strict();
export type EvidenceManifest = z.infer<typeof manifestSchema>;
export const progressSchema = z
  .object({
    schemaVersion: z.literal(1),
    runId: z.string(),
    runAttempt: z.number().int().positive(),
    requestId: z.uuid(),
    sequence: z.number().int().nonnegative(),
    updatedAt: timestamp,
    total: z.number().int().nonnegative(),
    counts: z.object({
      pending: z.number().int().nonnegative(),
      running: z.number().int().nonnegative(),
      passed: z.number().int().nonnegative(),
      failed: z.number().int().nonnegative(),
      skipped: z.number().int().nonnegative(),
    }),
    activeTests: z.array(
      z.object({
        testId: slug,
        project: slug,
        retry: z.number().int().nonnegative(),
        step: z.string().max(300),
        startedAt: timestamp,
      }),
    ),
  })
  .strict()
  .refine(
    (p) => Object.values(p.counts).reduce((a, b) => a + b, 0) === p.total,
    'Contagens inconsistentes',
  );
export const indexSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: timestamp,
    months: z.array(z.string().regex(/^\d{4}\/\d{2}$/)),
    runs: z.array(z.object({ path: relativePath, summary: summarySchema })),
    pages: z.array(relativePath).max(1000).optional(),
  })
  .strict();
