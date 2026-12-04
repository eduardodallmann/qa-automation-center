import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  type ReactNode,
  type FormEvent,
} from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  HashRouter,
  NavLink,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
  Link,
} from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  FlaskConical,
  History,
  Settings,
  CalendarClock,
  LogOut,
  RefreshCw,
  Play,
  ExternalLink,
  ShieldCheck,
  Search,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock3,
} from 'lucide-react';
import {
  GitHubClient,
  GitHubError,
  AmbiguousDispatch,
  safeGitHubLink,
  type WorkflowRun,
} from './lib/github';
import { LocalClient, type DashboardClient } from './lib/local';
import { readEvidenceArchive, type LoadedEvidence } from './lib/evidence';
import { ExecutionReport, isKnownFailure } from './report';
import {
  requestSchema,
  type Catalog,
  type RunRequest,
} from '../../../packages/shared/src/contracts';
import { selectTests } from '../../../packages/shared/src/validation';
import { metrics, nativeStatus } from '../../../packages/shared/src/status';
import {
  qaProjects,
  qaProject,
  qaEnvironment,
  environmentLabel,
} from '../../../packages/shared/src/projects';
type Session = {
  client: DashboardClient;
  login: string;
  defaultBranch: string;
  key: string;
  shared: boolean;
};
const sharedToken = (import.meta.env.VITE_QA_DASHBOARD_TOKEN ?? '').trim();
const dashboardOwner = import.meta.env.VITE_QA_OWNER ?? 'eduardodallmann';
const dashboardRepo = import.meta.env.VITE_QA_REPO ?? 'qa-automation-center';
// Modo local (pnpm dev:local): só no servidor de desenvolvimento, sem token.
const localMode =
  import.meta.env.DEV && import.meta.env.VITE_QA_MODE === 'local';
function localSession(): Session {
  return {
    client: new LocalClient(dashboardOwner, dashboardRepo),
    login: 'local',
    defaultBranch: 'main',
    key: 'local',
    shared: false,
  };
}
// A conta dona do repositório não aparece na interface nem no PDF.
const PRODUCT = 'QA Automation Center';
const shownName = (name?: string) =>
  name?.toLowerCase() === dashboardOwner.toLowerCase() ? PRODUCT : name;
