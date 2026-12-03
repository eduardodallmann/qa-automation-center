import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requiredEnv } from '../env';
import type { Massa, Pais } from '../pais';

export function gerarDocumento(pais: Pais, massa: Massa, output: string) {
  execFileSync(
    process.env.QA_PYTHON ??
      (process.platform === 'win32' ? 'python' : 'python3'),
    [
      fileURLToPath(new URL('./generate_document.py', import.meta.url)),
      `--country=${pais.codigo}`,
      `--templates=${requiredEnv('QA_DOCUMENT_TEMPLATES_DIR')}`,
      `--output=${output}`,
      `--name=${massa.firstName}`,
      // Só o primeiro sobrenome cabe no layout do documento.
      `--lastname=${massa.lastName.split(' ')[0]}`,
      `--birthdate=${massa.birthday}`,
      `--document=${massa.document}`,
    ],
    { stdio: 'pipe' },
  );
  return {
    front: join(output, 'front.png'),
    back: join(output, 'back.png'),
  };
}
