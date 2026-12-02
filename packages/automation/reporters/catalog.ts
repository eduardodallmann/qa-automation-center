import type { Reporter, FullConfig, Suite } from '@playwright/test/reporter';
import { writeFileSync, mkdirSync } from 'node:fs';
import { relative } from 'node:path';
import { catalogSchema, type Catalog } from '../../shared/src/contracts';
export function catalogFromSuite(
  config: FullConfig,
  suite: Suite,
  sourceSha: string,
): Catalog {
  const grouped = new Map<
    string,
    { caseKey: string; test: Catalog['tests'][number] }
  >();
  for (const t of suite.allTests()) {
    const ids = t.tags.filter((tag) => tag.startsWith('@id-'));
    if (ids.length !== 1)
      throw new Error(`Um ID técnico obrigatório: ${t.title}`);
    const id = ids[0]!.slice(4);
    const ancestors: string[] = [];
    for (
      let parent = t.parent;
      parent && parent.type !== 'project';
      parent = parent.parent!
    )
      ancestors.unshift(parent.title ?? '');
    const key = `${t.location.file}:${t.location.line}:${t.location.column}:${ancestors.join('/')}::${t.title}`;
    const project = t.parent.project()!.name;
    const existing = grouped.get(id);
    if (existing) {
      if (existing.caseKey !== key) throw new Error(`ID duplicado: ${id}`);
      existing.test.projects.push(project);
      continue;
    }
    grouped.set(id, {
      caseKey: key,
      test: {
        id,
        title: t.title,
        description:
          t.annotations.find((a) => a.type === 'description')?.description ??
          '',
        system:
          t.annotations.find((a) => a.type === 'system')?.description ??
          relative(config.rootDir, t.location.file)
            .replaceAll('\\', '/')
            .split('/')[0]!,
        suite:
          t.annotations.find((a) => a.type === 'suite')?.description ??
          (t.tags.includes('@smoke') ? 'smoke' : 'default'),
        file: relative(config.rootDir, t.location.file).replaceAll('\\', '/'),
        tags: t.tags
          .filter((x) => !x.startsWith('@id-'))
          .map((x) => x.replace(/^@/, '')),
        environments: (
          t.annotations.find((a) => a.type === 'environments')?.description ??
          ''
        )
          .split(',')
          .filter(Boolean),
        projects: [project],
      },
    });
  }
  return catalogSchema.parse({
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    sourceSha,
    tests: [...grouped.values()].map((v) => v.test),
  });
}
export default class CatalogReporter implements Reporter {
  onBegin(config: FullConfig, suite: Suite) {
    const catalog = catalogFromSuite(config, suite, process.env.QA_SOURCE_SHA!);
    mkdirSync('.local-artifacts', { recursive: true });
    writeFileSync(
      '.local-artifacts/catalog.json',
      JSON.stringify(catalog, null, 2),
    );
  }
}
