import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Conteudo } from '../../pages/lp/landing';

const arquivo = (codigo: string) =>
  fileURLToPath(new URL(`./conteudo/${codigo}.json`, import.meta.url));

/** `QA_LP_ATUALIZAR=1` grava o que está em QA como nova referência. */
export const atualizarReferencia = () => process.env.QA_LP_ATUALIZAR === '1';

export function gravarReferencia(codigo: string, conteudo: Conteudo) {
  mkdirSync(dirname(arquivo(codigo)), { recursive: true });
  writeFileSync(arquivo(codigo), `${JSON.stringify(conteudo, null, 2)}\n`);
}

export function lerReferencia(codigo: string): Conteudo {
  if (!existsSync(arquivo(codigo)))
    throw new Error(
      `Sem referência de conteúdo para ${codigo}: rode com QA_LP_ATUALIZAR=1.`,
    );
  return JSON.parse(readFileSync(arquivo(codigo), 'utf8')) as Conteudo;
}
