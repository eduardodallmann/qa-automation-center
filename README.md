# QA Automation Center

Central de QA em português: catálogo Playwright automático, execução por teste/suite/tag, monitor do GitHub Actions, histórico persistente e evidências com importação local de ZIP. Sem backend próprio. A Natura é o primeiro alvo público de leitura.

- [Repositório](https://github.com/eduardodallmann/qa-automation-center)
- [Dashboard no Pages](https://eduardodallmann.github.io/qa-automation-center/) — publicado e verificado em Chromium.
- [Estado da implementação](docs/implementation-status.md) · [Validação](docs/validation-report.md) · [Operação](docs/operations.md) · [Segurança](docs/security.md)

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
pnpm test:coverage
pnpm test:dashboard:e2e
pnpm build
pnpm qa:catalog
pnpm qa:run -- --test natura-home --environment natura-public --browser chromium --evidence standard
pnpm qa:run -- --suite smoke --environment natura-public --browser chromium --evidence standard
pnpm qa:run -- --tag search --environment natura-public --browser chromium --evidence economic
pnpm qa:run -- --fixture failure --evidence standard
```

`verify` executa lint, formato, TypeScript, unitários, build, catálogo e actionlint. Não visita a Natura. E2E usa API interceptada e vídeo/screenshot produzidos por browser local; nunca usa PAT real. A fixture failure termina com exit code 1 intencionalmente. Saídas locais ficam em `.local-artifacts/current/`; copie-as antes da próxima execução se quiser preservar. Relatório HTML é gerado apenas em complete/debug; abra com `pnpm qa:report` (ou `pnpm exec playwright show-report .local-artifacts/current/report`).

## Conectar no painel

Crie um [fine-grained PAT](https://github.com/settings/personal-access-tokens/new) individual para o owner e somente o repositório escolhido. Permissões: Metadata leitura (implícita), Contents leitura e Actions leitura; operadores precisam de Actions leitura e escrita. O painel não exige Administration nem Contents escrita. Organizações podem exigir aprovação/SSO.

Preencha owner, repositório e token na tela inicial. O token fica somente em memória; reload pede conexão novamente. A validação consulta `/user`, o repositório e o workflow. Isso não comprova permissão de escrita: uma tentativa de dispatch pode retornar 403. Nunca use o token do `gh` no frontend. Logout não revoga o PAT no GitHub.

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
gh workflow run run-tests.yml --ref main -f request_id=UUID_NOVO -f selection_type=test -f selection_value=natura-home -f environment=natura-public -f browser=chromium -f evidence_mode=standard -f catalog_sha=SHA_DO_CATALOGO -f fixture=none
gh run list --workflow run-tests.yml --json databaseId,displayTitle,status,conclusion,url
gh run view RUN_ID --log-failed
gh run download RUN_ID --dir .local-artifacts/RUN_ID
```

Para validar pipeline sem site público, use `fixture=success`, `failure`, `flaky` ou `slow`. Fixtures não entram no catálogo Natura. `slow` permite testar cancelamento. Rerun nativo mantém run ID e cria attempt novo.

## Evidências e retenção

| Modo     | Captura                                                        |
| -------- | -------------------------------------------------------------- |
| economic | JSON e logs sanitizados; sem vídeo/screenshot/trace            |
| standard | Vídeo, screenshot e trace retidos em falhas; sem HTML          |
| complete | Captura de sucesso e falha; relatório HTML completo            |
| debug    | Complete com logs/steps sanitizados; sem coleta de credenciais |

Artifacts por tentativa: `qa-result-aN` (90 dias), `qa-failures-aN` (15), `qa-success-aN` (3), `qa-report-aN` (15). Variables `QA_RETENTION_RESULT`, `QA_RETENTION_FAILURES`, `QA_RETENTION_SUCCESS`, `QA_RETENTION_REPORT` ajustam entre 1 e 90 dias; a política do repositório pode impor limite menor e causar falha explícita de upload. Consulte `expires_at` para retenção efetiva. Budgets padrão: 50 MiB por arquivo, 100 MiB por execução, redutíveis pelas Variables `QA_MAX_FILE_MB` e `QA_MAX_RUN_MB`; omissões constam no manifest. HTML completo pode duplicar anexos, somente mediante escolha de complete/debug.

Abra a tentativa no painel, carregue o artifact ou use **Abrir no GitHub → baixar ZIP → Importar ZIP**. O ZIP não é enviado a um servidor. Preview de PNG, WebM e logs; trace via download e `pnpm exec playwright show-trace arquivo.zip`. Relatórios HTML nunca são executados no origin do painel: baixe, descompacte e use show-report. CORS de storage pode bloquear download direto; o fallback de importação é obrigatório. Importar rejeita outro run/attempt, traversal, symlinks, duplicatas, tamanho/assinatura incorretos e bombas de descompressão.

Os resumos completos em `qa-data` sobrevivem à expiração de artifacts. Os índices usam projeções leves; meses maiores têm páginas, sem perder tentativas. As métricas mostradas no histórico usam os casos da página e o denominador explícito. Estado do workflow e resultado de testes são fontes diferentes. Não há percentual fictício; progresso detalhado remoto permanece desligado para manter isolamento de credenciais. Jobs/steps nativos são consultados em intervalos de 12 segundos, sem polling em segundo plano ou offline.

## Adicionar um teste

Crie `packages/automation/tests/<sistema>/<nome>.spec.ts` com exatamente uma tag `@id-slug-unico`, independente do título/arquivo. Tags e annotations description entram automaticamente no catálogo. Não repita IDs em parametrizações; aparições do mesmo caso entre projetos são agrupadas. Ambientes e projects são allowlists em código. Use annotations `system`, `suite` e `environments` (slugs separados por vírgula), além de `description`; o reporter lê os valores reais. Para outro alvo, acrescente ambiente allowlisted no contrato/config e atualize os choices do workflow em commit revisado. Não edite o frontend para cadastrar casos.

Use locators acessíveis ou data-testid observados, `test.step` e asserts reais; não altere a resposta do alvo para fabricar sucesso. Fixtures do pipeline estão isoladas em `fixtures/`. Execute `pnpm qa:catalog`, `pnpm verify` e publique o catálogo após commit/push. Veja [locators Natura](docs/natura-smoke-tests.md).

## Operação e limites

[Manual de operação](docs/operations.md) cobre Actions, Pages, catálogo stale, artifact/CORS, publicação, reconciliação, alterações de DOM e consumo. [Arquitetura](docs/architecture.md) documenta contratos e armazenamento; [segurança](docs/security.md), o modelo de confiança. Nenhum cron Natura foi habilitado. Nenhuma cobrança ou política organizacional foi alterada.

GitHub é a única infraestrutura e mantém limites de storage, retenção, API e execução. Use artifacts econômicos e execuções manuais limitadas; compare consumo no Billing do owner. Esta aplicação não calcula fatura real. Confira [GitHub Status](https://www.githubstatus.com/) antes de diagnosticar jobs parados como defeito do projeto.

## Contribuir e consultar a validação

A main é protegida com PR e check `verify`, sem aprovação externa obrigatória, force push ou deleção. Use branch/PR e só publique catálogo remoto depois do merge/checkout limpo da branch padrão. Os três casos Natura têm aprovação local e em Actions; consulte [resultados e URLs](docs/validation-report.md).

Filtros de Execuções são aplicados à página atual; ambiente vem dos resumos recentes e pode estar desconhecido enquanto o resultado não existe. Histórico é paginado por mês/tamanho e as métricas informam seu denominador por página.
