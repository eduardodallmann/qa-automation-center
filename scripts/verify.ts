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
  const manager = process.env.npm_execpath;
  if (!manager) throw new Error('Execute este comando com pnpm verify.');
  const js = /\.[cm]?js$/.test(manager);
  const r = spawnSync(
    js ? process.execPath : manager,
    [...(js ? [manager] : []), script],
    { stdio: 'inherit', shell: false },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
}
