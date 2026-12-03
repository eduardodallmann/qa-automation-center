import type { Entry } from '@zip.js/zip.js';
import {
  manifestSchema,
  relativePath,
  type EvidenceManifest,
} from '../../../../packages/shared/src/contracts';
export const ZIP_LIMITS = {
  compressed: 64 * 1024 * 1024,
  expanded: 100 * 1024 * 1024,
  file: 50 * 1024 * 1024,
  entries: 500,
};
export function validateEntryPaths(
  entries: Pick<
    Entry,
    | 'filename'
    | 'directory'
    | 'uncompressedSize'
    | 'compressedSize'
    | 'externalFileAttributes'
  >[],
) {
  const names = new Set<string>();
  let total = 0;
  for (const e of entries) {
    const path = e.directory ? e.filename.replace(/\/$/, '') : e.filename;
    relativePath.parse(path);
    if (names.has(e.filename)) throw new Error('Entrada duplicada no ZIP');
    names.add(e.filename);
    if (((e.externalFileAttributes >>> 16) & 0xf000) === 0xa000)
      throw new Error('Symlink no ZIP');
    total += e.uncompressedSize;
    if (
      e.uncompressedSize > ZIP_LIMITS.file ||
      total > ZIP_LIMITS.expanded ||
      e.uncompressedSize > Math.max(1, e.compressedSize) * 1000
    )
      throw new Error('Limite de descompressão excedido');
  }
  if (entries.length > ZIP_LIMITS.entries)
    throw new Error('Arquivos demais no ZIP');
}
export async function boundedEntry(
  entry: Entry,
  limit: number,
  signal?: AbortSignal,
) {
  if (entry.directory || !entry.getData) throw new Error('Arquivo ausente');
  const parts: Uint8Array[] = [];
  let size = 0;
  await entry.getData(
    new WritableStream<Uint8Array>({
      write(chunk) {
        size += chunk.length;
        if (size > Math.min(limit, entry.uncompressedSize) || signal?.aborted)
          throw new Error('Limite de leitura excedido ou leitura cancelada');
        parts.push(chunk);
      },
    }),
    { useWebWorkers: false, checkSignature: true, signal },
  );
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  if (size !== entry.uncompressedSize) throw new Error('Tamanho inconsistente');
  return bytes;
}
export function validateBytes(
  file: EvidenceManifest['files'][number],
  bytes: Uint8Array,
) {
  if (bytes.length !== file.sizeBytes)
    throw new Error('Tamanho difere do manifest');
  const is = (prefix: number[]) => prefix.every((v, i) => bytes[i] === v);
  if (
    file.kind === 'screenshot' &&
    (file.mimeType !== 'image/png' || !is([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    throw new Error('Assinatura PNG inválida');
  if (
    file.kind === 'video' &&
    (file.mimeType !== 'video/webm' || !is([26, 69, 223, 163]))
  )
    throw new Error('Assinatura WebM inválida');
  if (
    file.kind === 'trace' &&
    (file.mimeType !== 'application/zip' || !is([80, 75]))
  )
    throw new Error('Assinatura trace inválida');
  if (
    file.kind === 'log' &&
    (file.mimeType !== 'text/plain' || bytes.includes(0))
  )
    throw new Error('Log inválido');
  if (file.kind === 'json') {
    if (file.mimeType !== 'application/json') throw new Error('JSON inválido');
    JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }
}
export type LoadedEvidence = {
  manifest: EvidenceManifest;
  files: Map<string, Blob>;
};
export async function readEvidenceArchive(
  blob: Blob,
  runId: string,
  attempt: number,
  signal?: AbortSignal,
): Promise<LoadedEvidence> {
  if (blob.size > ZIP_LIMITS.compressed) throw new Error('ZIP excede 64 MiB');
  const { ZipReader, BlobReader } = await import('@zip.js/zip.js');
  const reader = new ZipReader(new BlobReader(blob), { useWebWorkers: false });
  try {
    const entries: Entry[] = [];
    for await (const entry of reader.getEntriesGenerator()) {
      entries.push(entry);
      if (entries.length > ZIP_LIMITS.entries)
        throw new Error('Arquivos demais no ZIP');
    }
    validateEntryPaths(entries);
    const entry = entries.find((e) => e.filename === 'manifest.json');
    if (!entry)
      throw new Error('manifest.json obrigatório na raiz do artifact');
    const manifest = manifestSchema.parse(
      JSON.parse(
        new TextDecoder().decode(await boundedEntry(entry, 256 * 1024, signal)),
      ),
    );
    if (manifest.runId !== runId || manifest.runAttempt !== attempt)
      throw new Error('ZIP pertence a outra execução ou tentativa');
    const paths = new Set<string>();
    const ids = new Set<string>();
    const files = new Map<string, Blob>();
    for (const f of manifest.files) {
      if (paths.has(f.relativePath) || ids.has(f.id))
        throw new Error('Manifest duplicado');
      paths.add(f.relativePath);
      ids.add(f.id);
      const target = entries.find((e) => e.filename === f.relativePath);
      if (!target) throw new Error('Arquivo do manifest ausente');
      if (f.kind === 'report') continue;
      const bytes = await boundedEntry(target, ZIP_LIMITS.file, signal);
      validateBytes(f, bytes);
      files.set(f.id, new Blob([new Uint8Array(bytes)], { type: f.mimeType }));
    }
    return { manifest, files };
  } finally {
    await reader.close();
  }
}
