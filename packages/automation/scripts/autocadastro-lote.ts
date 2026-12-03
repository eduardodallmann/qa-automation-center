/**
 * Vários cadastros independentes, por exemplo `--pedido br:5,ec,mx`.
 * Cada um roda em um processo próprio, com massa, pasta e limite de tempo
 * próprios: a falha de um não interrompe os outros.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { selectionPattern } from '../../shared/src/validation';
import { testEnvironment } from './run-selection';

const paises = ['br', 'ar', 'co', 'cl', 'mx', 'ec', 'pe'];
const maximoSimultaneo = 3;
const maximoPorPedido = 30;

export function lerPedido(pedido: string) {
  const fila = pedido.split(',').flatMap((item) => {
    const [pais = '', quantidade = '1', ...resto] = item.trim().split(':');
    const total = Number(quantidade);
    if (
      resto.length ||
      !paises.includes(pais) ||
      !Number.isInteger(total) ||
      total < 1
    )
      throw new Error(
        `Pedido inválido: "${item}". Use país[:quantidade], com ${paises.join(', ')}.`,
      );
    return Array<string>(Math.min(total, maximoPorPedido + 1)).fill(pais);
  });
  if (fila.length > maximoPorPedido)
    throw new Error(`No máximo ${maximoPorPedido} cadastros por pedido.`);
  return fila;
}

function opcoes(args: string[]) {
  const parsed: Record<string, string> = {};
  if (args[0] === '--') args = args.slice(1);
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i]!;
    if (
      !['--pedido', '--simultaneos', '--evidence'].includes(flag) ||
      !args[i + 1]
    )
      throw new Error(
        'Uso: --pedido br:5,ec [--simultaneos 1-3] [--evidence standard]',
      );
    parsed[flag] = args[i + 1]!;
  }
  const simultaneos = Number(parsed['--simultaneos'] ?? 2);
  const evidence = parsed['--evidence'] ?? 'standard';
  if (
    !Number.isInteger(simultaneos) ||
    simultaneos < 1 ||
    simultaneos > maximoSimultaneo
  )
    throw new Error(`--simultaneos deve ser de 1 a ${maximoSimultaneo}.`);
  if (!['economic', 'standard', 'complete', 'debug'].includes(evidence))
    throw new Error('Modo de evidência inválido.');
  return {
    fila: lerPedido(parsed['--pedido'] ?? ''),
    simultaneos,
    evidence,
  };
}

interface Linha {
  numero: number;
  pais: string;
  resultado: string;
  etapa: string;
  tempo: string;
  documento: string;
  email: string;
  senha: string;
  pasta: string;
}

async function executar(
  pais: string,
  numero: number,
  base: string,
  evidence: string,
  sourceSha: string,
): Promise<Linha> {
  const pasta = `${base}/${String(numero).padStart(2, '0')}-${pais}`;
  const id = `autocadastro-${pais}-cadastro-completo`;
  const requestId = randomUUID();
  mkdirSync(`${pasta}/result`, { recursive: true });
  writeFileSync(
    `${pasta}/result/request.json`,
    JSON.stringify({
      requestId,
      selectionType: 'test',
      selectionValue: id,
      environment: 'autocadastro-qa',
      browser: 'chromium',
      evidenceMode: evidence,
      sourceSha,
      selectedIds: [id],
    }),
  );
  const log = createWriteStream(`${pasta}/execucao.log`);
  let saida = '';
  const inicio = Date.now();
  const codigo = await new Promise<number>((resolve) => {
    const child = spawn(
      process.execPath,
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--config',
        'packages/automation/playwright.config.ts',
        '--project',
        'chromium',
        '--grep',
        selectionPattern([id]),
      ],
      {
        env: {
          ...testEnvironment(process.env),
          QA_ENVIRONMENT: 'autocadastro-qa',
          QA_BROWSER: 'chromium',
          QA_OUTPUT: pasta,
          QA_EVIDENCE: evidence,
          QA_REQUEST_ID: requestId,
          QA_SOURCE_SHA: sourceSha,
          QA_MASSA_FILE: `${pasta}/massa.json`,
        },
      },
    );
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (chunk: Buffer) => {
        saida += chunk.toString();
        log.write(chunk);
      });
    child.on('error', () => resolve(1));
    child.on('close', (status) => resolve(status ?? 1));
  });
  log.end();

  const final = /Resultado do cadastro \([^)]*\): (.+)/
    .exec(saida)?.[1]
    ?.trim();
  const etapas = [...saida.matchAll(/ etapa (\S+)/g)];
  const massa = existsSync(`${pasta}/massa.json`)
    ? (JSON.parse(readFileSync(`${pasta}/massa.json`, 'utf8')) as {
        document: string;
        email: string;
        password: string;
      })
    : undefined;
  const resultado =
    codigo === 0 && final
      ? final
      : codigo === 0 && /\b1 skipped\b/.test(saida)
        ? 'BLOQUEADO (biometria)'
        : 'FALHOU';
  const segundos = Math.round((Date.now() - inicio) / 1000);
  return {
    numero,
    pais: pais.toUpperCase(),
    resultado,
    etapa: final ? 'fim' : (etapas.at(-1)?.[1] ?? '-'),
    tempo: `${Math.floor(segundos / 60)}m${String(segundos % 60).padStart(2, '0')}s`,
    documento: massa?.document ?? '-',
    email: massa?.email ?? '-',
    senha: massa?.password ?? '-',
    pasta,
  };
}

function tabela(linhas: Linha[]) {
  return [
    '| # | País | Resultado | Última etapa | Tempo | Documento | E-mail | Senha | Evidência |',
    '| - | - | - | - | - | - | - | - | - |',
    ...linhas.map(
      (l) =>
        `| ${l.numero} | ${l.pais} | ${l.resultado} | ${l.etapa} | ${l.tempo} | ${l.documento} | ${l.email} | ${l.senha} | ${l.pasta} |`,
    ),
  ].join('\n');
}

async function main() {
  const { fila, simultaneos, evidence } = opcoes(process.argv.slice(2));
  const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
  const base = `.local-artifacts/lote/${carimbo}-${process.pid}`;
  mkdirSync(base, { recursive: true });
  console.log(
    `${fila.length} cadastro(s), até ${simultaneos} ao mesmo tempo. Pasta: ${base}`,
  );

  const linhas: Linha[] = [];
  let proximo = 0;
  const trabalhar = async () => {
    while (proximo < fila.length) {
      const indice = proximo++;
      const linha = await executar(
        fila[indice]!,
        indice + 1,
        base,
        evidence,
        sourceSha,
      );
      linhas.push(linha);
      linhas.sort((a, b) => a.numero - b.numero);
      // Gravado a cada término: o resumo parcial sobrevive a uma interrupção.
      writeFileSync(`${base}/resumo.md`, `${tabela(linhas)}\n`);
      console.log(
        `[${linhas.length}/${fila.length}] #${linha.numero} ${linha.pais}: ${linha.resultado} (${linha.tempo})`,
      );
    }
  };
  await Promise.all(Array.from({ length: simultaneos }, trabalhar));

  console.log(`\n${tabela(linhas)}\n\nResumo: ${base}/resumo.md`);
  process.exitCode = linhas.some((l) => l.resultado === 'FALHOU') ? 1 : 0;
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/autocadastro-lote.ts'))
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
