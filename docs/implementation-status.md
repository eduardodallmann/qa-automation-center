# Estado da implementação

Atualizado em 02/12/2026. Projeto: /home/dallmann/Estudando/qa-automation-center.

## Escopo atual autorizado

- Toda a infraestrutura continua no GitHub: Pages, Actions, API e artifacts.
- O usuário cadastrou QA_DASHBOARD_TOKEN no environment github-pages e autorizou conexão automática com esse PAT no JavaScript público. Permissões informadas: somente este repositório, Contents leitura e Actions escrita. Não há autenticação individual nem promessa de sigilo/detecção evitada.
- Foram removidos os unitários de todos os pacotes/scripts, E2E do dashboard, fixtures de pipeline, scripts de validação dessas suites e dependências exclusivas. Os únicos testes mantidos são os três casos reais Natura que o dashboard executa sob demanda.
- CI e deploy deixam de executar testes; mantêm verificações estáticas, build e descoberta de catálogo sem acessar o alvo. A main continua protegida por PR e check verify.

## Alterações em andamento

| Entrega                                                                      | Estado                                                                  |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Conferir secret e política do environment                                    | done: QA_DASHBOARD_TOKEN presente; somente main permitida               |
| Build usar environment github-pages e injetar secret apenas no step de build | implementado; actionlint aprovado, publicação pendente                  |
| Conexão automática, reconexão após erro e saída sem loop                     | implementado; lint/tipos/build aprovados, conferência no Pages pendente |
| Manter conexão manual em builds locais sem token                             | build local sem token aprovado                                          |
| Remover suites internas, fixtures, comandos e dependências                   | done: lockfile frozen e checks aprovados; 71 pacotes removidos          |
| PR, merge pela proteção existente e publicação no Pages                      | pendente                                                                |

## Resultados anteriores

Validação local desta revisão: pnpm install --frozen-lockfile, pnpm verify (lint, formato, TypeScript, build, catálogo de três casos, actionlint e revisão de arquivos versionados) e pnpm audit --audit-level high aprovados. Nenhuma suite interna nem caso Natura foi executado.

A implementação inicial entregou catálogo automático, seleção segura, monitoramento/cancelamento/rerun, histórico paginado e métricas, artifacts com retenção e importação local de ZIP. Os três casos Natura passaram no Actions: home e detalhe em 46940866916; busca em 46942649780.

As 88 verificações unitárias, 18 E2E e fixtures de pipeline descritas em validation-report.md registram a validação inicial. Essas suites foram removidas e não constituem gates atuais. O histórico persistente de execuções/evidências anteriores não foi apagado.

## Operação

Painel: https://eduardodallmann.github.io/qa-automation-center/ . Atualizar o secret exige novo deploy; revogar o PAT anterior invalida também as cópias em bundles antigos. O token do CLI nunca é transferido à SPA. GITHUB_TOKEN permanece isolado dos processos Playwright; publicação de resumos usa jobs separados.

Sem infraestrutura externa, alteração de faturamento ou relaxamento da proteção da main. Progresso remoto detalhado continua desativado; progresso nativo de Actions é a fonte operacional. Downloads de artifacts continuam sujeitos a CORS; importação local de ZIP permanece disponível.
