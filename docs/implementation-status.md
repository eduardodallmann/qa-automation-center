# Estado da implementação

Atualizado em 02/12/2026. Projeto: /home/dallmann/Estudando/qa-automation-center. Código e workflows implementados; evidências detalhadas em [validation-report.md](validation-report.md).

| Fase | Estado | Entrega e validação                                                                                                                                    |
| ---- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 00   | done   | inventário, conta eduardodallmann, repo criado e Pages configurado pelo gh                                                                             |
| 01   | done   | workspaces, versões fixadas/lockfile, contratos, lint/types/unitários/build e CI                                                                       |
| 02   | done   | discovery real com 3 IDs, seleção segura, fixtures success/failure/flaky/slow e reporter                                                               |
| 03   | done   | os três casos Natura passaram localmente e no Actions; busca aprovada em 46942649780 após corrigir o diálogo real                                      |
| 04   | done   | dispatch real, artifacts por role/attempt, bootstrap orphan, finalização isolada e persistência CAS                                                    |
| 05   | done   | Pages HTTP 200 no Chromium; ZIP real Actions importado com PNG/WebM/trace; autenticação real por PAT e download direto autenticado dependem do usuário |
| 06   | done   | SPA React, token em memória, REST tipado, catálogo automático e leitura pública real; conexão E2E                                                      |
| 07   | done   | seleção, confirmação, UUID, polling, cancelamento e rerun; attempts 1 e 2 persistidos no GitHub                                                        |
| 08   | done   | ZIP limitado, previews, logs, trace/report download, expiração e CORS; E2E desktop/mobile e ZIP Actions real                                           |
| 09   | done   | snapshots locais atômicos e progresso nativo; uploader remoto desligado para isolar credencial                                                         |
| 10   | done   | histórico, índices mensais paginados, projeções leves e orçamento; métricas, CAS real concorrente, cancelamento parcial reparado e rebuild real        |
| 11   | done   | tela declarativa de agendamentos; nenhum cron Natura; responsividade, teclado e dialogs verificados                                                    |
| 12   | done   | deploy Pages, revisão, relatório final e proteção da main; testes autenticados com PAT pessoal ficam explicitamente a cargo do usuário                 |

## Resultados

- Gates locais: instalação frozen, lint, formato, TypeScript, unitários, build, descoberta, actionlint e audit executados. Últimos números em validation-report.md.
- E2E: 18/18 em desktop/mobile, incluindo paginação mensal e vídeo WebM produzido por browser.
- GitHub: CI e deploy aprovados; fixtures success/failure/flaky com resultados reais; retenção 90/15/3/15 conferida por expires_at.
- Cancelamento 46936576411 confirmado e reconciliado como cancelled/partial, com counts null.
- Rerun 46935473038 concluiu na tentativa 2; tentativas 1 e 2 preservadas no histórico.
- Concorrência real: dois writers preservados; validação 894b94ef-4973-476e-a55e-e059d36c6286. Sem force push.

## Decisões e limites

Repositório inicialmente privado, depois público por autorização explícita do usuário para Pages. Não adicionar dados internos. GitHub é toda a infraestrutura; nenhum faturamento/política organizacional alterado. Secret scanning e push protection ativados; Dependabot configurado.

PAT do CLI nunca foi transferido à SPA. Token individual só em memória. Teste de browser em Pages simulou somente /user, retirou a credencial fictícia das demais chamadas e leu dados públicos reais pela API. Isso comprova shell, API pública/CORS e importação, não autenticação por PAT ou download direto autenticado de artifact.

Progresso remoto detalhado permanece desativado por decisão de isolamento: tokens de escrita somente nos jobs separados. Snapshot local não substitui resultado oficial de Actions.

Incidente Actions/Webhooks confirmado no GitHub Status durante a sessão; houve atraso de fila e visibilidade eventual de runs. Não foram duplicados dispatches ambíguos. Cancelamento e rerun foram acompanhados até conclusão.

## Entrega e operação

Implementação concluída. Gates locais: 87 unitários, 18 E2E desktop/mobile, lint/types/build/catalog/actionlint/security; cobertura acima de 90% branches nos módulos medidos. Três casos Natura com aprovação real no Actions (home e detalhe em 46940866916; busca em 46942649780).

Painel: https://eduardodallmann.github.io/qa-automation-center/ . Para uso, digitar PAT individual na tela; Contents leitura e Actions leitura/escrita para operadores. Não enviar credencial ao agente. Download direto autenticado via browser permanece sem prova com PAT; importação de ZIP real está comprovada.

main protegida ao concluir o provisionamento: PR, CI verify obrigatório, sem aprovação externa obrigatória (0 reviews), sem force push/deleção. qa-data continua sob writers de workflows confiáveis. Novas alterações devem usar branch/PR; não relaxar proteção para fazer push.

Próximo passo do usuário: conectar com seu PAT e operar os testes. Não há requisito de backend, serviço adicional ou faturamento para esse passo. Status dos runs e comandos de recuperação completos no relatório e manual.
