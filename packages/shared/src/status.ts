import type { RunSummary } from './contracts';
export function finalCaseStatus(
  results: { status: string; expectedStatus: string }[],
) {
  const last = results.at(-1);
  if (!last) return 'unknown' as const;
  if (last.status === 'skipped') return 'skipped' as const;
  if (last.status === 'interrupted') return 'interrupted' as const;
  if (last.status === last.expectedStatus)
    return results
      .slice(0, -1)
      .some((r) => r.status !== r.expectedStatus && r.status !== 'skipped')
      ? ('flaky' as const)
      : ('passed' as const);
  return last.status === 'timedOut'
    ? ('timedOut' as const)
    : ('failed' as const);
}
export function metrics(runs: RunSummary[]) {
  const tests = runs.flatMap((r) => r.tests);
  const passed = tests.filter(
    (t) => t.status === 'passed' || t.status === 'flaky',
  ).length;
  const failed = tests.filter(
    (t) => t.status === 'failed' || t.status === 'timedOut',
  ).length;
  const durations = tests.map((t) => t.durationMs).sort((a, b) => a - b);
  const n = durations.length;
  return {
    runs: runs.length,
    cases: tests.length,
    denominator: passed + failed,
    passRate: passed + failed ? passed / (passed + failed) : null,
    flaky: tests.filter((t) => t.status === 'flaky').length,
    medianMs: n
      ? n % 2
        ? durations[(n - 1) / 2]!
        : (durations[n / 2 - 1]! + durations[n / 2]!) / 2
      : null,
    failures: Object.entries(
      tests
        .filter((t) => ['failed', 'timedOut'].includes(t.status))
        .reduce<Record<string, number>>((a, t) => {
          a[t.testId] = (a[t.testId] ?? 0) + 1;
          return a;
        }, {}),
    ).sort((a, b) => b[1] - a[1]),
  };
}
export function nativeStatus(status: string, conclusion: string | null) {
  if (status === 'completed')
    return (
      (
        {
          success: 'Concluída',
          failure: 'Falhou',
          cancelled: 'Cancelada',
          timed_out: 'Tempo esgotado',
          skipped: 'Ignorada',
          neutral: 'Neutra',
          action_required: 'Requer ação',
        } as Record<string, string>
      )[conclusion ?? ''] ??
      `Conclusão desconhecida (${conclusion ?? 'ausente'})`
    );
  return (
    (
      {
        queued: 'Na fila',
        requested: 'Solicitada',
        waiting: 'Aguardando',
        pending: 'Pendente',
        in_progress: 'Em execução',
      } as Record<string, string>
    )[status] ?? `Estado desconhecido (${status})`
  );
}
