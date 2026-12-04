# Estado da implementação

Atualizado em 03/12/2026. Projeto: /home/dallmann/Estudando/qa-automation-center.

## Escopo atual autorizado

- Toda a infraestrutura continua no GitHub: Pages, Actions, API e artifacts.
- O usuário cadastrou QA_DASHBOARD_TOKEN no environment github-pages e autorizou conexão automática com esse PAT no JavaScript público. Permissões informadas: somente este repositório, Contents leitura e Actions escrita. Não há autenticação individual nem promessa de sigilo/detecção evitada.
- Foram removidos os unitários de todos os pacotes/scripts, E2E do dashboard, fixtures de pipeline, scripts de validação dessas suites e dependências exclusivas. Os únicos testes mantidos são os três casos reais Natura que o dashboard executa sob demanda.
- CI e deploy deixam de executar testes; mantêm verificações estáticas, build e descoberta de catálogo sem acessar o alvo. A main continua protegida por PR e check verify.
- Importação manual de ZIP removida por solicitação explícita de 03/12/2026. As abas carregam os artifacts automaticamente; falhas orientam nova tentativa ou acesso aos arquivos no GitHub.

## Catálogo por projeto e ambiente

Implementado agrupamento por Natura site principal e LP cadastro, com filtros de projeto/ambiente e execução de projeto, suite, tag ou caso. Configuração compartilhada em packages/shared/src/projects.ts: natura-public para o site principal, lp-cadastro-qa e lp-cadastro-prd para as duas URLs fornecidas pelo usuário. QA é o padrão do novo projeto; confirmação mostra o projeto, ambiente e URL. A descoberta rejeita ambientes de outro projeto e o runner restringe a seleção ao projeto dono do ambiente. Schema de catálogo/histórico preservado.

As duas URLs da LP responderam HTTP 200 em inspeção Chromium. Foi adicionado um caso de negócio de leitura, lp-cadastro-home, para validar proposta e CTA de cadastro, sem formulário ou envio de dados. Catálogo com quatro IDs: os três Natura existentes e um caso LP disponível em QA/produção. A main remota exige PR com administradores incluídos; a autorização do usuário para push direto não levou a alteração das regras.

Validação local: pnpm verify aprovado. Execução de suite smoke em lp-cadastro-qa selecionou somente lp-cadastro-home e passou (1 caso); execução de todos os casos em lp-cadastro-prd também selecionou somente esse caso e passou (1 caso). Tentar natura-home no ambiente lp-cadastro-qa foi recusado antes de iniciar o browser, com exit 1 esperado. Nenhuma suite interna foi adicionada; não houve envio de cadastro ou dados. As conferências de publicação e operação ficam registradas no PR da alteração.

## Guia de permissões para migração corporativa

Documentado em [github-permissions.md](github-permissions.md), com link no README: recursos e papéis, PAT do painel versus GITHUB_TOKEN dos jobs, escrita automática na qa-data, Pages privado, allowlist de actions, runners/rede, retenção, revisão da credencial compartilhada e diferenças de Enterprise Server. O guia não altera configurações ou permissões da instalação atual nem da companhia. O tipo do GitHub corporativo ainda não foi informado.

Validação local: pnpm verify aprovado e 13 links relativos dos documentos alterados conferidos, sem destinos ausentes. Alteração somente documental, sem execução de casos Natura ou suites internas.

## Remoção da importação manual de ZIP

Removidos botão, input de arquivo, handler, ícone e CSS exclusivos da importação local. Mensagens de erro e documentação operacional atualizadas. O leitor interno dos pacotes foi renomeado para readEvidenceArchive; continua validando manifest, execução/tentativa, caminhos, assinaturas e limites nos artifacts baixados automaticamente. Downloads de trace e relatório preservados. A validação de importação registrada nas seções anteriores descreve o recurso antes de sua remoção.

Validação local de 03/12: pnpm verify aprovado (lint, formato, tipos, build, catálogo com três casos, actionlint e revisão de arquivos versionados). Nenhuma suite interna nem caso Natura executado. A reconciliação foi atualizada para usar o mesmo leitor de artifacts, sem mudar sua lógica.

## Revisão publicada

| Entrega                                                                      | Estado                                                          |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Conferir secret e política do environment                                    | done: QA_DASHBOARD_TOKEN presente; somente main permitida       |
| Build usar environment github-pages e injetar secret apenas no step de build | done: build e deploy aprovados em 46994677103                   |
| Conexão automática, reconexão após erro e saída sem loop                     | done: conexão, saída, reconexão e reload conferidos no Chromium |
| Manter conexão manual em builds locais sem token                             | build local sem token aprovado                                  |
| Remover suites internas, fixtures, comandos e dependências                   | done: lockfile frozen e checks aprovados; 71 pacotes removidos  |
| PR, merge pela proteção existente e publicação no Pages                      | done: PR #1 integrado, verify aprovado e Pages publicado        |

## Validação desta revisão

Validação local desta revisão: pnpm install --frozen-lockfile, pnpm verify (lint, formato, TypeScript, build, catálogo de três casos, actionlint e revisão de arquivos versionados) e pnpm audit --audit-level high aprovados. Nenhuma suite interna nem caso Natura foi executado.

