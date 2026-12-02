import { mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
if (process.platform !== 'linux' || process.arch !== 'x64')
  throw new Error(
    'Instale actionlint 1.7.12 pelo pacote oficial para seu sistema e adicione ao PATH.',
  );
const response = await fetch(
  'https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz',
);
if (!response.ok) throw new Error('Download actionlint falhou');
const bytes = Buffer.from(await response.arrayBuffer());
if (
  createHash('sha256').update(bytes).digest('hex') !==
  '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8'
)
  throw new Error('Checksum actionlint inválido');
mkdirSync('.local-artifacts/tools', { recursive: true });
writeFileSync('.local-artifacts/tools/actionlint.tar.gz', bytes);
execFileSync('tar', [
  '-xzf',
  '.local-artifacts/tools/actionlint.tar.gz',
  '-C',
  '.local-artifacts/tools',
  'actionlint',
]);
chmodSync('.local-artifacts/tools/actionlint', 0o755);
