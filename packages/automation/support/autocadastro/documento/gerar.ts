import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requiredEnv } from '../env';
import type { MassaEc } from '../massa/ec';

export function gerarCedulaEc(massa: MassaEc, output: string) {
  execFileSync(
    process.env.QA_PYTHON ??
      (process.platform === 'win32' ? 'python' : 'python3'),
    [
      fileURLToPath(new URL('./generate_document.py', import.meta.url)),
      `--templates=${requiredEnv('QA_DOCUMENT_TEMPLATES_DIR')}`,
      `--output=${output}`,
      `--name=${massa.firstName}`,
      `--lastname=${massa.lastName}`,
      `--birthdate=${massa.birthday}`,
      `--document=${massa.document}`,
    ],
    { stdio: 'pipe' },
  );
  return {
    front: join(output, 'ci_ec_front.png'),
    back: join(output, 'ci_ec_back.png'),
  };
}