- Código publicado: 8bdf20bfca4059b841419bc778cef9c616f05c19, [PR #1](https://github.com/eduardodallmann/qa-automation-center/pull/1).
- [CI do PR](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46994511721) e [CI da main](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46994676916) aprovados, sem instalar navegador ou executar suites internas.
- [Deploy Pages](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46994677103) aprovado: build acessou o secret do environment; publicação HTTP 200.
- [Catálogo](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46994677038) aprovado com os três IDs Natura e sourceSha do código publicado. A geração passa a acompanhar todo push na main, inclusive documentação, para evitar divergência com o SHA revalidado pelo runner. Não executa os casos de negócio.
- Conferência pontual no Chromium, sem mocks ou suite versionada: conexão automática real com /user HTTP 200; catálogo real com natura-home, natura-product-details e natura-search; nenhum campo de token; saída, reconexão e reload funcionando; zero erros de JavaScript. Nenhuma execução Natura disparada.
- A inspeção inicial aguardou o catálogo na visão geral, que só consulta execuções/histórico, e atingiu timeout. A conferência foi corrigida para abrir a tela Catálogo; não houve alteração de código nem falha de autenticação (HTTP 200).
- Proteção da main reconferida: verify obrigatório, administradores incluídos, sem force push e sem relaxamento de regras. Valores de credenciais não foram impressos ou versionados.

Na revisão da conexão compartilhada, download direto autenticado de artifacts e operações de escrita não foram exercitados. A conferência posterior dos artifacts está registrada abaixo, na correção das abas de evidências.

## Correção das abas de evidências — concluída

Execução investigada: [46996520179](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46996520179), tentativa 1, modo complete e resultado passed. O resumo e o ZIP original qa-success-a1 confirmam PNG de 931.427 bytes, WebM de 282.523 bytes e trace de 5.835.343 bytes, sem omissões. Há também qa-result-a1 e qa-report-a1. A captura funcionou.

Reprodução no Pages: clicar Screenshots não fez requisição de download; o botão Carregar ZIP encontrou bloqueio de CSP no redirecionamento para productionresultssa30.blob.core.windows.net. A política permitia api.github.com e githubusercontent.com, mas não o storage usado pelo próprio Actions. Com apenas a política proposta aplicada à página de diagnóstico, o download real e o preview PNG funcionaram sem mocks de dados/autenticação ou alteração da segurança do navegador.

Correção publicada em cab01daf4a6499e693cc3bf97f033194d4d6785a pelo [PR #3](https://github.com/eduardodallmann/qa-automation-center/pull/3): abrir a aba carrega automaticamente os pacotes das roles necessárias; pacotes carregados são acumulados, trocas de execução/tentativa limpam o estado e estados vazios/erros têm explicação. CSP inclui https://*.blob.core.windows.net, documentado pelo GitHub para artifacts. Importar ZIP continua local e valida run/attempt, manifest, assinatura e limites.

Validação local pnpm verify aprovada. [CI do PR](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46998196359), [CI da main](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46998326483), [catálogo](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46998326538) e [deploy](https://github.com/eduardodallmann/qa-automation-center/actions/runs/46998326667) aprovados.

Conferência pontual no Pages publicado, Chromium, sem interceptação de HTML, mocks de API ou alteração de segurança do navegador:

- Screenshots: clique baixou o artifact automaticamente e exibiu PNG 1440×900.
- Vídeos: WebM 800×500, duração 3,24 s, reprodução confirmada.
- Trace: download do ZIP de 5.835.343 bytes, assinatura ZIP válida e SHA256 igual ao arquivo original do artifact. O visualizador do trace é aberto localmente com Playwright; não foi embutido na página.
- Troca entre as três abas fez apenas um download do pacote qa-success-a1.
- Reload seguido de Importar ZIP com o arquivo original exibiu o screenshot, sem novo download de artifact.
- Zero avisos de erro, erros JavaScript ou violações CSP durante a conferência.

Nenhum caso Natura novo foi executado e nenhuma suite de testes internos foi criada. Todos os arquivos usados vieram da execução do usuário 46996520179.

## Resultados da implementação inicial

A implementação inicial entregou catálogo automático, seleção segura, monitoramento/cancelamento/rerun, histórico paginado e métricas, artifacts com retenção e importação local de ZIP. Os três casos Natura passaram no Actions: home e detalhe em 46940866916; busca em 46942649780.

As 88 verificações unitárias, 18 E2E e fixtures de pipeline descritas em validation-report.md registram a validação inicial. Essas suites foram removidas e não constituem gates atuais. O histórico persistente de execuções/evidências anteriores não foi apagado.

## Operação

Painel: https://eduardodallmann.github.io/qa-automation-center/ . Atualizar o secret exige novo deploy; revogar o PAT anterior invalida também as cópias em bundles antigos. O token do CLI nunca é transferido à SPA. GITHUB_TOKEN permanece isolado dos processos Playwright; publicação de resumos usa jobs separados.

Sem infraestrutura externa, alteração de faturamento ou relaxamento da proteção da main. Progresso remoto detalhado continua desativado; progresso nativo de Actions é a fonte operacional. Downloads de artifacts continuam sujeitos a CORS; se falharem, tente abrir a aba novamente ou acesse a execução no GitHub.

## Autocadastro EC — PoC (03/12/2026)

Branch `feat/autocadastro-ec`. Projeto `autocadastro`, ambiente `autocadastro-qa`, caso `autocadastro-ec-cadastro-completo` (ver [docs](autocadastro/README.md)).

Validado localmente (Windows, Chromium, Node 24.22.3, pnpm 12.25.1):

- `--evidence complete`: aprovado em 3,4 min, resultado REGISTRO ENVIADO, com trace desligado no Windows.
- `--evidence economic`: aprovado em 2,7 min, resultado APROVADO.
- Com trace ligado, `--evidence complete` chegou a APROVADO, mas estourou o limite global de 10 min no encerramento.

GitHub Actions: Variable `QA_MOCK_OTP` e secrets dos templates criados. Execução no Actions pendente (o workflow só roda na `main`).

## Autocadastro PE e organização por país (03/12/2026)

Caso `autocadastro-pe-cadastro-completo` e separação entre etapas comuns e dados de país. Validado localmente (Windows, Chromium, `standard`): PE e EC aprovados, ambos com REGISTRO ENVIADO.

Execução do EC no GitHub Actions (run 47149121306): HTTP 403 "Access Denied" da Akamai na primeira tela do omni-register de QA; causa da regra não confirmada.

## Autocadastro BR, AR, CO, CL e MX (03/12/2026)

Branch `feat/autocadastro-br-ar-co-cl-mx`. Validado localmente (Windows, Chromium, `standard`):

- MX: REGISTRO ENVIADO. EC (REGISTRO ENVIADO) e PE (APROVADO) repetidos após as mudanças no código compartilhado.
- BR, AR, CO e CL: bloqueados na biometria (ignorados), com as etapas anteriores concluídas.

Pendente: bypass de biometria por header com token em secret (não implementado) e execução no GitHub Actions (bloqueio Akamai).

## Autocadastro — execução local sem chave de bypass (03/12/2026)

Windows, Chromium, `standard`, branch `local/dev` com o código do bypass JAEI-6367 ainda não commitado e sem `QA_TEST_AUTOMATION_KEY`:

- BR, AR, CO e CL: ignorados na biometria; etapas até `address` concluídas.
- Não houve 403 nem "Access Denied" na saída do teste; o status HTTP das requisições não foi capturado.
- Bypass de biometria: ainda não testado.

Não será adicionada flag ou userAgent para ocultar a automação da Akamai. O 403 registrado no GitHub Actions depende de liberação pelo time responsável.

## Bypass de biometria do BR com a chave de QA (JAEI-6367, 03/12/2026)

Windows, Chromium com janela (Playwright CLI com `--headed`), ambiente `autocadastro-qa`, `standard`, trace desligado, Node 24.12.0 (o projeto pede 24.22.3):

- BR aprovado: passou (2,7 min), resultado APROVADO.
- BR com `QA_BIOMETRIA_RESULTADO=reproved`: passou (1,6 min), resultado BIOMETRIA REPROVADA.
- Chave não encontrada nos artifacts das duas execuções nem no diff.
- Na execução aprovada o reporter da central falhou no encerramento (ENOENT em `result/request.json`), porque a chamada direta não criou o arquivo; na reprovada ele foi criado antes e não houve erro.
- AR, CO e CL não foram executados com a chave. `pnpm verify` completo não foi executado (`pnpm` fora do PATH).

## Bypass sem janela e demais países (03/12/2026)

Windows, Chromium sem janela, `standard`, Node 24.12.0, com `QA_TEST_AUTOMATION_KEY`:

- BR: APROVADO no `pnpm qa:run` e em lote com 2.
- AR, CL e CO: bypass não aceito pelo servidor; ignorados após `address`.
- CO falhou antes disso em 2 execuções na geração do código (telefone vazio após a nova tentativa); o teste passou a preencher de novo.

## Modo local do painel (03/12/2026)

Branch `local/dev` (não mergeada). `pnpm dev:local` sobe `scripts/local-runner.ts` e o Vite com `VITE_QA_MODE=local`; ver README. O comportamento padrão do painel e da CLI não muda.

Validado (Windows, Chromium headless, Node 24.12.0, pnpm 12.25.1): lint, formato (`--end-of-line auto`, por causa do `core.autocrlf` local), tipos, build, catálogo e revisão de arquivos. `workflows:check` não rodou (actionlint ausente; workflows inalterados). Ponta a ponta pelo painel com `lp-cadastro-home` em `lp-cadastro-qa`, `complete`: aprovado; screenshot, vídeo, trace e relatório baixados; histórico, reexecução e cancelamento funcionaram. Autocadastro não foi executado pelo modo local.

Observado: a aba Logs não carrega sozinha quando o resumo está completo (comportamento já existente do painel); usar "Carregar evidências" no resumo da execução.
