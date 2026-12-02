export const environments = {
  'natura-public': {
    baseURL: 'https://www.natura.com.br/',
    projects: ['chromium'],
  },
} as const;

export function resolveEnvironment(environment: string, browser: string) {
  if (!Object.hasOwn(environments, environment))
    throw new Error('Ambiente não permitido');
  const value = environments[environment as keyof typeof environments];
  if (!(value.projects as readonly string[]).includes(browser))
    throw new Error('Browser não configurado para este ambiente');
  return value;
}
