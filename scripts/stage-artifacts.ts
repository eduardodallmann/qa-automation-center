import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  readdirSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  manifestSchema,
  summarySchema,
  type EvidenceManifest,
} from '../packages/shared/src/contracts';
const root = '.local-artifacts/current';
const summary = summarySchema.parse(
  JSON.parse(readFileSync(`${root}/result/summary.json`, 'utf8')),
);
const outputs: Record<string, string> = {};
for (const [role, days] of Object.entries({
  result: 90,
  failures: 15,
  success: 3,
  report: 15,
})) {
  const raw = process.env[`QA_RETENTION_${role.toUpperCase()}`] ?? String(days);
  if (!/^\d+$/.test(raw)) throw new Error(`Retenção inválida para ${role}`);
  outputs[`retention_${role}`] = String(Math.min(90, Math.max(1, Number(raw))));
  if (Number(raw) !== Number(outputs[`retention_${role}`]))
    console.warn(
      `Retenção ${role} limitada a ${outputs[`retention_${role}`]} dias`,
    );
}
for (const role of ['failures', 'success']) {
  try {
    const manifest = manifestSchema.parse(
      JSON.parse(readFileSync(`${root}/${role}/manifest.json`, 'utf8')),
    );
    outputs[`has_${role}`] = String(manifest.files.length > 0);
  } catch {
    outputs[`has_${role}`] = 'false';
  }
}
if (['complete', 'debug'].includes(summary.evidenceMode ?? '')) {
  const files: EvidenceManifest['files'] = [];
  function visit(dir: string, prefix = '') {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const rel = prefix + name;
      if (statSync(path).isDirectory()) visit(path, rel + '/');
      else
        files.push({
          id: `report-${files.length}`,
          kind: 'report',
          relativePath: rel,
          mimeType: 'application/octet-stream',
          sizeBytes: statSync(path).size,
          artifactRole: 'report',
        });
    }
  }
  visit(`${root}/report`);
  writeFileSync(
    `${root}/report/manifest.json`,
    JSON.stringify(
      manifestSchema.parse({
        schemaVersion: 1,
        runId: summary.runId,
        runAttempt: summary.runAttempt,
        files,
        omitted: [],
      }),
    ),
  );
}
if (process.env.GITHUB_OUTPUT)
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    Object.entries(outputs)
      .map(([k, v]) => `${k}=${v}\n`)
      .join(''),
  );
console.log(outputs);
