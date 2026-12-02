# Plano de implementação

Fonte: [especificação](../QA-AUTOMATION-SPEC.md). Execução em ordem; bloqueios externos serão registrados sem impedir tarefas independentes.

| Fase | Tarefas / dependências                           | Arquivos                                     | Aceite                                             |
| ---- | ------------------------------------------------ | -------------------------------------------- | -------------------------------------------------- |
| 00   | Inventário, CLI, decisão de privacidade          | docs, .gitignore                             | gh autenticado, pasta isolada, plano registrado    |
| 01   | Workspaces, contratos, ferramentas, CI           | package.json, packages/shared, configurações | install frozen, lint, types, testes, build         |
| 02   | Descoberta sem rede, seleção segura, fixture     | automation/reporters, scripts, fixtures      | catálogo exato; fixture passa/falha de verdade     |
| 03   | Inspecionar Natura, implementar três fluxos      | automation/tests/natura, pages               | tentativa limitada real e locators documentados    |
| 04   | Motor Actions, artifacts, publicação concorrente | workflows, scripts/data                      | dispatch real; resumo e retenção verificados       |
| 05   | Verificar Pages, ZIP real, CORS                  | docs/operations, parser                      | restrição de plano explícita; importação funcional |
| 06   | SPA, token em memória, API e catálogo            | apps/dashboard                               | conexão e lista via E2E determinístico             |
| 07   | Dispatch, polling, cancelamento e rerun          | dashboard/features                           | correlação UUID e tentativa correta                |
| 08   | Detalhes, ZIP, mídia, logs e download            | dashboard/lib, components                    | ZIP real, estados de erro/expiração                |
| 09   | Snapshot local; avaliar isolamento uploader      | automation/reporters                         | retries sem dupla contagem; fallback Actions       |
| 10   | Histórico, índices, reconciliação e métricas     | scripts/reconcile, shared/status             | dados persistentes e concorrência testada          |
| 11   | Agendamentos declarativos, UX final              | schedules, dashboard/styles                  | Natura sem cron; desktop e mobile                  |
| 12   | Revisão, deploy elegível, handoff                | docs, README, CI                             | checks reais e limitações documentadas             |

Commits por etapa funcional. Não executar Natura em push/PR nem publicar código privado em repositório público.
