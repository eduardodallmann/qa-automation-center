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

const caminho = (relativo: string) =>
  fileURLToPath(new URL(relativo, import.meta.url));

/** Referência de uma lista (FAQ, vídeos), versionada ao lado do conteúdo. */
export function conferirLista<T>(nome: string, atual: T[]): T[] {
  const destino = caminho(`./conteudo/${nome}.json`);
  if (atualizarReferencia()) {
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, `${JSON.stringify(atual, null, 2)}\n`);
    return atual;
  }
  if (!existsSync(destino))
    throw new Error(`Sem referência ${nome}: rode com QA_LP_ATUALIZAR=1.`);
  return JSON.parse(readFileSync(destino, 'utf8')) as T[];
}

/**
 * Imagem de referência da comparação visual. Fica fora do Git: o repositório
 * é público e `security:check` não permite PNG.
 */
export const imagemDeReferencia = (nome: string) =>
  caminho(`../../../../.local-artifacts/lp-visual/${nome}.png`);
