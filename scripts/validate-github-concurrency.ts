import { randomUUID } from 'node:crypto';
import { bootstrap } from './bootstrap-data';
const store = await bootstrap();
const key = randomUUID();
const paths = [
  `validation/concurrency/${key}-a.json`,
  `validation/concurrency/${key}-b.json`,
];
await Promise.all(
  paths.map((path, i) =>
    store.transaction(
      async () => ({
        [path]: JSON.stringify({
          schemaVersion: 1,
          validationId: key,
          writer: i,
        }),
      }),
      `qa: validar concorrência ${i}`,
    ),
  ),
);
for (const path of paths) {
  const data = await store.read<{ validationId: string }>(path);
  if (data?.validationId !== key)
    throw new Error('Publicação concorrente perdeu dados');
}
console.log(
  `Concorrência real aprovada: 2 writers preservados; validação ${key}`,
);
await store.transaction(
  async () => Object.fromEntries(paths.map((path) => [path, null])),
  'qa: limpar arquivos temporários de validação',
);
