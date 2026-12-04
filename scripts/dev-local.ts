/** `pnpm dev:local`: sobe o executor local e o Vite em modo local. */
import { spawn } from 'node:child_process';

const env = {
  ...process.env,
  VITE_QA_MODE: 'local',
  VITE_QA_DASHBOARD_TOKEN: '',
};
const children = [
  ['--import', 'tsx', 'scripts/local-runner.ts'],
  [
    'node_modules/vite/bin/vite.js',
    '--config',
    'apps/dashboard/vite.config.ts',
  ],
].map((args) =>
  spawn(process.execPath, args, { stdio: 'inherit', shell: false, env }),
);
let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
for (const child of children) child.on('exit', (code) => stop(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => stop(0));
