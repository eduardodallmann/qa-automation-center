import { spawnSync } from 'node:child_process';
for (const script of [
  'lint',
  'format:check',
  'typecheck',
  'test',
  'build',
  'qa:catalog',
  'workflows:check',
  'security:check',
]) {
  console.log(`Verificando ${script}`);
  const r = spawnSync(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    [script],
    { stdio: 'inherit', shell: false },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
}
