# Estado da implementação

Atualizado em 02/12/2026. Pasta isolada: /home/dallmann/Estudando/qa-automation-center.

| Fase | Estado      | Evidência / próxima ação                                                                                                              |
| ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 00   | done        | gh autenticado como eduardodallmann; repo criado privado, depois tornado público com autorização explícita; Pages configurado via API |
| 01   | done        | Node 24.22.3, pnpm 12.25.1; install frozen, lint, typecheck, testes e build executados                                                |
| 02   | done        | catálogo exatamente 3 IDs Natura; fixture success passou e failure gerou PNG/WebM/trace com exit 1                                    |
| 03   | in_progress | home e detalhe passaram localmente; busca em validação após inspeção de hidratação                                                    |
| 04   | in_progress | run-tests, artifacts, bootstrap orphan e publicação CAS implementados; falta prova remota                                             |
| 05   | in_progress | Pages habilitado; parser ZIP validado em unitários; prova browser em andamento                                                        |
| 06   | in_progress | SPA e cliente REST implementados; conexão/catálogo E2E passaram; leitura real via PAT do usuário não validada                         |
| 07   | in_progress | dispatch/correlação, polling, cancelar/rerun implementados e em E2E                                                                   |
| 08   | in_progress | player/ZIP/trace/log/download implementados; testes de mídia em conclusão                                                             |
| 09   | done        | snapshots locais atômicos; uploader remoto desativado por isolamento de credenciais; progresso nativo real                            |
| 10   | in_progress | histórico/índices/métricas e reconcile implementados; CAS/idempotência unitários; integração remota pendente                          |
| 11   | in_progress | tela declarativa de agendamentos sem cron Natura; revisão mobile/teclado em andamento                                                 |
| 12   | in_progress | documentação, audit e actionlint implementados; deploy/checklist final dependem de validação                                          |

## Decisões

- Repositório: https://github.com/eduardodallmann/qa-automation-center, público por autorização do usuário em 02/12/2026; não publicar dados internos.
- Pages: fonte workflow e HTTPS habilitados. URL configurada ainda não equivale a deploy validado.
- qa-data criada e schemas validados via Git Data API, sem checkout local/force push.
- PAT CLI nunca copiado para SPA; token do painel só em memória.
- Detalhamento remoto de progresso desativado: token de escrita só no job separado de finalização.
- TypeScript 6.0.3 por compatibilidade com typescript-eslint; esbuild permitido após revisão. Actions fixadas em SHA de releases oficiais consultadas.
- Incidente GitHub Actions/Webhooks em andamento no GitHub Status em 02/12/2026. Distinguir indisponibilidade de falha de implementação.
- Nenhum faturamento ou política organizacional alterado. Testes Natura manuais, worker único, sem retries.

## Validação registrada

69 testes unitários aprovados antes dos últimos ajustes e teste de componente adicional. Cobertura medida: 90,55% branches dos módulos incluídos; últimos números finais em docs/validation-report.md. actionlint 1.7.12 passou. E2E identificou e corrigiu binding de fetch e corridas de teste; bateria final em andamento.

## Retomada

Concluir a bateria E2E; executar pnpm format, pnpm verify, pnpm test:coverage. Commit/push de workflows; dispatch manual com UUID novo de fixture controlada; consultar filas sem duplicar solicitações durante incidente. Verificar deploy, artifacts/expiração e importar ZIP real quando Actions disponível. Atualizar este arquivo e validation-report.md com resultados reais, sem declarar sucesso por configuração apenas.