type Pending = { uuid: string; message: string };
const Context = createContext<{
  session: Session;
  logout: () => void;
  pending: Pending | null;
  setPending: (p: Pending | null) => void;
}>(null!);
const useSession = () => useContext(Context);
const date = (s: string) => new Date(s).toLocaleString('pt-BR');
const duration = (ms: number | null) =>
  ms === null
    ? 'N/D'
    : ms < 1000
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toFixed(1)} s`;
function ErrorMessage({ error }: { error: unknown }) {
  return error ? (
    <div role="alert" className="notice error">
      <AlertCircle size={18} />
      <span>
        {error instanceof GitHubError || error instanceof Error
          ? error.message
          : 'Não foi possível carregar os dados.'}
      </span>
    </div>
  ) : null;
}
function External({ href, children }: { href: string; children: ReactNode }) {
  const safe = safeGitHubLink(href);
  return safe ? (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={14} />
    </a>
  ) : null;
}
function Status({ status }: { status: string }) {
  const good = ['passed', 'success', 'flaky', 'Concluída'].includes(status);
  const bad = [
    'failed',
    'failure',
    'timedOut',
    'infrastructure_error',
    'Falhou',
    'Tempo esgotado',
  ].includes(status);
  return (
    <span className={`status ${good ? 'good' : bad ? 'bad' : ''}`}>
      {good ? (
        <CheckCircle2 size={14} />
      ) : bad ? (
        <AlertCircle size={14} />
      ) : (
        <Clock3 size={14} />
      )}
      <span>
        {(
          {
            passed: 'Aprovado',
            failed: 'Falhou',
            flaky: 'Instável',
            skipped: 'Ignorado',
            interrupted: 'Interrompido',
            timedOut: 'Tempo esgotado',
            cancelled: 'Cancelado',
            timed_out: 'Tempo esgotado',
            infrastructure_error: 'Erro de infraestrutura',
            unknown: 'Desconhecido',
          } as Record<string, string>
        )[status] ?? status}
      </span>
    </span>
  );
}
function useData<T>(key: unknown[], fn: () => Promise<T>, interval = false) {
  const { session } = useSession();
  return useQuery({
    queryKey: [session.key, ...key],
    queryFn: fn,
    retry: false,
    refetchInterval: interval ? 12000 : false,
    refetchIntervalInBackground: false,
    staleTime: 10000,
  });
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
function PageTitle({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <p className="eyebrow">CENTRAL DE QUALIDADE</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
function Connect({
  onConnect,
  autoConnect,
}: {
  onConnect: (s: Session) => void;
  autoConnect: boolean;
}) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(Boolean(sharedToken && autoConnect));
  const [attempt, setAttempt] = useState(autoConnect ? 1 : 0);
  useEffect(() => {
    if (!sharedToken || !attempt) return;
    let active = true;
    let accepted = false;
    let client: GitHubClient | undefined;
    async function connect() {
      try {
        client = new GitHubClient(sharedToken, dashboardOwner, dashboardRepo);
        const result = await client.connect();
        if (!active) return;
        accepted = true;
        onConnect({
          client,
          login: result.login,
          defaultBranch: result.defaultBranch,
          key: crypto.randomUUID(),
          shared: true,
        });
      } catch (e) {
        client?.clear();
        if (active)
          setError(
            e instanceof GitHubError && e.status === 401
              ? new Error(
                  'A conexão compartilhada expirou ou foi revogada. Avise o responsável pelo painel.',
                )
              : e,
          );
      } finally {
        if (active) setBusy(false);
      }
    }
    void connect();
    return () => {
      active = false;
      if (!accepted) client?.clear();
    };
  }, [attempt, onConnect]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(null);
    let client: GitHubClient | undefined;
    try {
      client = new GitHubClient(
        String(data.get('token')),
        String(data.get('owner')).trim(),
        String(data.get('repo')).trim(),
      );
      const result = await client.connect();
      (form.elements.namedItem('token') as HTMLInputElement).value = '';
      onConnect({
        client,
        login: result.login,
        defaultBranch: result.defaultBranch,
        key: crypto.randomUUID(),
        shared: false,
      });
    } catch (e) {
      client?.clear();
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="connection">
      <div className="connection-brand">
        <div className="brand-icon">
          <Activity />
        </div>
        <strong>QA Automation Center</strong>
        <span>GitHub como infraestrutura. Qualidade em um só lugar.</span>
      </div>
      <section className="connect-card">
        <div className="security-icon">
          <ShieldCheck size={28} />
        </div>
        <h1>
          {sharedToken
            ? 'Acesse o painel de testes'
            : 'Conecte seu repositório'}
        </h1>
        <p>
          {sharedToken
            ? 'Acompanhe testes, execuções e evidências sem configurar uma conta.'
            : 'Acompanhe testes, execuções e evidências com sua identidade do GitHub.'}
        </p>
        {sharedToken ? (
          <>
            <ErrorMessage error={error} />
            <button
              className="primary full"
              disabled={busy}
              onClick={() => {
                setError(null);
                setBusy(true);
                setAttempt((value) => value + 1);
              }}
            >
              {busy ? 'Conectando…' : 'Conectar ao painel'}
            </button>
          </>
        ) : (
          <>
            <form onSubmit={submit}>
              <div className="form-grid">
                <input type="hidden" name="owner" value={dashboardOwner} />
                <label>
                  Repositório
                  <input
                    name="repo"
                    defaultValue={dashboardRepo}
                    required
                    autoComplete="off"
                  />
                </label>
              </div>
              <label>
                Token pessoal do GitHub
                <input
                  name="token"
                  type="password"
                  required
                  autoComplete="off"
                  placeholder="Fine-grained personal access token"
                />
              </label>
              <p className="muted">
                Acesso ao repositório: Contents leitura e Actions leitura. Para
                executar, cancelar ou reexecutar, Actions leitura e escrita. Uma
                conexão válida não comprova permissão de escrita.
              </p>
              <ErrorMessage error={error} />
              <button className="primary full" disabled={busy}>
                {busy ? 'Verificando conexão…' : 'Testar e conectar'}
              </button>
            </form>
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              Criar token fine-grained <ExternalLink size={14} />
            </a>
            <div className="privacy">
              <ShieldCheck size={16} />
              <span>
                Seu token fica somente na memória desta aba. Fechar ou sair
                encerra a sessão local.
              </span>
            </div>
          </>
        )}
      </section>
      <p className="connect-foot">
        Sem backend próprio · Playwright + GitHub Actions
      </p>
    </main>
  );
}
function PendingBanner() {
  const { session, pending, setPending } = useSession();
  const navigate = useNavigate();
  const found = useQuery({
    queryKey: [session.key, 'correlate', pending?.uuid],
    queryFn: () => session.client.correlate(pending!.uuid),
    enabled: !!pending,
    retry: false,
    refetchInterval: 12000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    if (found.data) {
      const r = found.data;
      setPending(null);
      navigate(`/runs/${r.id}/${r.run_attempt}`);
    }
  }, [found.data, setPending, navigate]);
  if (!pending) return null;
  return (
    <div className="notice" role="status">
      <Clock3 />
      <div>
        <strong>{pending.message}</strong>
        <p>
          UUID: <code>{pending.uuid}</code>. Procurando nas execuções recentes.
        </p>
        <button
          onClick={() => {
            if (
              window.confirm(
                'Confira o UUID no GitHub antes de permitir um novo envio. Um timeout pode ter criado uma execução. Continuar?',
              )
            )
              setPending(null);
          }}
        >
          Liberar nova solicitação
        </button>
        <ErrorMessage error={found.error} />
      </div>
    </div>
  );
}
function Shell() {
  const { session, logout } = useSession();
  const cache = useQueryClient();
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span className="brand-icon">
            <Activity />
          </span>
          <div>
            QA Center<small>AUTOMATION WORKSPACE</small>
          </div>
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav>
          {[
            [LayoutDashboard, '/', 'Visão geral'],
            [FlaskConical, '/tests', 'Catálogo de testes'],
            [Activity, '/runs', 'Execuções'],
            [History, '/history', 'Histórico'],
            [CalendarClock, '/schedules', 'Agendamentos'],
            [Settings, '/settings', 'Configurações'],
          ].map(([Icon, path, label]) => {
            const I = Icon as typeof Activity;
            return (
              <NavLink key={String(path)} to={String(path)} end={path === '/'}>
                <I size={19} />
                {String(label)}
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <ShieldCheck size={20} />
          <p>
            Infraestrutura GitHub<small>Tokens individuais · dados reais</small>
          </p>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="repo-label">
            <strong>{PRODUCT}</strong>
          </span>
          <div className="actions">
            <button
              className="icon-button"
              title="Atualizar dados"
              aria-label="Atualizar dados"
              onClick={() => void cache.invalidateQueries()}
            >
              <RefreshCw size={17} />
            </button>
            <span className="user-avatar">
              {shownName(session.login)!.slice(0, 2).toUpperCase()}
            </span>
            <span className="user-name">{shownName(session.login)}</span>
            <button
              className="icon-button"
              aria-label="Sair"
              title="Sair"
              onClick={logout}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="content">
          <PendingBanner />
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/tests" element={<CatalogPage />} />
            <Route path="/runs" element={<RunsPage />} />
            <Route path="/runs/:id/:attempt" element={<RunDetails />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/schedules" element={<Schedules />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer>
          QA Automation Center{' '}
          <span>Fonte de estado: GitHub Actions · Resultados: Playwright</span>
        </footer>
      </div>
    </div>
  );
}
function RunTable({ runs }: { runs: WorkflowRun[] }) {
  return runs.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Execução</th>
            <th>Status</th>
            <th>Responsável</th>
            <th>Início</th>
            <th>Tentativa</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={`${r.id}-${r.run_attempt}`}>
              <td>
                <Link
                  className="run-link"
                  to={`/runs/${r.id}/${r.run_attempt}`}
                >
                  #{r.id}
                </Link>
                <small className="truncate">{r.display_title}</small>
              </td>
              <td>
                <Status status={nativeStatus(r.status, r.conclusion)} />
              </td>
              <td>{shownName(r.actor?.login) ?? 'N/D'}</td>
              <td>{date(r.created_at)}</td>
              <td>{r.run_attempt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>Nenhuma execução nesta página para os filtros aplicados.</Empty>
  );
}
function Overview() {
  const { session } = useSession();
  const runs = useData(['runs', 1], () => session.client.runs(), true);
  const history = useData(['history'], () => session.client.history());
  const m = metrics(
    history.data?.runs
      .map((r) => r.summary)
      .filter((r) => r.environment !== 'pipeline-fixture') ?? [],
  );
  const active =
    runs.data?.workflow_runs.filter((r) => r.status !== 'completed') ?? [];
  const days = Object.entries(
    (history.data?.runs ?? []).reduce<Record<string, number>>((a, r) => {
      const day = r.summary.startedAt.slice(0, 10);
      a[day] = (a[day] ?? 0) + 1;
      return a;
    }, {}),
  )
    .sort()
    .slice(-7);
  return (
    <>
      <PageTitle
        title="Visão geral"
        subtitle="A saúde das suas automações, com resultados rastreáveis."
      >
        <Link className="button primary" to="/tests">
          <Play size={16} />
          Executar testes
        </Link>
      </PageTitle>
      <ErrorMessage error={runs.error ?? history.error} />
      <div className="stats">
        {[
          [
            'Execuções no histórico',
            history.data ? String(m.runs) : 'N/D',
            'Últimas 100 tentativas; sem fixtures',
          ],
          [
            'Em andamento',
            runs.data ? String(active.length) : 'N/D',
            'Página atual de execuções',
          ],
          [
            'Taxa de aprovação',
            m.passRate === null ? 'N/D' : `${(m.passRate * 100).toFixed(1)}%`,
            `${m.denominator} casos conclusivos`,
          ],
          [
            'Casos instáveis',
            history.data ? String(m.flaky) : 'N/D',
            'Passaram após retry',
          ],
        ].map(([label, value, note]) => (
          <section className="stat" key={label}>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{note}</small>
          </section>
        ))}
      </div>
      <div className="overview-grid">
        <section className="panel">
          <div className="panel-heading">
            <h2>Atividade recente</h2>
            <span className="muted">Tentativas por dia · UTC</span>
          </div>
          {days.length ? (
            <div
              className="chart"
              role="img"
              aria-label={days
                .map(([d, n]) => `${d}: ${n} tentativas`)
                .join('; ')}
            >
              {days.map(([d, n]) => (
                <div key={d}>
                  <span>{n}</span>
                  <i
                    style={{
                      height: `${Math.max(8, (n / Math.max(...days.map((x) => x[1]))) * 115)}px`,
                    }}
                  />
                  <small>{d.slice(5)}</small>
                </div>
              ))}
            </div>
          ) : (
            <Empty>
              O gráfico aparecerá após a primeira execução publicada.
            </Empty>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Qualidade dos testes</h2>
            <FlaskConical size={18} />
          </div>
          <div className="quality-row">
            <span>Casos registrados</span>
            <strong>{history.data ? m.cases : 'N/D'}</strong>
          </div>
          <div className="quality-row">
            <span>Duração mediana por caso</span>
            <strong>{duration(m.medianMs)}</strong>
          </div>
          <p className="muted">
            Aprovação = (aprovados + instáveis) / casos conclusivos. Ignorados e
            interrupções ficam fora da taxa.
          </p>
          {m.failures.slice(0, 3).map(([id, n]) => (
            <div className="quality-row" key={id}>
              <span>{id}</span>
              <span>{n} falha(s)</span>
            </div>
          ))}
        </section>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>Execuções recentes</h2>
          <Link to="/runs">Ver execuções</Link>
        </div>
        {runs.isPending ? (
          <Empty>Carregando execuções…</Empty>
        ) : runs.isError ? (
          <Empty>Execuções indisponíveis. Confira a conexão.</Empty>
        ) : (
          <RunTable runs={runs.data?.workflow_runs.slice(0, 6) ?? []} />
        )}
      </section>
    </>
  );
}
type Selection = {
  projectId: string;
  type: RunRequest['selectionType'];
  value: string;
  label: string;
  environment?: string;
  browser?: string;
};
function ExecuteDialog({
  catalog,
  selection,
  close,
}: {
  catalog: Catalog;
  selection: Selection;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { session, pending, setPending } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [mode, setMode] = useState<RunRequest['evidenceMode']>('standard');
  const project = qaProject(selection.projectId)!;
  const candidates = catalog.tests.filter(
    (t) =>
      t.system === selection.projectId &&
      (selection.type === 'all' ||
        (selection.type === 'test'
          ? t.id === selection.value
          : selection.type === 'suite'
            ? t.suite === selection.value
            : t.tags.includes(selection.value))),
  );
  const availableEnvironments = project.environments
    .map((entry) => entry.id)
    // Modo local: produção da LP só com pedido explícito, fora do diálogo.
    .filter((id) => !(localMode && id === 'lp-cadastro-prd'))
    .filter((id) => candidates.some((test) => test.environments.includes(id)));
  const [environment, setEnvironment] = useState(
    selection.environment &&
      availableEnvironments.includes(selection.environment)
      ? selection.environment
      : (availableEnvironments[0] ?? 'unavailable'),
  );
  const browsers = [
    ...new Set(
      candidates
        .filter((t) => t.environments.includes(environment))
        .flatMap((t) => t.projects),
    ),
  ];
  const [browser, setBrowser] = useState(
    selection.browser ?? browsers[0] ?? 'unavailable',
  );

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const request = requestSchema.parse({
    requestId: '550e8400-e29b-41d4-a716-446655440000',
    selectionType: selection.type,
    selectionValue: selection.value,
    environment,
    browser,
    evidenceMode: mode,
    catalogSha: catalog.sourceSha,
  });
  let count = 0;
  try {
    count = selectTests(catalog, request).length;
  } catch {
    /* Seleção indisponível exibida pelo botão desativado. */
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || pending) return;
    setBusy(true);
    setError(null);
    const r = { ...request, requestId: crypto.randomUUID() };
    setPending({
      uuid: r.requestId,
      message: 'Solicitação enviada; aguardando confirmação.',
    });
    try {
      const id = await session.client.dispatch(r, session.defaultBranch);
      if (id) {
        setPending(null);
        navigate(`/runs/${id}/1`);
      }
      close();
    } catch (e) {
      if (e instanceof AmbiguousDispatch) {
        setPending({ uuid: r.requestId, message: e.message });
        close();
      } else {
        setPending(null);
        setError(e);
        setBusy(false);
      }
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else close();
      }}
    >
      <form onSubmit={submit}>
        <p className="eyebrow">NOVA EXECUÇÃO</p>
        <h2>Executar {selection.label}</h2>
        <p>
          <strong>Projeto:</strong> {project.name}
        </p>
        <p>
          {count} teste(s) serão executados neste projeto, no ambiente
          escolhido.
        </p>
        <label>
          Ambiente
          <select
            value={environment}
            onChange={(e) => {
              const value = e.target.value;
              setEnvironment(value);
              setBrowser(
                candidates.find((t) => t.environments.includes(value))
                  ?.projects[0] ?? 'unavailable',
              );
            }}
          >
            {availableEnvironments.map((value) => (
              <option key={value} value={value}>
                {environmentLabel(value, false)}
              </option>
            ))}
          </select>
        </label>
        {qaEnvironment(environment) && (
          <p className="execution-target">
            <strong>URL do ambiente</strong>
            <a
              href={qaEnvironment(environment)!.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {qaEnvironment(environment)!.url}
            </a>
          </p>
        )}
        <label>
          Navegador
          <select value={browser} onChange={(e) => setBrowser(e.target.value)}>
            {browsers.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Captura de evidências
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
          >
            <option value="economic">Econômico — JSON e logs</option>
            <option value="standard">Padrão — mídias em falhas</option>
            <option value="complete">Completo — mídias e relatório HTML</option>
            <option value="debug">Debug — completo e steps</option>
          </select>
        </label>
        <p className="muted">
          Uma execução consome recursos de Actions e storage de artifacts. Os
          exemplos públicos usam um worker, sem retries e sem operações de
          compra.
        </p>
        <ErrorMessage error={error} />
        <div className="dialog-actions">
          <button type="button" onClick={close} disabled={busy}>
            Voltar
          </button>
          <button className="primary" disabled={!count || busy || !!pending}>
            {busy ? 'Enviando…' : `Confirmar ${count} teste(s)`}
          </button>
        </div>
      </form>
    </dialog>
  );
}
function CatalogPage() {
  const { session, pending } = useSession();
  const query = useData(['catalog'], () => session.client.catalog());
  const [projectFilter, setProjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [suiteFilter, setSuiteFilter] = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState('');
  const [browserFilter, setBrowserFilter] = useState('');
  const [selection, setSelection] = useState<Selection | null>(null);
  const catalog = query.data;
  const scopedTests =
    catalog?.tests.filter(
      (test) => !projectFilter || test.system === projectFilter,
    ) ?? [];
  function selectProject(id: string, environment = '') {
    setProjectFilter(id);
    setEnvironmentFilter(environment);
    setSearch('');
    setTag('');
    setSuiteFilter('');
    setBrowserFilter('');
  }
  const choose = (value: Selection | null) =>
    setSelection(
      value
        ? {
            ...value,
            environment:
              qaEnvironment(environmentFilter)?.projectId === value.projectId
                ? environmentFilter
                : undefined,
            browser: browserFilter || undefined,
          }
        : null,
    );
  const tests = scopedTests.filter(
    (test) =>
      `${test.title} ${test.id} ${test.description}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!tag || test.tags.includes(tag)) &&
      (!suiteFilter || test.suite === suiteFilter) &&
      (!environmentFilter || test.environments.includes(environmentFilter)) &&
      (!browserFilter || test.projects.includes(browserFilter)),
  );
  const groups = qaProjects
    .filter((project) => !projectFilter || project.id === projectFilter)
    .map((project) => ({
      project,
      tests: tests.filter((test) => test.system === project.id),
    }))
    .filter((group) => group.tests.length > 0);
  const availableEnvironments = qaProjects
    .filter((project) => !projectFilter || project.id === projectFilter)
    .flatMap((project) => project.environments)
    .filter((environment) =>
      scopedTests.some((test) => test.environments.includes(environment.id)),
    );
  return (
    <>
      <PageTitle
        title="Catálogo de testes"
        subtitle="Automações organizadas por projeto e ambiente."
      >
        <button onClick={() => void query.refetch()}>
          <RefreshCw size={16} />
          Atualizar
        </button>
      </PageTitle>
      <ErrorMessage error={query.error} />
      <div className="filterbar catalog-filters">
        <label>
          Projeto
          <select
            value={projectFilter}
            onChange={(event) => selectProject(event.target.value)}
          >
            <option value="">Todos os projetos</option>
            {qaProjects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Pesquisar testes"
            placeholder="Pesquisar por nome ou ID…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label>
          Tag
          <select value={tag} onChange={(event) => setTag(event.target.value)}>
            <option value="">Todas</option>
            {[...new Set(scopedTests.flatMap((test) => test.tags))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Suite
          <select
            value={suiteFilter}
            onChange={(event) => setSuiteFilter(event.target.value)}
          >
            <option value="">Todas</option>
            {[...new Set(scopedTests.map((test) => test.suite))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Ambiente
          <select
            value={environmentFilter}
            onChange={(event) => setEnvironmentFilter(event.target.value)}
          >
            <option value="">Todos</option>
            {availableEnvironments.map((environment) => (
              <option key={environment.id} value={environment.id}>
                {environmentLabel(environment.id, !projectFilter)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Navegador
          <select
            value={browserFilter}
            onChange={(event) => setBrowserFilter(event.target.value)}
          >
            <option value="">Todos</option>
            {[...new Set(scopedTests.flatMap((test) => test.projects))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <span className="muted">
          {catalog
            ? `${tests.length} teste(s) · ${groups.length} projeto(s)`
            : 'Catálogo indisponível'}
        </span>
      </div>
      {query.isPending ? (
        <Empty>Descobrindo o catálogo…</Empty>
      ) : query.isError ? (
        <Empty>Catálogo indisponível. Confira o erro de conexão acima.</Empty>
      ) : !groups.length ? (
        <Empty>
          Sem testes correspondentes. Ajuste os filtros ou atualize o catálogo
          no GitHub.
        </Empty>
      ) : (
        <div className="catalog-projects">
          {groups.map(({ project, tests: projectTests }) => (
            <section
              className="panel catalog-project"
              key={project.id}
              aria-label={project.name}
            >
              <div className="panel-heading">
                <div>
                  <h2>{project.name}</h2>
                  <p className="muted">
                    {project.description} · {projectTests.length} teste(s)
                  </p>
                </div>
                <div className="actions">
                  {tag && (
                    <button
                      disabled={!!pending}
                      onClick={() =>
                        choose({
                          projectId: project.id,
                          type: 'tag',
                          value: tag,
                          label: `tag ${tag} de ${project.name}`,
                        })
                      }
                    >
                      Executar tag
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={!!pending}
                    onClick={() =>
                      choose({
                        projectId: project.id,
                        type: 'all',
                        value: '',
                        label: `projeto ${project.name}`,
                      })
                    }
                  >
                    <Play size={16} />
                    Executar projeto
                  </button>
                </div>
              </div>
              <div
                className="project-environments"
                aria-label={`Ambientes de ${project.name}`}
              >
                {project.environments.map((environment) => (
                  <div className="project-environment" key={environment.id}>
                    <button
                      aria-label={`${project.name}: ${environment.name}`}
                      aria-pressed={environmentFilter === environment.id}
                      onClick={() => selectProject(project.id, environment.id)}
                    >
                      {environment.name}
                    </button>
                    <a
                      href={environment.url}
                      title={environment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {new URL(environment.url).hostname}
                      <ExternalLink size={12} />
                    </a>
                  </div>
                ))}
              </div>
              {[...new Set(projectTests.map((test) => test.suite))].map(
                (suite) => (
                  <div className="catalog-suite" key={suite}>
                    <div className="catalog-suite-heading">
                      <strong>Suite {suite}</strong>
                      <button
                        disabled={!!pending}
                        onClick={() =>
                          choose({
                            projectId: project.id,
                            type: 'suite',
                            value: suite,
                            label: `suite ${suite} de ${project.name}`,
                          })
                        }
                      >
                        Executar suite
                      </button>
                    </div>
                    <div className="test-list">
                      {projectTests
                        .filter((test) => test.suite === suite)
                        .map((test) => (
                          <article className="test-row" key={test.id}>
                            <span className="test-icon">
                              <FlaskConical size={20} />
                            </span>
                            <div className="test-info">
                              <h3>{test.title}</h3>
                              <p>{test.description}</p>
                              <div className="tags">
                                <code>{test.id}</code>
                                {test.tags.map((value) => (
                                  <span key={value}>{value}</span>
                                ))}
                              </div>
                              <small>{test.file}</small>
                            </div>
                            <button
                              disabled={!!pending}
                              onClick={() =>
                                choose({
                                  projectId: project.id,
                                  type: 'test',
                                  value: test.id,
                                  label: test.title,
                                })
                              }
                            >
                              <Play size={15} />
                              Executar
                            </button>
                          </article>
                        ))}
                    </div>
                  </div>
                ),
              )}
            </section>
          ))}
        </div>
      )}
      {catalog && (
        <p className="muted source">
          Catálogo gerado em {date(catalog.generatedAt)} · commit{' '}
          <code>{catalog.sourceSha.slice(0, 12)}</code>
        </p>
      )}
      {selection && catalog && (
        <ExecuteDialog
          catalog={catalog}
          selection={selection}
          close={() => choose(null)}
        />
      )}
    </>
  );
}

function RunsPage() {
  const { session } = useSession();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [environment, setEnvironment] = useState('');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const history = useData(['history'], () => session.client.history());
  const environmentFor = (r: WorkflowRun) =>
    history.data?.runs.find(
      (e) => e.summary.runId === r.id && e.summary.runAttempt === r.run_attempt,
    )?.summary.environment ?? 'unknown';

  const query = useData(['runs', page], () => session.client.runs(page), true);
  return (
    <>
      <PageTitle
        title="Execuções"
        subtitle="Fila e progresso nativos do GitHub Actions, atualizados a cada 12 segundos."
      >
        <button
          onClick={() => {
            void query.refetch();
            void history.refetch();
          }}
        >
          <RefreshCw size={16} />
          Atualizar
        </button>
      </PageTitle>
      <div className="filterbar">
        <label>
          Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Todos</option>
            <option value="queued">Na fila</option>
            <option value="in_progress">Em execução</option>
            <option value="completed">Concluídas</option>
          </select>
        </label>
        <label>
          Ambiente
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="unknown">Sem resumo</option>
            {[
              ...new Set(
                history.data?.runs.flatMap((e) =>
                  e.summary.environment ? [e.summary.environment] : [],
                ),
              ),
            ].map((e) => (
              <option key={e} value={e}>
                {environmentLabel(e)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Desde (UTC)
          <input
            type="date"
            value={since}
            onChange={(e) => setSince(e.target.value)}
          />
        </label>
        <label>
          Até (UTC)
          <input
            type="date"
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        </label>
        <span className="muted">
          Última leitura:{' '}
          {query.dataUpdatedAt
            ? new Date(query.dataUpdatedAt).toLocaleTimeString('pt-BR')
            : 'aguardando'}
        </span>
      </div>
      <p className="muted">
        Filtros aplicados à página atual; ambiente vem dos resumos recentes.
        Execuções sem resumo permanecem identificadas como desconhecidas.
      </p>
      <ErrorMessage error={query.error ?? history.error} />
      <section className="panel">
        {query.isError ? (
          <Empty>Execuções indisponíveis. Confira o erro acima.</Empty>
        ) : (
          <RunTable
            runs={
              query.data?.workflow_runs.filter(
                (r) =>
                  (!filter || r.status === filter) &&
                  (!environment || environmentFor(r) === environment) &&
                  (!since || r.created_at.slice(0, 10) >= since) &&
                  (!until || r.created_at.slice(0, 10) <= until),
              ) ?? []
            }
          />
        )}
      </section>
      <div className="pagination">
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          Anterior
        </button>
        <span>Página {page}</span>
        <button
          disabled={!query.data || page * 25 >= query.data.total_count}
          onClick={() => setPage((p) => p + 1)}
        >
          Próxima
        </button>
      </div>
    </>
  );
}
function BlobPreview({
  blob,
  kind,
  name,
}: {
  blob: Blob;
  kind: string;
  name: string;
}) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [codecError, setCodecError] = useState(false);
  useEffect(() => {
    if (kind === 'log') void blob.text().then(setText);
    return () => URL.revokeObjectURL(url);
  }, [blob, kind, url]);
  return (
    <article className="evidence-preview">
      <h3>{name}</h3>
      {kind === 'screenshot' ? (
        <a href={url} target="_blank" rel="noopener noreferrer">
          <img src={url} alt={`Screenshot ${name}`} />
        </a>
      ) : kind === 'video' ? (
        <>
          <video
            controls
            preload="metadata"
            src={url}
            onError={() => setCodecError(true)}
          />
          {codecError && (
            <p role="alert">
              Codec não suportado neste navegador. Baixe e abra localmente.
            </p>
          )}
        </>
      ) : kind === 'log' ? (
        <>
          <input
            aria-label="Pesquisar logs"
            placeholder="Filtrar linhas de log"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <pre>
            {text
              .split('\n')
              .filter((l) => l.toLowerCase().includes(query.toLowerCase()))
              .join('\n')}
          </pre>
        </>
      ) : (
        <p>Baixe o arquivo para abrir localmente.</p>
      )}
      <a className="button" href={url} download={name}>
        <Download size={16} />
        Baixar arquivo
      </a>
      {kind === 'trace' && (
        <p className="muted">
          Abra com <code>pnpm exec playwright show-trace arquivo.zip</code>.
          Nenhum envio automático a serviços externos.
        </p>
      )}
    </article>
  );
}
function RunDetails() {
  const { id, attempt } = useParams();
  return <RunDetailsContent key={`${id}-${attempt}`} />;
}
function RunDetailsContent() {
  const { id = '', attempt: attemptValue = '1' } = useParams();
  const attempt = Number(attemptValue);
  const [parameters] = useSearchParams();
  const dateHint = parameters.get('date');
  const { session } = useSession();
  const cache = useQueryClient();
  const [tab, setTab] = useState('Resumo');
  const [action, setAction] = useState('');
  const [error, setError] = useState<unknown>();
  const [loadedEvidence, setLoadedEvidence] = useState<LoadedEvidence | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const run = useData(
    ['run', id, attempt],
    () => session.client.run(id, attempt),
    true,
  );
  const jobs = useData(
    ['jobs', id, attempt],
    () => session.client.jobs(id, attempt),
    true,
  );
  const artifacts = useData(
    ['artifacts', id, attempt],
    () => session.client.artifacts(id, attempt),
    true,
  );
  const summaryDate =
    dateHint ??
    (run.data?.run_started_at ?? run.data?.created_at)?.slice(0, 10);
  const summary = useQuery({
    queryKey: [session.key, 'summary', id, attempt, summaryDate],
    queryFn: () =>
      session.client.summary(id, attempt, summaryDate!.replaceAll('-', '/')),
    enabled: !!summaryDate,
    retry: false,
    refetchInterval: run.data?.status === 'completed' ? 15000 : false,
    refetchIntervalInBackground: false,
  });
  const actionMessage =
    action.startsWith('Cancelamento') && run.data?.status === 'completed'
      ? run.data.conclusion === 'cancelled'
        ? 'Cancelamento confirmado pelo GitHub.'
        : 'Execução finalizada; confira o estado retornado pelo GitHub.'
      : action;
  function appendEvidence(next: LoadedEvidence) {
    setLoadedEvidence((current) => {
      if (!current) return next;
      const files = new Map(
        current.manifest.files.map((file) => [file.id, file]),
      );
      for (const file of next.manifest.files) files.set(file.id, file);
      return {
        manifest: {
          ...next.manifest,
          files: [...files.values()],
          omitted: [
            ...new Set([...current.manifest.omitted, ...next.manifest.omitted]),
          ],
        },
        files: new Map([...current.files, ...next.files]),
      };
    });
  }
  function downloadError(cause: unknown) {
    return cause instanceof GitHubError && cause.status === 0
      ? new Error(
          'O navegador não conseguiu baixar as evidências. Tente abrir a aba novamente ou use “Abrir no GitHub” para acessar os arquivos.',
        )
      : cause;
  }
  async function perform(kind: 'cancel' | 'rerun' | 'rerun-failed-jobs') {
    if (
      !window.confirm(
        kind === 'cancel'
          ? 'Solicitar cancelamento desta execução?'
          : 'Reexecutar no GitHub? Uma nova tentativa será criada.',
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await session.client.action(id, kind);
      setAction(
        kind === 'cancel'
          ? 'Cancelamento solicitado; aguardando confirmação do GitHub.'
          : 'Nova tentativa solicitada. Consulte a lista de execuções.',
      );
      await cache.invalidateQueries({ queryKey: [session.key] });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function download(artifactId: string, report = false) {
    setBusy(true);
    setError(null);
    abort.current?.abort();
    abort.current = new AbortController();
    try {
      const blob = await session.client.downloadArtifact(
        artifactId,
        abort.current.signal,
      );
      if (report) {
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u;
        a.download = 'playwright-report.zip';
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
      } else
        appendEvidence(
          await readEvidenceArchive(blob, id, attempt, abort.current.signal),
        );
    } catch (e) {
      setError(downloadError(e));
    } finally {
      setBusy(false);
    }
  }
  const result = summary.data;
  const kind = (
    {
      Logs: 'log',
      Screenshots: 'screenshot',
      Vídeos: 'video',
      Trace: 'trace',
    } as Record<string, string>
  )[tab];
  const reportCatalog = useData(['catalog'], () => session.client.catalog());
  async function openTab(nextTab: string) {
    setTab(nextTab);
    const nextKind = (
      {
        Logs: 'log',
        Screenshots: 'screenshot',
        Vídeos: 'video',
        Trace: 'trace',
        Relatório: 'screenshot',
      } as Record<string, string>
    )[nextTab];
    if (!nextKind) return;
    setBusy(true);
    setError(null);
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    try {
      const available = artifacts.data ?? (await artifacts.refetch()).data;
      const roles = new Set<string>(
        result?.tests
          .flatMap((test) => test.evidence ?? [])
          .filter((file) => file.kind === nextKind)
          .map((file) => file.artifactRole),
      );
      const loadedRoles = new Set<string>(
        loadedEvidence?.manifest.files.map((file) => file.artifactRole),
      );
      for (const artifact of available ?? []) {
        const role = artifact.name.match(
          /^qa-(result|failures|success)-a/,
        )?.[1];
        if (!role || artifact.expired || loadedRoles.has(role)) continue;
        if (result && !result.partial && !roles.has(role)) continue;
        if (nextKind !== 'log' && role === 'result') continue;
        const blob = await session.client.downloadArtifact(
          artifact.id,
          controller.signal,
        );
        const evidence = await readEvidenceArchive(
          blob,
          id,
          attempt,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        appendEvidence(evidence);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(downloadError(e));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const visibleFiles =
    loadedEvidence?.manifest.files.filter((file) => file.kind === kind) ?? [];
  return (
    <>
      <PageTitle
        title={`Execução #${id}`}
        subtitle={`Tentativa ${attempt} · ${run.data ? date(run.data.created_at) : 'Carregando…'}`}
      >
        <Link className="button" to="/runs">
          Todas as execuções
        </Link>
        {run.data && (
          <External href={run.data.html_url}>Abrir no GitHub</External>
        )}
      </PageTitle>
      <ErrorMessage
        error={
          run.error ?? jobs.error ?? summary.error ?? artifacts.error ?? error
        }
      />
      {run.data && (
        <div className="run-toolbar">
          <Status status={nativeStatus(run.data.status, run.data.conclusion)} />
          <span>{shownName(run.data.actor?.login) ?? 'N/D'}</span>
          {run.data.status !== 'completed' ? (
            <button
              disabled={busy || action.startsWith('Cancelamento')}
              onClick={() => void perform('cancel')}
            >
              Cancelar execução
            </button>
          ) : (
            <>
              <button disabled={busy} onClick={() => void perform('rerun')}>
                Reexecutar tudo
              </button>
              <button
                disabled={busy}
                onClick={() => void perform('rerun-failed-jobs')}
              >
                Reexecutar jobs falhos
              </button>
            </>
          )}
        </div>
      )}
      {action && (
        <p className="notice" role="status">
          {actionMessage}
        </p>
      )}
      <div className="tabs" role="tablist" aria-label="Detalhes da execução">
        {[
          'Resumo',
          'Steps',
          'Relatório',
          'Logs',
          'Screenshots',
          'Vídeos',
          'Trace',
        ].map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            disabled={busy}
            onClick={() => void openTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Resumo' && (
        <>
          <section className="panel">
            <div className="panel-heading">
              <h2>Resultado por teste</h2>
              {result && <Status status={result.outcome} />}
            </div>
            {result ? (
              <>
                <p className="panel-description">
                  {result.environment
                    ? environmentLabel(result.environment)
                    : 'Ambiente desconhecido'}{' '}
                  · {result.browser ?? 'Browser desconhecido'} ·{' '}
                  {result.evidenceMode ?? 'Captura desconhecida'} ·{' '}
                  {duration(result.durationMs)}
                  {result.partial
                    ? ' · Resumo parcial; contagens desconhecidas'
                    : ''}
                </p>
                {result.diagnostic && (
                  <p className="notice">{result.diagnostic}</p>
                )}
                {result.tests.map((t) => (
                  <details
                    className="case-result"
                    key={`${t.testId}-${t.project}`}
                  >
                    <summary>
                      <Status status={t.status} />
                      {isKnownFailure(t) && (
                        <span className="known-failure">Falha conhecida</span>
                      )}
                      <strong>{t.title}</strong>
                      <span>{duration(t.durationMs)}</span>
                    </summary>
                    <p>
                      {t.testId} · {t.project}
                    </p>
                    {t.attempts.map((a) => (
                      <div key={a.retry}>
                        <h3>
                          Retry {a.retry} · {a.status} · esperado{' '}
                          {a.expectedStatus}
                        </h3>
                        {a.error && <pre>{a.error}</pre>}
                        {a.steps.map((s, i) => (
                          <p key={i}>
                            {s.title} · {duration(s.durationMs)}
                            {s.error && ` · ${s.error}`}
                          </p>
                        ))}
                      </div>
                    ))}
                  </details>
                ))}
              </>
            ) : (
              <Empty>
                {run.data?.status === 'completed'
                  ? run.dataUpdatedAt -
                      new Date(run.data.updated_at).getTime() <
                    120000
                    ? 'Finalizado; aguardando publicação do resultado.'
                    : 'Resumo indisponível. Execute Reconcile history ou consulte os logs nativos.'
                  : 'A execução ainda não publicou resultados individuais.'}
              </Empty>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Progresso do Actions</h2>
            </div>
            <p className="panel-description">
              Status nativo dos jobs. Não há percentual por teste disponível
              nesta execução.
            </p>
            {jobs.data?.jobs.map((j) => (
              <div className="job" key={j.id}>
                <strong>{j.name}</strong>
                <Status status={nativeStatus(j.status, j.conclusion)} />
                <ul>
                  {j.steps.map((s) => (
                    <li key={s.number}>
                      <span>{s.name}</span>
                      <Status status={nativeStatus(s.status, s.conclusion)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
      {tab === 'Relatório' && (
        <section className="panel report-panel">
          <div className="panel-heading no-print">
            <div>
              <h2>Relatório da execução</h2>
              <p className="muted">
                Apresentação do resultado, Gherkin, passo a passo e evidências.
                Para gerar o PDF, use Exportar PDF e escolha “Salvar como PDF”.
              </p>
            </div>
            <button disabled={!result} onClick={() => window.print()}>
              <Download size={15} />
              Exportar PDF
            </button>
          </div>
          {busy && (
            <p className="notice no-print" role="status">
              Carregando evidências…
            </p>
          )}
          {result ? (
            <ExecutionReport
              runId={id}
              attempt={attempt}
              actor={shownName(run.data?.actor?.login ?? result.actor)}
              link={run.data?.html_url}
              result={result}
              catalog={reportCatalog.data}
              evidence={loadedEvidence}
            />
          ) : (
            <Empty>
              Aguardando o resumo do reporter para montar o relatório.
            </Empty>
          )}
        </section>
      )}
      {tab === 'Steps' && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Steps e tentativas</h2>
          </div>
          {result?.tests.map((t) => (
            <div className="job" key={t.testId}>
              <h3>{t.title}</h3>
              {t.attempts.map((a) => (
                <div key={a.retry}>
                  <strong>Retry {a.retry}</strong>
                  {a.steps.map((s, i) => (
                    <p key={i}>
                      {s.title} · {duration(s.durationMs)}
                      {s.error && <code>{s.error}</code>}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )) ?? <Empty>Aguardando resumo do reporter.</Empty>}
        </section>
      )}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              {kind ? tab : 'Evidências'} da tentativa {attempt}
            </h2>
            <p className="muted">
              {kind
                ? 'Os arquivos desta aba são carregados automaticamente ao abri-la.'
                : 'Abra Screenshots, Vídeos ou Trace para carregar as evidências.'}
            </p>
          </div>
        </div>
        <div className="artifact-list">
          {artifacts.data?.length ? (
            artifacts.data.map((a) => (
              <div className="artifact" key={a.id}>
                <div>
                  <strong>
                    {a.name.startsWith('qa-success-')
                      ? 'Evidências dos testes aprovados'
                      : a.name.startsWith('qa-failures-')
                        ? 'Evidências dos testes com falha'
                        : a.name.startsWith('qa-report-')
                          ? 'Relatório HTML do Playwright'
                          : 'Resumo da execução'}
                  </strong>
                  <small>
                    {a.name} · {(a.size_in_bytes / 1024).toFixed(1)} KiB ·
                    expira {date(a.expires_at)}
                  </small>
                </div>
                {a.expired ? (
                  <Status status="Evidência expirada" />
                ) : (
                  <button
                    disabled={busy}
                    onClick={() =>
                      void download(a.id, a.name.startsWith('qa-report-'))
                    }
                  >
                    <Download size={15} />
                    {a.name.startsWith('qa-report-')
                      ? 'Baixar relatório'
                      : 'Carregar evidências'}
                  </button>
                )}
              </div>
            ))
          ) : (
            <Empty>
              {artifacts.isPending
                ? 'Carregando artifacts…'
                : 'Nenhum artifact disponível. Pode não ter sido gerado ou já ter sido removido; ausência não comprova expiração.'}
            </Empty>
          )}
        </div>
        <p className="panel-description muted">
          Relatório HTML: descompacte e abra com{' '}
          <code>pnpm exec playwright show-report pasta</code>.
        </p>
        {busy && (
          <p className="notice" role="status">
            Processando evidência…
          </p>
        )}
        {loadedEvidence && (
          <p className="panel-description">
            Evidências carregadas: execução {loadedEvidence.manifest.runId},
            tentativa {loadedEvidence.manifest.runAttempt}.{' '}
            {loadedEvidence.manifest.omitted.length > 0
              ? `${loadedEvidence.manifest.omitted.length} arquivo(s) omitidos pelo orçamento.`
              : ''}
          </p>
        )}
        {visibleFiles.map((f) => {
          const blob = loadedEvidence?.files.get(f.id);
          return blob ? (
            <BlobPreview
              key={f.id}
              blob={blob}
              kind={f.kind}
              name={f.relativePath}
            />
          ) : null;
        })}
        {kind && !busy && !visibleFiles.length && (
          <Empty>
            {error
              ? 'As evidências ainda não puderam ser carregadas. Tente abrir a aba novamente ou acesse os arquivos pelo GitHub.'
              : result?.evidenceMode === 'economic' && kind !== 'log'
                ? 'Esta execução usou o modo econômico, sem screenshot, vídeo ou trace.'
                : loadedEvidence
                  ? `Os pacotes carregados não contêm ${tab.toLowerCase()}. Confira as evidências de aprovação e de falha.`
                  : run.data?.status !== 'completed'
                    ? 'Aguardando a execução publicar as evidências.'
                    : `Nenhum arquivo de ${tab.toLowerCase()} disponível nesta tentativa. Confira o modo de captura e a lista de pacotes.`}
          </Empty>
        )}
      </section>
    </>
  );
}
function HistoryPage() {
  const { session } = useSession();
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);
  const monthIndex = useData(['history', month, 1], () =>
    session.client.history(month || undefined),
  );
  const latest = useData(['history'], () => session.client.history());
  const selected = useData(['history', month, page], () =>
    session.client.history(month || undefined, page),
  );
  const [filter, setFilter] = useState('');
  const [environment, setEnvironment] = useState('');
  const rows =
    selected.data?.runs.filter(
      (r) =>
        (!filter || r.summary.outcome === filter) &&
        (!environment || (r.summary.environment ?? 'unknown') === environment),
    ) ?? [];
  const m = metrics(rows.map((r) => r.summary));
  function exportJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          rows.map((r) => r.summary),
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'qa-history.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <PageTitle
        title="Histórico de qualidade"
        subtitle="Resumos persistentes, independentes da retenção das evidências."
      >
        <button onClick={exportJson} disabled={!rows.length}>
          <Download size={16} />
          Exportar resumo
        </button>
      </PageTitle>
      <ErrorMessage error={latest.error ?? selected.error} />
      <div className="filterbar">
        <label>
          Período
          <select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Últimas 100 tentativas</option>
            {latest.data?.months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label>
          Resultado
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Todos</option>
            {[
              'passed',
              'failed',
              'flaky',
              'cancelled',
              'timed_out',
              'infrastructure_error',
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Ambiente
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="unknown">Desconhecido</option>
            {[
              ...new Set(
                selected.data?.runs.flatMap((e) =>
                  e.summary.environment ? [e.summary.environment] : [],
                ),
              ),
            ].map((e) => (
              <option key={e} value={e}>
                {environmentLabel(e)}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">
          {selected.data ? m.runs : 'N/D'} tentativas ·{' '}
          {selected.data ? m.cases : 'N/D'} casos · aprovação{' '}
          {m.passRate === null ? 'N/D' : `${(m.passRate * 100).toFixed(1)}%`} /{' '}
          {m.denominator} conclusivos nesta página
        </span>
      </div>
      <section className="panel">
        {selected.isError ? (
          <Empty>Histórico indisponível. Confira a conexão.</Empty>
        ) : rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Execução</th>
                  <th>Resultado</th>
                  <th>Ambiente</th>
                  <th>Início</th>
                  <th>Duração</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ summary: s }) => (
                  <tr key={`${s.runId}-${s.runAttempt}`}>
                    <td>
                      <Link
                        to={`/runs/${s.runId}/${s.runAttempt}?date=${s.startedAt.slice(0, 10)}`}
                      >
                        #{s.runId} · tentativa {s.runAttempt}
                      </Link>
                    </td>
                    <td>
                      <Status status={s.outcome} />
                    </td>
                    <td>
                      {s.environment
                        ? environmentLabel(s.environment)
                        : 'Ambiente desconhecido'}
                    </td>
                    <td>{date(s.startedAt)}</td>
                    <td>{duration(s.durationMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Nenhum resumo no período selecionado.</Empty>
        )}
      </section>
      {month && (
        <div className="pagination">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </button>
          <span>
            Página {page} de {(monthIndex.data?.pages?.length ?? 0) + 1}
          </span>
          <button
            disabled={page >= (monthIndex.data?.pages?.length ?? 0) + 1}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </>
  );
}
function Schedules() {
  const { session } = useSession();
  return (
    <>
      <PageTitle
        title="Agendamentos"
        subtitle="Configuração declarativa, versionada e auditável."
      />
      <section className="panel prose">
        <CalendarClock size={30} />
        <h2>Nenhuma execução automática da Natura</h2>
        <p>
          Os testes públicos são acionados manualmente para controlar acessos e
          consumo. A reconciliação também começa manual e pode ser agendada após
          revisão de custos.
        </p>
        <p>
          Para configurar um cron, faça uma alteração revisada no workflow. O
          GitHub pode atrasar execuções agendadas.
        </p>
        <External
          href={`https://github.com/${session.client.owner}/${session.client.repo}/tree/${session.defaultBranch}/.github/workflows`}
        >
          Ver workflows versionados
        </External>
      </section>
    </>
  );
}
function SettingsPage() {
  const { session, logout } = useSession();
  return (
    <>
      <PageTitle
        title="Configurações"
        subtitle="Conexão, captura e operação da plataforma."
      />
      <section className="panel prose">
        <h2>Sua conexão</h2>
        <p>{shownName(session.login)}</p>
        <p>
          {session.shared
            ? 'Conexão compartilhada desta instalação. Sair encerra a sessão nesta aba; recarregar o painel conecta novamente.'
            : 'Token em memória; sem persistência local. Sair limpa o estado do painel, mas não revoga o PAT no GitHub.'}
        </p>
        <button onClick={logout}>
          <LogOut size={16} />
          Sair e limpar sessão
        </button>
        <h2>Política atual</h2>
        <p>
          Polling ativo: 12 segundos, pausado em segundo plano e offline pelo
          cliente de consultas. Evidência padrão: vídeos, screenshots e traces
          preservados em falhas.
        </p>
        <p>
          Retenção proposta: resultado 90 dias; falhas e relatório 15; sucesso
          3. Os workflows aplicam o limite permitido e a API informa a data
          efetiva de expiração.
        </p>
        <p>
          Actions write permite executar, cancelar e gerenciar Actions segundo
          suas permissões. A interface não substitui a autorização do GitHub.
        </p>
        <External
          href={`https://github.com/${session.client.owner}/${session.client.repo}/blob/${session.defaultBranch}/docs/operations.md`}
        >
          Abrir manual de operação
        </External>
      </section>
    </>
  );
}
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
export default function App() {
  const [session, setSession] = useState<Session | null>(() =>
    localMode ? localSession() : null,
  );
  const [pending, setPending] = useState<Pending | null>(null);
  const [autoConnect, setAutoConnect] = useState(true);
  const onConnect = useCallback((s: Session) => {
    queryClient.clear();
    setSession(s);
    if (!window.location.hash || window.location.hash === '#/connect')
      window.location.hash = '/';
  }, []);
  function logout() {
    if (localMode) return queryClient.clear();
    session?.client.clear();
    queryClient.clear();
    setPending(null);
    setAutoConnect(false);
    sessionStorage.removeItem('qa-session');
    setSession(null);
  }
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        {session ? (
          <Context.Provider value={{ session, logout, pending, setPending }}>
            <Shell />
          </Context.Provider>
        ) : (
          <Routes>
            <Route
              path="*"
              element={
                <Connect onConnect={onConnect} autoConnect={autoConnect} />
              }
            />
          </Routes>
        )}
      </HashRouter>
    </QueryClientProvider>
  );
}
