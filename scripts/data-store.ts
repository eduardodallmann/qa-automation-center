import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
const execute = promisify(execFile);
export class ApiFailure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export interface DataApi {
  call<T>(method: string, path: string, body?: unknown): Promise<T>;
}
export const ghApi: DataApi = {
  async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const args = [
      'api',
      '--method',
      method,
      '-H',
      'X-GitHub-Api-Version: 2026-03-10',
      path,
    ];
    if (body !== undefined) args.push('--input', '-');
    try {
      const child = execFile('gh', args, { maxBuffer: 5 * 1024 * 1024 });
      if (body !== undefined) child.stdin!.end(JSON.stringify(body));
      const result = await new Promise<string>((resolve, reject) => {
        let stdout = '';
        let stderr = '';
        child.stdout!.on('data', (c) => (stdout += c));
        child.stderr!.on('data', (c) => (stderr += c));
        child.on('error', reject);
        child.on('close', (code) =>
          code === 0
            ? resolve(stdout)
            : reject(
                new ApiFailure(
                  Number(stderr.match(/HTTP (\d+)/)?.[1] ?? 0),
                  stderr.replace(/https?:\/\/\S+/g, '[URL]').slice(0, 300),
                ),
              ),
        );
      });
      return result ? (JSON.parse(result) as T) : (undefined as T);
    } catch (e) {
      if (e instanceof ApiFailure) throw e;
      throw new ApiFailure(0, 'Falha ao executar GitHub CLI');
    }
  },
};
export async function repository() {
  const { stdout } = await execute('gh', [
    'repo',
    'view',
    '--json',
    'nameWithOwner,defaultBranchRef',
  ]);
  const repo = JSON.parse(stdout);
  return {
    fullName: repo.nameWithOwner as string,
    defaultBranch: repo.defaultBranchRef.name as string,
  };
}
export type Updates = Record<string, string | null>;
export class DataStore {
  constructor(
    public repo: string,
    private api: DataApi = ghApi,
    private sleep: (ms: number) => Promise<unknown> = delay,
  ) {
    if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo))
      throw new Error('Repositório inválido');
  }
  async read<T>(path: string): Promise<T | null> {
    try {
      const f = await this.api.call<{ content: string }>(
        'GET',
        `repos/${this.repo}/contents/${path}?ref=qa-data`,
      );
      return JSON.parse(
        Buffer.from(f.content.replaceAll('\n', ''), 'base64').toString('utf8'),
      ) as T;
    } catch (e) {
      if (e instanceof ApiFailure && e.status === 404) return null;
      throw e;
    }
  }
  async bootstrap(files: Updates) {
    try {
      await this.api.call('GET', `repos/${this.repo}/git/ref/heads/qa-data`);
      return;
    } catch (e) {
      if (!(e instanceof ApiFailure && e.status === 404)) throw e;
    }
    const tree = await this.api.call<{ sha: string }>(
      'POST',
      `repos/${this.repo}/git/trees`,
      {
        tree: Object.entries(files)
          .filter(([, content]) => content !== null)
          .map(([path, content]) => ({
            path,
            mode: '100644',
            type: 'blob',
            content,
          })),
      },
    );
    const commit = await this.api.call<{ sha: string }>(
      'POST',
      `repos/${this.repo}/git/commits`,
      {
        message: 'chore: inicializar metadados QA',
        tree: tree.sha,
        parents: [],
      },
    );
    try {
      await this.api.call('POST', `repos/${this.repo}/git/refs`, {
        ref: 'refs/heads/qa-data',
        sha: commit.sha,
      });
    } catch (e) {
      if (!(e instanceof ApiFailure && e.status === 422)) throw e;
      await this.api.call('GET', `repos/${this.repo}/git/ref/heads/qa-data`);
    }
  }
  async transaction(makeUpdates: () => Promise<Updates>, message: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const ref = await this.api.call<{ object: { sha: string } }>(
        'GET',
        `repos/${this.repo}/git/ref/heads/qa-data`,
      );
      const parent = await this.api.call<{ tree: { sha: string } }>(
        'GET',
        `repos/${this.repo}/git/commits/${ref.object.sha}`,
      );
      const updates = await makeUpdates();
      if (!Object.keys(updates).length) return;
      const tree = await this.api.call<{ sha: string }>(
        'POST',
        `repos/${this.repo}/git/trees`,
        {
          base_tree: parent.tree.sha,
          tree: Object.entries(updates).map(([path, content]) =>
            content === null
              ? { path, mode: '100644', type: 'blob', sha: null }
              : { path, mode: '100644', type: 'blob', content },
          ),
        },
      );
      const commit = await this.api.call<{ sha: string }>(
        'POST',
        `repos/${this.repo}/git/commits`,
        { message, tree: tree.sha, parents: [ref.object.sha] },
      );
      try {
        await this.api.call(
          'PATCH',
          `repos/${this.repo}/git/refs/heads/qa-data`,
          { sha: commit.sha, force: false },
        );
        return;
      } catch (e) {
        if (
          !(e instanceof ApiFailure && [409, 422].includes(e.status)) ||
          attempt === 4
        )
          throw e;
        await this.sleep(200 * 2 ** attempt + Math.random() * 100);
      }
    }
  }
}
