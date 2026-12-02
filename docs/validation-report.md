# Relatório de validação

> Histórico da implementação inicial. Em 02/12/2026, por solicitação do usuário, foram removidos os unitários, E2E do dashboard e fixtures de pipeline descritos abaixo. O Pages passou a usar PAT compartilhado injetado no build. Consulte implementation-status.md e acceptance-checklist.md para os gates e resultados da revisão atual.

Data: 02/12/2026. Repositório [eduardodallmann/qa-automation-center](https://github.com/eduardodallmann/qa-automation-center). [Dashboard Pages](https://eduardodallmann.github.io/qa-automation-center/).

## Ambiente e qualidade local

Node 24.22.3, pnpm 12.25.1, TypeScript 6.0.3, Playwright 1.65.2, React 19.3.1 e Vite 8.4.1; versões consultadas e fixadas no lockfile. TypeScript escolhido conforme peer range do lint. Build esbuild autorizado após revisão. Actions oficiais fixadas no SHA das releases consultadas; actionlint 1.7.12 com SHA256 verificado.

- `pnpm install --frozen-lockfile`: passou; CI também confirmou instalação em checkout limpo.
- `pnpm verify`: lint, formato, typecheck, **88 unitários**, build, catálogo, actionlint e secret check passaram.
- `pnpm test:dashboard:e2e`: **18/18** passaram em Chromium desktop/mobile. API controlada, sem PAT e sem Natura; vídeo/screenshot reais produzidos por fixture de browser.
- `pnpm test:coverage`: gates de 80% passaram. Medição final: **91,34% branches** global; API 95,93%, ZIP 94,02%, status 88,88%, índices acima de 96%. O adapter gh em data-store tem 60,52% branches em unitários; exceção documentada e coberta também por bootstrap/publicação/concorrência/reconciliação reais. Não confundir cobertura unitária com integração.
- `pnpm audit --audit-level high`: nenhuma vulnerabilidade conhecida encontrada na consulta realizada.
- Descoberta via suite.allTests contém exatamente natura-home, natura-search, natura-product-details. Não acessa o alvo durante --list. Duplicatas, seleção vazia, injeção, ambiente/browser fora da allowlist, UUID/SHA e schema incompatível são testados.
- ZIP: testes de traversal, symlink, duplicatas, MIME/assinatura/tamanho, bomba, budget, outro run/attempt e cancelamento. Índices: paginação e orçamento, latest limitado e dedupe por run/attempt. Nenhum binário de evidência versionado.

## GitHub e execução real

| Verificação                  | Run / evidência                                                                                                                                                                                  | Resultado                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| CI inicial completo          | [46935479833](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935479833)                                                                                                  | success, incluindo E2E, cobertura, audit e build                                                                 |
| CI posterior                 | [46936592009](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46936592009), [46939510532](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46939510532) | success                                                                                                          |
| Pages                        | [46935506893](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935506893), [46939511784](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46939511784) | success; site HTTPS verificado com browser                                                                       |
| Catálogo                     | [46935475780](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935475780) e pushes posteriores                                                                             | success, SHA e 3 IDs reais                                                                                       |
| Fixture success / economic   | [46935473038](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935473038)                                                                                                  | passou; só artifact result; rerun concluiu em attempt 2 e ambos resumos permanecem                               |
| Fixture failure / standard   | [46935474439](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935474439)                                                                                                  | failure esperado, não convertido em verde; PNG, WebM, trace, log e resumo reais                                  |
| Fixture flaky / complete     | [46936983826](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46936983826)                                                                                                  | workflow success e caso flaky; retries 0 failed / 1 passed preservados; 6 referências de evidência               |
| Cancelamento durante setup   | [46936576411](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46936576411)                                                                                                  | cancelled; finalização parcial sem contagens fictícias; reconciliador reparou outcome para cancelled             |
| Cancelamento anterior tardio | [46935570754](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46935570754)                                                                                                  | cancelado após caso já ter timeout; resumo conserva falha do teste, distinguindo resultado de estado do workflow |
| Concorrência real            | validação 894b94ef-4973-476e-a55e-e059d36c6286                                                                                                                                                   | 2 transações simultâneas preservadas; arquivos temporários removidos por commit normal                           |
| Reconciliação / rebuild      | `pnpm data:reconcile --rebuild-indexes`                                                                                                                                                          | executado; resumos finais preservados, partial reparado, índices/métricas reconstruídos                          |

Branch qa-data foi criada por Git Data API com commit inicial sem parents, sem trocar branch de trabalho. Writers usam commit com parent exato e force false; conflitos relidos/recalculados. latest e meses agora usam projeções leves com páginas limitadas; resumos completos ficam em history. Testes demonstram índice grande não ultrapassar orçamento nem perder tentativas.

Retenção real da fixture complete: qa-result-a1 expira em **02/03/2027** (90 dias); qa-failures-a1 e qa-report-a1 em **17/12/2026** (15 dias); qa-success-a1 em **05/12/2026** (3 dias). API confirmou roles, sizes e expires_at. HTML report tinha 26 entradas de manifest, todas presentes no download; index.html válido como pacote local. Não foi executado HTML importado no origin do dashboard.

## Browser, Pages e CORS

Chromium **159.0.8154.6**, origem **https://eduardodallmann.github.io/qa-automation-center/**, em 02/12/2026: HTTP **200**, sem pageerror; catálogo/histórico/runs lidos de endpoints públicos reais. ZIP original qa-failures-a1 do run 46935474439 baixado pelo CLI e importado no painel: identidade run/attempt validada, PNG visível, WebM com metadata decodificada, trace disponível para download. Captura de validação em .local-artifacts/pages-real-artifact.png, ignorada pelo Git.

O harness interceptou **somente /user** para uma identidade de teste e retirou Authorization fictícia das demais requisições. Não usou PAT real nem token CLI no browser. Portanto: **API pública/CORS e importação real comprovados; autenticação PAT e download direto autenticado não comprovados**. O fallback de importação funciona e CORS bloqueado foi coberto nos E2E. Script reproduzível: scripts/validate-browser-artifact.ts, após baixar artifacts nos caminhos documentados no script. Nenhuma simulação é distribuída como modo de produção do app.

## Natura: resultados individuais

Acessos limitados, um worker, zero retries, visitante anônimo. Sem carrinho, login, CEP, pagamento ou interceptação de respostas do alvo.

| Caso                   | Local                                        | Actions real                                                                                              |
| ---------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| natura-home            | passou                                       | passou em [46940866916](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46940866916) |
| natura-product-details | passou                                       | passou no mesmo run; produto observado no card, sem SKU/preço fixo                                        |
| natura-search          | passou; diálogo buscar e produto Kaiak reais | primeira execução falhou; correção do diálogo e nova execução em acompanhamento                           |

O run [46938869170](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46938869170) não executou casos: descobriu erro na transformação do input fixture=none. Corrigido no motor/workflow com teste de regressão. No run seguinte (46940866916), 2 passaram e a busca falhou. O trace mostrou troca de header e abertura de um diálogo com input próprio. O teste foi corrigido para abrir e preencher o diálogo acessível buscar e passou localmente; não foi reduzida a assertion de resultado comercial. A execução 46942649780, somente do caso afetado, concluiu success com natura-search passed. Nenhuma assertion foi removida para obter aprovação. Home/detalhe conservaram a aprovação anterior; os três IDs têm resultado real no Actions.

## Limitações e operação

- Usuário precisa inserir PAT individual com Contents read e Actions read/write para operação. Permissão de leitura não prova escrita; não exigir admin na SPA.
- Progresso remoto detalhado desligado por isolamento de credenciais. Snapshots locais e jobs/steps nativos reais; sem porcentagem fictícia.
- Windows/macOS: scripts escritos para portabilidade, mas execução nesta sessão foi Linux. actionlint Linux tem instalador; outros sistemas usam release oficial no PATH.
- Cron Natura e reconciliação automática não habilitados. Nenhum gasto ou política organizacional foi habilitado/alterado.
- Incidente [GitHub Status](https://www.githubstatus.com/) durante a sessão: Actions major_outage e Webhooks degradado, com atrasos e visibilidade eventual de runs. Rerun foi acompanhado até attempt 2 concluído; não tratar envio aceito como execução concluída.

Itens de aceite dependentes do usuário: PAT digitado na SPA, dispatch/cancel/rerun autenticados pelo próprio usuário e prova de download direto com seu PAT no browser. Todos têm testes controlados e fallback funcional; não alegar essa validação autenticada como realizada.

## Provisionamento final

Repo público autorizado, Pages via Actions/HTTPS, qa-data órfã inicializada e Variables de retenção configuradas por gh. Secret scanning, push protection e atualizações de segurança Dependabot habilitados. main protegida ao final do provisionamento com PR e CI verify, sem reviews externos obrigatórios, force push ou deleção. Nenhuma política organizacional/faturamento alterada.

Filtros do catálogo: nome/ID, suite, tag, ambiente e browser; opções vêm do catálogo. Histórico: mês/página, resultado e ambiente, métricas com denominador por página. Execuções: status, período UTC e ambiente obtido dos resumos recentes; filtros aplicados à página atual, desconhecidos não são inferidos. Sem transformar falha de leitura em lista vazia ou zero fictício.

Último código validado: commit 634d920. [CI 46947668944](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46947668944) e [deploy 46947668938](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46947668938) concluídos com success. 88 unitários e 18 E2E aprovados; três casos Natura com resultados reais aprovados nas execuções documentadas.
