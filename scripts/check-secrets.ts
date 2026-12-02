import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
for (const path of paths) {
  if (
    path.startsWith('.local-artifacts/') ||
    /\.(webm|mp4|png|zip)$/.test(path) ||
    (/(?:^|\/)\.env/.test(path) && !path.endsWith('.env.example'))
  )
    throw new Error(`Arquivo proibido versionado: ${path}`);
  const text = readFileSync(path, 'utf8');
  if (
    /(?:github_pat_[A-Za-z0-9_]{40,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----)/.test(
      text,
    )
  )
    throw new Error(`Possível credencial: ${path}`);
}
console.log(
  `Revisão de arquivos versionados: ${paths.length} arquivos, nenhum padrão de credencial/evidência proibida.`,
);
