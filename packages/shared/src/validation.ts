import {
  catalogSchema,
  requestSchema,
  type Catalog,
  type RunRequest,
} from './contracts';
import { qaEnvironment } from './projects';
export function selectTests(catalog: Catalog, input: RunRequest) {
  const c = catalogSchema.parse(catalog);
  const r = requestSchema.parse(input);
  if (r.catalogSha && r.catalogSha !== c.sourceSha)
    throw new Error('Catálogo desatualizado: atualize antes de executar.');
  const environment = qaEnvironment(r.environment);
  if (!environment) throw new Error('Ambiente não permitido');
  const tests = c.tests
    .filter(
      (t) =>
        t.system === environment.projectId &&
        t.environments.includes(r.environment) &&
        t.projects.includes(r.browser),
    )
    .filter(
      (t) =>
        r.selectionType === 'all' ||
        (r.selectionType === 'test'
          ? t.id === r.selectionValue
          : r.selectionType === 'suite'
            ? t.suite === r.selectionValue
            : t.tags.includes(r.selectionValue)),
    );
  if (!tests.length)
    throw new Error('Nenhum teste selecionado; execução recusada.');
  return tests;
}
export function selectionPattern(ids: string[]) {
  if (!ids.length) throw new Error('Seleção vazia');
  return `(?:^|\\s)@id-(?:${ids
    .map((id) => {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
        throw new Error('ID inválido');
      return id;
    })
    .join('|')})(?=\\s|$)`;
}
export function sanitize(text: string, limit = 4000) {
  return text
    .replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'), '')
    .replace(/(?:github_pat_|gh[pousr]_)[A-Za-z0-9_]+/g, '[TOKEN]')
    .replace(/(?:Bearer|token)\s+[^\s]+/gi, '[CREDENCIAL]')
    .replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, '$1?[REMOVIDO]')
    .slice(0, limit);
}
export function safeIntegerId(id: unknown): string {
  if (typeof id === 'string' && /^\d+$/.test(id)) return id;
  if (typeof id === 'number' && Number.isSafeInteger(id) && id >= 0)
    return String(id);
  throw new Error('ID GitHub inválido ou fora da precisão segura');
}
