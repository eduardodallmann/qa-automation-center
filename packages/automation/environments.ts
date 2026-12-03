import { qaEnvironment } from '../shared/src/projects';

export function resolveEnvironment(environment: string, browser: string) {
  const value = qaEnvironment(environment);
  if (!value) throw new Error('Ambiente não permitido');
  if (browser !== 'chromium')
    throw new Error('Browser não configurado para este ambiente');
  return { ...value, baseURL: new URL(value.url).origin + '/' };
}
