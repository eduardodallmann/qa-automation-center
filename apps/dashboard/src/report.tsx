import { useEffect, useMemo, type ReactNode } from 'react';
import type { LoadedEvidence } from './lib/evidence';
import type {
  Catalog,
  RunSummary,
} from '../../../packages/shared/src/contracts';
import {
  qaEnvironment,
  qaProject,
} from '../../../packages/shared/src/projects';

type CaseResult = RunSummary['tests'][number];
type Step = CaseResult['attempts'][number]['steps'][number];

const STATUS: Record<string, string> = {
  passed: 'Aprovado',
  failed: 'Reprovado',
  flaky: 'Instável (passou após nova tentativa)',
  skipped: 'Ignorado',
  interrupted: 'Interrompido',
  timedOut: 'Tempo esgotado',
  unknown: 'Desconhecido',
};
const OUTCOME: Record<string, string> = {
  ...STATUS,
  cancelled: 'Cancelada',
  timed_out: 'Tempo esgotado',
  infrastructure_error: 'Erro de infraestrutura',
};
const fmtDate = (s: string) => new Date(s).toLocaleString('pt-BR');
const fmtDuration = (ms: number | null) =>
  ms === null
    ? 'N/D'
    : ms < 1000
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toFixed(1)} s`;

/** Reprovado por um defeito já registrado no próprio teste. */
export const isKnownFailure = (t: CaseResult) =>
  Boolean(t.knownIssue) && (t.status === 'failed' || t.status === 'timedOut');
const statusLabel = (t: CaseResult) =>
  `${STATUS[t.status] ?? t.status}${isKnownFailure(t) ? ' · Falha conhecida' : ''}`;

/** Gherkin derivado dos steps: primeiro = Dado, intermediários = Quando, último = Então. */
export function gherkinFromSteps(steps: Step[]) {
  if (!steps.length) return [];
  return steps.map((s, i) => ({
    keyword:
      steps.length === 1 || i === steps.length - 1
        ? 'Então'
        : i === 0
          ? 'Dado'
          : 'Quando',
    text: s.title,
    error: s.error,
  }));
}

/** "03-formulario-vazio" vira "formulario vazio". */
export function evidenceTitle(label?: string) {
  if (!label) return 'captura sem nome de passo';
  if (label === 'screenshot') return 'captura automática ao fim do teste';
  return label.replace(/^\d+-/, '').replace(/-/g, ' ');
}

function Shot({ blob, caption }: { blob: Blob; caption: string }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <figure className="report-figure">
      <img src={url} alt={caption} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Video({ blob, name }: { blob: Blob; name: string }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <figure className="report-figure no-print">
      <video controls preload="metadata" src={url} />
      <figcaption>
        Vídeo: {name} (somente na tela; não vai para o PDF)
      </figcaption>
    </figure>
  );
}

function Field({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? 'report-field wide' : 'report-field'}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function ExecutionReport({
  runId,
  attempt,
  actor,
  link,
  result,
  catalog,
  evidence,
}: {
  runId: string;
  attempt: number;
  actor?: string;
  link?: string;
  result: RunSummary;
  catalog?: Catalog;
  evidence: LoadedEvidence | null;
}) {
  const counts = result.counts;
  return (
    <article className="report" aria-label="Relatório de execução">
      <header className="report-cover">
        <p className="report-eyebrow">
          QA Automation Center · Relatório de execução
        </p>
        <h1>Execução #{runId}</h1>
        <p className="report-verdict" data-outcome={result.outcome}>
          {OUTCOME[result.outcome] ?? result.outcome}
        </p>
        <dl className="report-meta">
          <Field label="Tentativa">{attempt}</Field>
          <Field label="Ambiente">{result.environment ?? 'N/D'}</Field>
          <Field label="Navegador">{result.browser ?? 'N/D'}</Field>
          <Field label="Modo de evidência">
            {result.evidenceMode ?? 'N/D'}
          </Field>
          <Field label="Início">{fmtDate(result.startedAt)}</Field>
          <Field label="Fim">{fmtDate(result.finishedAt)}</Field>
          <Field label="Duração total">{fmtDuration(result.durationMs)}</Field>
          <Field label="Executado por">{actor ?? result.actor ?? 'N/D'}</Field>
          <Field label="Commit">
            <code>{result.sourceSha.slice(0, 12)}</code>
          </Field>
          <Field label="Origem">
            {link?.startsWith('https://github.com/') ? (
              <a href={link} target="_blank" rel="noreferrer">
                Abrir no GitHub
              </a>
            ) : (
              'Execução local'
            )}
          </Field>
        </dl>
        {counts && (
          <table className="report-table">
            <thead>
              <tr>
                <th>Total</th>
                <th>Aprovados</th>
                <th>Reprovados</th>
                <th>Instáveis</th>
                <th>Ignorados</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{result.tests.length}</td>
                <td>{counts.passed}</td>
                <td>{counts.failed + counts.timedOut}</td>
                <td>{counts.flaky}</td>
                <td>{counts.skipped}</td>
              </tr>
            </tbody>
          </table>
        )}
        {result.diagnostic && <p className="notice">{result.diagnostic}</p>}
        <h2>Sumário</h2>
        <table className="report-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Caso de teste</th>
              <th>Resultado</th>
              <th>Duração</th>
            </tr>
          </thead>
          <tbody>
            {result.tests.map((t) => (
              <tr key={`${t.testId}-${t.project}`}>
                <td>
                  <code className="report-id">{t.testId}</code>
                </td>
                <td>{t.title}</td>
                <td>{statusLabel(t)}</td>
                <td>{fmtDuration(t.durationMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </header>

      {result.tests.map((t, index) => {
        const entry = catalog?.tests.find((c) => c.id === t.testId);
        const last = t.attempts.at(-1);
        const gherkin = gherkinFromSteps(last?.steps ?? []);
        const files =
          evidence?.manifest.files.filter(
            (f) => f.testId === t.testId && f.project === t.project,
          ) ?? [];
        const shots = files.filter((f) => f.kind === 'screenshot');
        const videos = files.filter((f) => f.kind === 'video');
        const failedStep = last?.steps.find((s) => s.error);
        return (
          <section className="report-case" key={`${t.testId}-${t.project}`}>
            <h2>
              CT {index + 1} · {t.title}
            </h2>
            <dl className="report-meta">
              <Field label="ID técnico" wide>
                <code className="report-id">{t.testId}</code>
              </Field>
              <Field label="Projeto">
                {(entry && qaProject(entry.system)?.name) ??
                  qaEnvironment(result.environment ?? '')?.projectName ??
                  'N/D'}
              </Field>
              <Field label="Navegador">{t.project}</Field>
              <Field label="Resultado">
                <strong data-outcome={t.status}>{statusLabel(t)}</strong>
              </Field>
              <Field label="Duração">{fmtDuration(t.durationMs)}</Field>
              {entry && (
                <Field label="Sistema / suíte">
                  {entry.system} / {entry.suite}
                </Field>
              )}
              {entry && entry.tags.length > 0 && (
                <Field label="Tags">{entry.tags.join(', ')}</Field>
              )}
            </dl>

            {isKnownFailure(t) && (
              <p>
                <strong>Falha conhecida:</strong> {t.knownIssue}
              </p>
            )}

            <h3>Objetivo e resultado esperado</h3>
            <p>
              {entry?.description ||
                'Descrição não cadastrada no catálogo. Esperado: todos os steps concluem sem erro.'}
            </p>

            <h3>Cenário (Gherkin)</h3>
            {gherkin.length ? (
              <pre className="report-gherkin">
                {`Funcionalidade: ${entry?.system ?? t.project}\n  Cenário: ${t.title}\n${gherkin
                  .map((g) => `    ${g.keyword} ${g.text}`)
                  .join('\n')}`}
              </pre>
            ) : (
              <p className="muted">
                Sem steps registrados para esta tentativa.
              </p>
            )}
            <p className="muted">
              Gherkin derivado dos steps executados: o primeiro é o contexto
              (Dado), os intermediários são as ações (Quando) e o último é a
              validação (Então).
            </p>

            <h3>Resultado obtido</h3>
            <p>
              {STATUS[t.status] ?? t.status}
              {last
                ? ` em ${t.attempts.length} tentativa(s); última com ${fmtDuration(last.durationMs)}.`
                : '.'}
            </p>
            {failedStep && (
              <p>
                Step com falha: <strong>{failedStep.title}</strong>
              </p>
            )}
            {last?.error && <pre className="report-error">{last.error}</pre>}

            <h3>Passo a passo</h3>
            <table className="report-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Ação / validação</th>
                  <th>Duração</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {(last?.steps ?? []).map((s, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{s.title}</td>
                    <td>{fmtDuration(s.durationMs)}</td>
                    <td>{s.error ? 'Falhou' : 'OK'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3>Evidências</h3>
            {shots.length || videos.length ? (
              <>
                {shots.map((f, i) => {
                  const blob = evidence?.files.get(f.id);
                  return blob ? (
                    <Shot
                      key={f.id}
                      blob={blob}
                      caption={`Evidência ${i + 1} — ${evidenceTitle(f.label)} (tentativa ${(f.retry ?? 0) + 1}, ${f.relativePath}).`}
                    />
                  ) : null;
                })}
                {videos.map((f) => {
                  const blob = evidence?.files.get(f.id);
                  return blob ? (
                    <Video key={f.id} blob={blob} name={f.relativePath} />
                  ) : null;
                })}
              </>
            ) : (
              <p className="muted">
                Evidências não carregadas. Use “Carregar evidências” abaixo ou
                abra as abas Screenshots e Vídeos; modo econômico não gera
                capturas.
              </p>
            )}
          </section>
        );
      })}
      <footer className="report-footer">
        Gerado em {fmtDate(new Date().toISOString())} · QA Automation Center
      </footer>
    </article>
  );
}
