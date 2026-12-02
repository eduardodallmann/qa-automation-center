import { describe, it, expect } from 'vitest';
import { ZipWriter, Uint8ArrayWriter, Uint8ArrayReader } from '@zip.js/zip.js';
import {
  importEvidence,
  validateEntryPaths,
  validateBytes,
  ZIP_LIMITS,
} from './evidence';
import {
  manifestSchema,
  progressSchema,
  summarySchema,
} from '../../../../packages/shared/src/contracts';
import { summary } from '../../../../packages/shared/fixtures/data';
async function zip(files: Record<string, Uint8Array | string>) {
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  for (const [name, value] of Object.entries(files))
    await writer.add(
      name,
      new Uint8ArrayReader(
        typeof value === 'string' ? new TextEncoder().encode(value) : value,
      ),
    );
  return new Blob([new Uint8Array(await writer.close())]);
}
const file = {
  id: 'log',
  kind: 'log' as const,
  relativePath: 'log.txt',
  mimeType: 'text/plain',
  sizeBytes: 2,
  artifactRole: 'result' as const,
};
const manifest = {
  schemaVersion: 1,
  runId: '123',
  runAttempt: 1,
  files: [file],
};
const entry = {
  filename: 'x',
  directory: false,
  uncompressedSize: 1,
  compressedSize: 1,
  externalFileAttributes: 0,
};
describe('ZIP seguro', () => {
  it('importa manifest e log, verifica run e tentativa', async () => {
    const blob = await zip({
      'manifest.json': JSON.stringify(manifest),
      'log.txt': 'ok',
    });
    const result = await importEvidence(blob, '123', 1);
    expect(await result.files.get('log')!.text()).toBe('ok');
    await expect(importEvidence(blob, '456', 1)).rejects.toThrow('outra');
    await expect(importEvidence(blob, '123', 2)).rejects.toThrow('outra');
  });
  it('rejeita zip inválido, sem manifest ou arquivo ausente', async () => {
    await expect(importEvidence(new Blob(['bad']), '123', 1)).rejects.toThrow();
    await expect(
      importEvidence(await zip({ 'x.txt': 'x' }), '123', 1),
    ).rejects.toThrow('obrigatório');
    await expect(
      importEvidence(
        await zip({ 'manifest.json': JSON.stringify(manifest) }),
        '123',
        1,
      ),
    ).rejects.toThrow('ausente');
  });
  it('rejeita manifest duplicado e tamanho forjado', async () => {
    await expect(
      importEvidence(
        await zip({
          'manifest.json': JSON.stringify({ ...manifest, files: [file, file] }),
          'log.txt': 'ok',
        }),
        '123',
        1,
      ),
    ).rejects.toThrow('duplicado');
    await expect(
      importEvidence(
        await zip({
          'manifest.json': JSON.stringify(manifest),
          'log.txt': 'wrong',
        }),
        '123',
        1,
      ),
    ).rejects.toThrow('Tamanho');
  });
  it('não renderiza conteúdo ativo de relatório', async () => {
    const result = await importEvidence(
      await zip({
        'manifest.json': JSON.stringify({
          ...manifest,
          files: [{ ...file, kind: 'report', relativePath: 'index.html' }],
        }),
        'index.html': '<script>alert(1)</script>',
      }),
      '123',
      1,
    );
    expect(result.files.size).toBe(0);
  });
  it.each(['../x', '/x', 'C:/x', 'x/../y', 'a\\b'])(
    'bloqueia traversal %s',
    (filename) =>
      expect(() => validateEntryPaths([{ ...entry, filename }])).toThrow(),
  );
  it('bloqueia symlinks, duplicatas, quantidade, tamanho e bomba', () => {
    expect(() =>
      validateEntryPaths([{ ...entry, externalFileAttributes: 0xa000 << 16 }]),
    ).toThrow('Symlink');
    expect(() => validateEntryPaths([entry, entry])).toThrow('duplicada');
    expect(() =>
      validateEntryPaths([{ ...entry, uncompressedSize: ZIP_LIMITS.file + 1 }]),
    ).toThrow();
    expect(() =>
      validateEntryPaths(
        Array.from({ length: 501 }, (_, i) => ({
          ...entry,
          filename: String(i),
        })),
      ),
    ).toThrow('demais');
    expect(() =>
      validateEntryPaths([
        { ...entry, uncompressedSize: 10001, compressedSize: 1 },
      ]),
    ).toThrow();
    expect(() =>
      validateEntryPaths([{ ...entry, filename: 'folder/', directory: true }]),
    ).not.toThrow();
  });
  it('valida bytes de PNG, WebM, trace, logs e JSON', () => {
    for (const kind of ['screenshot', 'video', 'trace', 'log', 'json'] as const)
      expect(() =>
        validateBytes({ ...file, kind, sizeBytes: 2 }, new Uint8Array([0, 0])),
      ).toThrow();
    for (const [kind, mimeType, data] of [
      ['screenshot', 'image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
      ['video', 'video/webm', [26, 69, 223, 163]],
      ['trace', 'application/zip', [80, 75]],
    ] as const)
      expect(() =>
        validateBytes(
          { ...file, kind, mimeType, sizeBytes: data.length },
          new Uint8Array(data),
        ),
      ).not.toThrow();
    expect(() =>
      validateBytes(
        { ...file, kind: 'json', mimeType: 'application/json' },
        new TextEncoder().encode('{}'),
      ),
    ).not.toThrow();
  });
  it('limite comprimido impede parsing e cancelamento aborta', async () => {
    await expect(
      importEvidence({ size: ZIP_LIMITS.compressed + 1 } as Blob, '123', 1),
    ).rejects.toThrow('64');
    const c = new AbortController();
    c.abort();
    await expect(
      importEvidence(
        await zip({
          'manifest.json': JSON.stringify(manifest),
          'log.txt': 'ok',
        }),
        '123',
        1,
        c.signal,
      ),
    ).rejects.toThrow();
  });
  it('schemas recusam versão, contagens e paths inválidos', () => {
    expect(
      manifestSchema.safeParse({
        ...manifest,
        files: [{ ...file, relativePath: '../x' }],
      }).success,
    ).toBe(false);
    expect(
      summarySchema.safeParse({ ...summary, schemaVersion: 2 }).success,
    ).toBe(false);
    const p = {
      schemaVersion: 1,
      runId: '123',
      runAttempt: 1,
      requestId: summary.requestId,
      sequence: 1,
      updatedAt: summary.startedAt,
      total: 1,
      counts: { pending: 0, running: 0, passed: 1, failed: 0, skipped: 0 },
      activeTests: [],
    };
    expect(progressSchema.safeParse(p).success).toBe(true);
    expect(progressSchema.safeParse({ ...p, total: 2 }).success).toBe(false);
  });
});
