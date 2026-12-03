# QA Automation Center

Central de QA em português: catálogo Playwright automático, execução por teste/suite/tag, monitor do GitHub Actions, histórico persistente e carregamento automático de evidências. Sem backend próprio. A Natura é o primeiro alvo público de leitura.

- [Repositório](https://github.com/eduardodallmann/qa-automation-center)
- [Dashboard no Pages](https://eduardodallmann.github.io/qa-automation-center/) — publicado e verificado em Chromium.
- [Estado da implementação](docs/implementation-status.md) · [Validação](docs/validation-report.md) · [Operação](docs/operations.md) · [Segurança](docs/security.md)
- [Permissões do GitHub para uso corporativo](docs/github-permissions.md)

## Instalação local

Node **24.22.3**, pnpm **12.25.1** e Git. A instalação não precisa de PAT. As versões estão fixadas e o lockfile é obrigatório.

```bash
pnpm install --frozen-lockfile
pnpm workflows:install
pnpm qa:install
pnpm dev
```

`workflows:install` instala actionlint 1.7.12 com SHA256 verificado no Linux x64. No Windows/macOS, instale o binário da release oficial no PATH. Para dependências do Chromium no Linux, use `pnpm exec playwright install --with-deps chromium`.

```bash
pnpm verify
pnpm build
pnpm qa:catalog
pnpm qa:run -- --test natura-home --environment natura-public --browser chromium --evidence standard
pnpm qa:run -- --suite smoke --environment natura-public --browser chromium --evidence standard
pnpm qa:run -- --tag search --environment natura-public --browser chromium --evidence economic
```

`verify` executa lint, formato, TypeScript, build, descoberta do catálogo, actionlint e revisão de arquivos versionados. Não executa testes nem visita a Natura. Por solicitação do usuário, o projeto não mantém testes unitários, E2E do dashboard ou fixtures de pipeline. Os únicos testes são os casos de negócio executados sob demanda pelo painel/CLI. Saídas locais ficam em `.local-artifacts/current/`; copie-as antes da próxima execução se quiser preservar. Relatório HTML é gerado apenas em complete/debug; abra com `pnpm qa:report` (ou `pnpm exec playwright show-report .local-artifacts/current/report`).

## Modo local (sem GitHub)

```bash
pnpm dev:local
```

Sobe o executor local (`127.0.0.1:5174`) e o painel em http://127.0.0.1:5173 (use esse endereço, não `localhost`), sem token nem login. O catálogo vem do checkout atual e as execuções rodam nesta máquina, uma por vez, em `.local-artifacts/runs/<requestId>/`; nada é publicado no GitHub. O modo só existe no servidor de desenvolvimento com `VITE_QA_MODE=local` (definido pelo `dev:local`); o build publicado não muda. O executor só aceita a origem do painel local. No modo local, o diálogo de execução não oferece a produção da LP (`lp-cadastro-prd`). Variáveis dos testes continuam vindo de `.env.local` na raiz.

## Conectar no painel

O Pages conecta automaticamente usando `QA_DASHBOARD_TOKEN`, cadastrado em **Settings → Environments → github-pages → Environment secrets**. Permissões do fine-grained PAT: somente este repositório, Metadata leitura (implícita), Contents leitura e Actions leitura/escrita. A identidade exibida e as ações no GitHub são as do dono desse PAT, compartilhadas entre visitantes; não há autenticação individual de operadores.

O job de build usa o environment `github-pages`, apenas na `main`, e injeta o secret como `VITE_QA_DASHBOARD_TOKEN`. O token fica acessível no JavaScript publicado e pode ser utilizado fora da interface com todas as permissões concedidas. Armazená-lo como secret protege a configuração original, não o bundle. Não há promessa de evitar detecção/revogação pelo GitHub. Para rotacionar, atualize o secret e execute novamente **Dashboard / Deploy Pages** na `main`; para invalidar o anterior, revogue-o no GitHub. Builds antigos, caches e artifacts podem conter o valor antigo.

Sem token no build, o desenvolvimento local mantém a tela para preencher owner, repositório e PAT individual. O token manual fica somente em memória. No modo compartilhado, abrir/recarregar conecta automaticamente; sair limpa o estado da aba e apresenta o botão para reconectar. A validação consulta `/user`, o repositório e o workflow, sem comprovar permissão de escrita: dispatch pode retornar 403. Nunca use o token do `gh` no frontend.

No catálogo, escolha teste, suite, tag ou todos. Confira ambiente, browser e modo de evidência no dialog. O UUID correlaciona a solicitação com a execução; timeout ambíguo procura o UUID antes de permitir um novo envio. O painel usa exclusivamente a branch padrão retornada pelo repositório. O workflow redescobre e revalida a seleção no checkout efetivo; catálogo stale é rejeitado.

## Provisionar com GitHub CLI

O repositório desta instalação foi criado privado e depois tornado **público por autorização explícita do usuário** para habilitar Pages. Não coloque testes internos, URLs privadas, dados pessoais ou evidências sensíveis neste repositório. Para outras instalações, o padrão permanece privado.

```bash
gh auth status
gh repo view --json nameWithOwner,visibility,defaultBranchRef
pnpm data:bootstrap
pnpm qa:catalog
pnpm data:publish --catalog
gh workflow run generate-catalog.yml --ref main
```

`data:bootstrap` cria `qa-data` sem parents, sem trocar a branch local; valida schemas se já existe. O CLI aproveita sua autenticação, sem imprimir tokens. Workflows usam GITHUB_TOKEN efêmero; nenhum PAT de deploy cross-repo é necessário. Publicação de resumos usa Git Data API, releitura e retry limitado em conflito, sem force push.

Para disparar manualmente, gere um UUID novo (`node -e "console.log(crypto.randomUUID())"`), consulte o catálogo real e passe seu SHA. Exemplo com placeholders explícitos:

```bash
gh workflow run run-tests.yml --ref main -f request_id=UUID_NOVO -f selection_type=test -f selection_value=natura-home -f environment=natura-public -f browser=chromium -f evidence_mode=standard -f catalog_sha=SHA_DO_CATALOGO
gh run list --workflow run-tests.yml --json databaseId,displayTitle,status,conclusion,url
gh run view RUN_ID --log-failed
gh run download RUN_ID --dir .local-artifacts/RUN_ID
```

Rerun nativo mantém run ID e cria attempt novo. Não há modo de fixture: cada execução seleciona casos reais do catálogo. Pushes, PRs e publicação do Pages não executam esses casos.

## Evidências e retenção

| Modo     | Captura                                                        |
| -------- | -------------------------------------------------------------- |
| economic | JSON e logs sanitizados; sem vídeo/screenshot/trace            |
| standard | Vídeo, screenshot e trace retidos em falhas; sem HTML          |
| complete | Captura de sucesso e falha; relatório HTML completo            |
| debug    | Complete com logs/steps sanitizados; sem coleta de credenciais |

Artifacts por tentativa: `qa-result-aN` (90 dias), `qa-failures-aN` (15), `qa-success-aN` (3), `qa-report-aN` (15). Variables `QA_RETENTION_RESULT`, `QA_RETENTION_FAILURES`, `QA_RETENTION_SUCCESS`, `QA_RETENTION_REPORT` ajustam entre 1 e 90 dias; a política do repositório pode impor limite menor e causar falha explícita de upload. Consulte `expires_at` para retenção efetiva. Budgets padrão: 50 MiB por arquivo, 100 MiB por execução, redutíveis pelas Variables `QA_MAX_FILE_MB` e `QA_MAX_RUN_MB`; omissões constam no manifest. HTML completo pode duplicar anexos, somente mediante escolha de complete/debug.

Abra Screenshots, Vídeos ou Trace na tentativa do painel: o pacote correspondente é baixado e validado automaticamente. As abas reutilizam os arquivos carregados. Preview de PNG, WebM e logs; trace via download e `pnpm exec playwright show-trace arquivo.zip`. Relatórios HTML nunca são executados no origin do painel: baixe, descompacte e use show-report. Se o download falhar, tente abrir a aba novamente ou use **Abrir no GitHub** para acessar os arquivos. O painel não recebe arquivos locais. O parser interno dos artifacts mantém a validação de run/attempt, caminhos, symlinks, duplicatas, tamanhos e assinaturas, com limites de descompressão.

Os resumos completos em `qa-data` sobrevivem à expiração de artifacts. Os índices usam projeções leves; meses maiores têm páginas, sem perder tentativas. As métricas mostradas no histórico usam os casos da página e o denominador explícito. Estado do workflow e resultado de testes são fontes diferentes. Não há percentual fictício; progresso detalhado remoto permanece desligado para manter isolamento de credenciais. Jobs/steps nativos são consultados em intervalos de 12 segundos, sem polling em segundo plano ou offline.

## Adicionar um teste

O catálogo é separado por projeto de negócio e ambiente:

| Projeto               | Ambiente | ID do ambiente    | URL                                                                         |
| --------------------- | -------- | ----------------- | --------------------------------------------------------------------------- |
| Natura site principal | Produção | `natura-public`   | https://www.natura.com.br/                                                  |
| LP cadastro           | QA       | `lp-cadastro-qa`  | https://cadastro-experiencia-aibv-lp.qa.naturacloud.com/queroserconsultora  |
| LP cadastro           | Produção | `lp-cadastro-prd` | https://cadastro-experiencia-aibv-lp.prd.naturacloud.com/queroserconsultora |

Use o filtro Projeto ou os botões de ambiente em cada grupo. Executar projeto, suite, tag ou caso sempre abre uma confirmação restrita ao projeto, com ambiente e URL de destino. LP cadastro começa em QA por padrão; produção é escolhida explicitamente. A mesma automação da LP pode ser executada nos dois ambientes, sem duplicar seu ID. A verificação inicial da LP valida apenas abertura, proposta e botão de cadastro; não preenche nem envia dados.

O cadastro dos projetos e URLs está em `packages/shared/src/projects.ts`, compartilhado entre dashboard, descoberta e executor. A annotation `system` identifica o projeto (`natura` ou `lp-cadastro`); `environments` lista os ambientes desse projeto. O campo técnico `projects` do catálogo continua representando os projetos de navegador do Playwright, como `chromium`. A descoberta rejeita ambientes associados ao projeto errado, e o executor limita a seleção ao projeto dono do ambiente.

Exemplos locais da LP:

```bash
pnpm qa:run -- --suite smoke --environment lp-cadastro-qa --browser chromium --evidence standard
pnpm qa:run -- --test lp-cadastro-home --environment lp-cadastro-prd --browser chromium --evidence standard
```

Crie `packages/automation/tests/<sistema>/<nome>.spec.ts` com exatamente uma tag `@id-slug-unico`, independente do título/arquivo. Tags e annotations description entram automaticamente no catálogo. Não repita IDs em parametrizações; aparições do mesmo caso entre projetos são agrupadas. Ambientes e projects são allowlists em código. Use annotations `system`, `suite` e `environments` (slugs separados por vírgula), além de `description`; o reporter lê os valores reais. Para outro alvo, acrescente ambiente allowlisted no contrato/config e atualize os choices do workflow em commit revisado. Não edite o frontend para cadastrar casos.

Use locators acessíveis ou data-testid observados, `test.step` e asserts reais; não altere a resposta do alvo para fabricar sucesso. Execute `pnpm qa:catalog`, `pnpm verify` e publique o catálogo após commit/push. Veja [locators Natura](docs/natura-smoke-tests.md).

## Operação e limites

[Manual de operação](docs/operations.md) cobre Actions, Pages, catálogo stale, artifact/CORS, publicação, reconciliação, alterações de DOM e consumo. [Arquitetura](docs/architecture.md) documenta contratos e armazenamento; [segurança](docs/security.md), o modelo de confiança. Nenhum cron Natura foi habilitado. Nenhuma cobrança ou política organizacional foi alterada.

GitHub é a única infraestrutura e mantém limites de storage, retenção, API e execução. Use artifacts econômicos e execuções manuais limitadas; compare consumo no Billing do owner. Esta aplicação não calcula fatura real. Confira [GitHub Status](https://www.githubstatus.com/) antes de diagnosticar jobs parados como defeito do projeto.

## Contribuir e consultar a validação

A main é protegida com PR e check `verify`, sem aprovação externa obrigatória, force push ou deleção. Use branch/PR e só publique catálogo remoto depois do merge/checkout limpo da branch padrão. Os três casos Natura têm aprovação local e em Actions; consulte [resultados e URLs](docs/validation-report.md).

Filtros de Execuções são aplicados à página atual; ambiente vem dos resumos recentes e pode estar desconhecido enquanto o resultado não existe. Histórico é paginado por mês/tamanho e as métricas informam seu denominador por página.
