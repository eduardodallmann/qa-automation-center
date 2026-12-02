import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
for (const name of readdirSync('.github/workflows')) {
  const doc = parse(readFileSync(`.github/workflows/${name}`, 'utf8'));
  if (!doc.name || !doc.on || !doc.jobs)
    throw new Error(`Workflow inválido: ${name}`);
  if (doc.on.pull_request_target)
    throw new Error('pull_request_target proibido');
  for (const job of Object.values(doc.jobs) as {
    steps?: { uses?: string }[];
    ['timeout-minutes']?: number;
  }[]) {
    if (!job['timeout-minutes']) throw new Error('Timeout obrigatório');
    for (const step of job.steps ?? [])
      if (step.uses && !/^[^@]+@[a-f0-9]{40}$/.test(step.uses))
        throw new Error('Action sem SHA fixado');
  }
}
const binary = existsSync('.local-artifacts/tools/actionlint')
  ? '.local-artifacts/tools/actionlint'
  : 'actionlint';
const result = spawnSync(binary, ['-shellcheck='], {
  stdio: 'inherit',
  shell: false,
});
if (result.error)
  throw new Error(
    'Instale actionlint com pnpm workflows:install (Linux x64) ou pacote oficial no PATH.',
  );
if (result.status !== 0) process.exit(result.status ?? 1);
console.log('Workflows validados com actionlint 1.7.12.');
