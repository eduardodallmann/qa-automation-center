import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value)
    throw new Error(
      `CONFIGURACAO_AUSENTE: defina ${name} em .env.local ou nas Variables do repositório.`,
    );
  return value;
}
