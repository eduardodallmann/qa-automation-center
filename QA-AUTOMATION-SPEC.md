# QA Automation Center — Especificação de implementação (SDD)

## Revisão autorizada em 03/12/2026 — evidências sem importação manual

Remover a importação manual de ZIP do painel, suas instruções e controles. Essa solicitação substitui o fallback obrigatório de importação na especificação original abaixo. Manter o carregamento automático dos artifacts pelas abas, as validações internas dos pacotes e os downloads de trace/relatório. Se o download falhar, oferecer nova tentativa ou acesso à execução no GitHub. Não criar suites de testes do próprio projeto.

## Revisão de escopo autorizada em 02/12/2026

Esta revisão prevalece sobre os requisitos originais abaixo que entrarem em conflito:

- Infraestrutura exclusivamente GitHub, sem serviço externo.
- O usuário cadastrou `QA_DASHBOARD_TOKEN` nos secrets do environment `github-pages` e autorizou sua inclusão no build público. O painel publicado conecta automaticamente com esse PAT compartilhado, limitado ao repositório, Contents leitura e Actions escrita. Isso torna o token acessível no JavaScript; Environment secrets não o mantêm privado depois de incluído no site. Não tentar contornar detecção de credenciais ou garantir ausência de revogação.
- Builds sem token mantêm a conexão manual para desenvolvimento local. O PAT autenticado no CLI nunca é transferido ao navegador.
- Remover todos os testes do próprio projeto: unitários, E2E do painel, fixtures de pipeline e ferramentas/dependências exclusivas dessas suites. Manter apenas os testes de negócio que o dashboard executa, inicialmente os três casos Natura.
- CI e deploy verificam lint, tipos, build e configurações; não executam os testes de negócio. Não recriar suites internas para satisfazer os critérios originais de qualidade.

O restante do documento registra a especificação original. Comandos e critérios operacionais atuais estão no README, AGENTS.md e docs/implementation-status.md.

**Status:** especificação para implementação integral pelo Codex  
**Idioma da interface e documentação:** português do Brasil  
**Infraestrutura permitida:** exclusivamente GitHub (Git, GitHub Actions, GitHub Pages, REST API, Actions Artifacts, Secrets e Variables).  
**Referência técnica verificada:** 02/12/2026.  
**Projeto sugerido:** `qa-automation-center` (adapte ao nome do repositório existente).

## 0. Instruções ao agente implementador

Você é responsável por implementar, testar, documentar e, quando autorizado pelo contexto do workspace, publicar uma plataforma funcional de automação de QA. Este arquivo é a fonte de requisitos, não apenas uma sugestão de arquitetura. Não entregue somente exemplos de código ou um protótipo visual.

1. Inspecione o workspace, `AGENTS.md`, estado do Git, remotes, ferramentas disponíveis e permissões. Preserve código e alterações não relacionadas existentes. Em projeto vazio, inicialize a estrutura proposta.
2. Use o GitHub CLI (`gh`), já disponível na máquina do solicitante, para consultar e configurar recursos do GitHub e executar verificações reais. Não solicite credenciais que já estejam acessíveis ao CLI; nunca imprima tokens. Verifique conectividade e autenticação primeiro.
3. Crie `docs/implementation-plan.md`, com tarefas pequenas, dependências, critérios de aceite, arquivos afetados e ordem de execução; e `docs/implementation-status.md`, com progresso, resultados de validação, pendências e decisões. Atualize-os ao terminar cada fase. Se interrompido, retome pela primeira tarefa não concluída, sem recomeçar tudo.
4. Execute as fases em ordem. Ao finalizar uma fase, rode os quality gates aplicáveis, corrija defeitos e registre resultados reais. Faça commits pequenos quando o fluxo Git permitir; não faça force push, não apague branches/remotes e não sobrescreva trabalho alheio.
5. Priorize implementação real e integração vertical. Dados mockados só são permitidos em testes, fixtures e modo demo explicitamente identificado; nunca apresente mock como dado real.
6. Quando uma premissa técnica for incompatível com a realidade (plano, CORS, site externo, API, políticas), use a alternativa prevista nesta especificação. Registre a evidência e a limitação; não invente sucesso. Não contorne mecanismos de proteção do GitHub ou do site testado.
7. Não crie recursos públicos com código, configurações ou evidências privados. Não habilite faturamento, não altere políticas organizacionais e não execute operações destrutivas sem autorização explícita. Um novo repositório de execução deve ser privado por padrão. Se a identidade do repositório não for clara, conclua o trabalho local e documente os comandos de provisionamento que dependem de confirmação.
8. Não adicione infraestrutura externa como solução silenciosa. Dependências npm e actions de terceiros são aceitáveis quando justificadas, verificadas e fixadas; não são autorização para serviços hospedados adicionais.
9. Ao final, entregue código funcional, lockfile, documentação, testes, workflows e relatório de validação. Separe o que foi validado localmente, no GitHub e no navegador do que ainda depende de permissão ou configuração do usuário.

## 1. Objetivo e escopo

Construir um painel web estático e responsivo que permita uma equipe interna descobrir testes Playwright versionados no GitHub, executar testes individualmente ou em grupos, acompanhar fila e progresso, cancelar/reexecutar execuções, consultar histórico, resultados, logs, vídeos, screenshots e traces, e analisar indicadores de qualidade. A infraestrutura deve continuar funcionando sem um backend próprio ou banco de dados externo.

O projeto deve ser reutilizável para vários sistemas e ambientes. A Natura Brasil é somente o primeiro alvo demonstrativo público. Não acoplar o frontend nem a infraestrutura ao site da Natura.

### 1.1 Requisitos essenciais (MUST)

- SPA publicada no GitHub Pages ou executada localmente durante desenvolvimento.
- Autenticação individual por token GitHub, com leitura/escrita conforme permissões.
- Catálogo automático derivado dos testes reais, sem editar manualmente o frontend para cada novo teste.
- Workflow manual parametrizado por seleção de testes, ambiente, navegador e modo de evidência; lista de execuções reais e atualização automática.
- Progresso nativo do Actions e, quando disponível, progresso detalhado por teste/step do reporter customizado.
- Histórico persistente de resultados resumidos, sem depender de retenção de arquivos binários.
- Visualização integrada de logs, screenshots e vídeos quando o navegador permitir; importação local de ZIP e links nativos como fallback.
- Download de evidências, relatório HTML e traces; expiração automática configurável via Actions Artifacts.
- Três testes Playwright funcionais de exemplo no site público da Natura, limitados a fluxos de leitura, com execução local e via Actions quando autorizado.
- CI com lint, typecheck, testes, build, descoberta de catálogo e validação de workflows.
- Documentação completa de setup, manutenção, segurança, limitações e operação.

### 1.2 Evolução prevista (SHOULD)

Agendamento por workflows versionados, indicadores históricos, identificação de flaky tests, filtros avançados, suporte a outros browsers, exportação de resumo e diagnóstico de consumo de artifacts. Implementar após o fluxo principal; não bloquear MVP por essas funções.

### 1.3 Fora do escopo

Backend próprio, banco externo, Vercel, Firebase, S3, proxy externo, WebSocket, execução de código arbitrário submetido pelo frontend, editor de testes online, autenticação por token compartilhado, gravação de evidências no histórico Git, execução em massa contra sites públicos, checkout/pagamento real e automação de acesso a contas de terceiros.

## 2. Arquitetura e decisões

```mermaid
flowchart TD
  U[Usuário QA] --> UI[React SPA no GitHub Pages]
  UI -->|PAT individual / REST| API[GitHub REST API]
  API --> R[Repositório QA privado]
  API --> A[GitHub Actions: fila e runners]
  A --> PW[Playwright + reporter]
  PW --> ART[Actions Artifacts: evidências com TTL]
  A --> D[Branch qa-data: catálogo e resumos JSON]
  API --> D
  API --> ART
  PW -->|snapshots limitados| D
  CLI[GitHub CLI local] --> API
```

**ADR-001 — UI estática, dados dinâmicos.** Não redeployar Pages a cada teste. O build contém somente o shell e configuração não sensível. Buscar dados no GitHub em tempo de execução. O frontend não executa Playwright.

**ADR-002 — GitHub como plano de controle.** A fonte oficial de estado do workflow é Actions API. A fonte oficial de resultados por teste é o reporter; o estado do workflow não substitui resultados individuais.

**ADR-003 — Separação de armazenamento.** Código/configuração em branch principal; metadados pequenos em `qa-data`; evidências binárias em Actions Artifacts. Nunca usar Git LFS, commits de vídeos ou Pages para evidências.

**ADR-004 — Privacidade e hospedagem.** Repositório de QA privado por padrão. GitHub Pages em repositórios privados requer plano elegível; site privado com controle de acesso exige condições específicas do Enterprise. Mesmo em plano elegível, não presumir que o site está privado. Se o plano Free não permitir Pages no repositório privado, usar um segundo repositório público, `qa-automation-dashboard`, contendo somente o shell sanitizado do dashboard e seu deploy. Nesse modelo, manter o app público como fonte canônica do frontend (ou uma cópia inicial explicitamente revisada), e o motor de testes em repositório privado. Não configurar PAT de deploy cross-repo nem espelhar todo o monorepo automaticamente. O dashboard recebe `owner/repo` em runtime. Se publicação pública do shell não for autorizada, manter execução local e registrar a limitação do plano. Não usar artifício para expor dados privados no Pages.

**ADR-005 — Autenticação pragmática.** Fine-grained PAT individual como MVP. Não simular OAuth server-side nem colocar client secret no navegador. Permissão Actions write implica poderes além de disparar testes; não equivale a RBAC granular. O painel é voltado para colaboradores confiáveis do repositório.

**ADR-006 — Evidências e CORS.** Actions Artifacts são ZIPs com redirecionamento temporário. A API REST suporta CORS, mas não há garantia de que o storage final permita fetch no browser. Provar o fluxo em Pages/localhost com artifact real cedo. Fallback obrigatório: abrir a página da execução autenticada, baixar o ZIP e importá-lo localmente no painel. Não prometer streaming direto de vídeo.

## 3. Stack e estrutura

- Node.js LTS atual suportado pelas actions, pnpm workspaces e lockfile versionado; definir versão de Node e pnpm explicitamente.
- TypeScript strict, ESM quando compatível. React, Vite, React Router (HashRouter para Pages), Tailwind CSS, TanStack Query, Zod, ícones Lucide; biblioteca de gráficos leve se necessário.
- `@playwright/test` para automação; `Vitest` e React Testing Library para testes unitários e de componentes; Playwright + MSW ou interceptação determinística de rede para E2E do painel.
- Cliente GitHub REST tipado (fetch ou Octokit); ZIP via biblioteca mantida com processamento sob demanda, preferencialmente worker para arquivos maiores. Escolher versões estáveis verificadas no momento da implementação, sem `latest` flutuante em CI.
- ESLint, Prettier e CI; actionlint (ou validação equivalente), análise de dependências e secret scanning quando disponível.

```text
qa-automation-center/
├── .github/workflows/
│   ├── ci.yml
│   ├── run-tests.yml
│   ├── generate-catalog.yml
│   ├── deploy-dashboard.yml
│   └── reconcile-history.yml
├── apps/dashboard/
│   ├── src/{app,features,components,lib,styles}/
│   ├── tests/
│   ├── vite.config.ts
│   └── package.json
├── packages/automation/
│   ├── tests/natura/{home,search,product-details}.spec.ts
│   ├── pages/natura/
│   ├── fixtures/
│   ├── reporters/{catalog,results,progress}.ts
│   ├── scripts/{discover,run-selection,finalize}.ts
│   ├── environments.ts
│   ├── playwright.config.ts
│   └── package.json
├── packages/shared/
│   └── src/{contracts,validation,status,constants}.ts
├── scripts/{bootstrap-data,publish-data,reconcile,verify}.ts
├── docs/{implementation-plan,implementation-status,architecture,operations,security}.md
├── .gitignore
├── .env.example
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

Estrutura lógica, ajuste conforme convenções reais. Não criar pastas vazias somente para cumprir desenho. No modo de dois repositórios, extraia a SPA com os contratos necessários, mantenha versão do schema compatível e CI independente. Nenhuma dependência do build público pode exigir token privado ou baixar arquivos privados.

## 4. Contratos e modelo de dados

Definir tipos TypeScript e schemas Zod compartilhados, com `schemaVersion: 1`, validação na leitura e escrita, timestamps UTC ISO 8601, duração em ms e IDs tratados como strings no domínio (converter IDs numéricos do GitHub de maneira segura). Nunca depender de índice da lista ou título para identificar teste. Alterações incompatíveis exigem versionamento e mensagem de incompatibilidade no dashboard.

### 4.1 Catálogo

Gerar a partir de `playwright test --list` com reporter customizado, usando `suite.allTests()` e metadata real; não parsear saída humana do CLI. Atribuir a cada caso uma tag técnica explícita única no código (ex.: `@id-natura-home`), validada por CI, independente de renomear arquivo/título. Duplicidade entre casos distintos é erro; aparições do mesmo caso em projetos de browser são agrupadas. Evitar testes parametrizados com o mesmo ID. Cada entrada informa projetos suportados e ambientes. Exemplo de formato, não dados fixos de produção:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-02T17:00:00Z",
  "sourceSha": "<commit-sha>",
  "tests": [
    {
      "id": "natura-home",
      "title": "Página inicial está acessível",
      "description": "Valida navegação e busca disponíveis",
      "system": "natura",
      "suite": "smoke",
      "file": "tests/natura/home.spec.ts",
      "tags": ["smoke", "public-site"],
      "environments": ["natura-public"],
      "projects": ["chromium"]
    }
  ]
}
```

O catálogo remoto deve apontar para commit específico e só ser atualizado após descoberta e validação bem-sucedidas. O dashboard verifica SHA contra o alvo de execução (ou o backend workflow revalida e rejeita seleção desatualizada). O workflow redescobre os testes no checkout efetivo. O catálogo não inclui secrets, URLs privadas sensíveis ou valores de fixtures protegidas. A descoberta não deve fazer requisições ao site alvo.

### 4.2 Solicitação de execução

`RunRequest`:

- `requestId`: UUID gerado no browser ou CLI; correlaciona um dispatch sem resposta com o run real. Não é garantia de idempotência do GitHub.
- `selectionType`: `test | suite | all | tag`.
- `selectionValue`: identificador, suite, tag ou string vazia para `all`.
- `environment`: slug permitido (inicial `natura-public`).
- `browser`: `chromium` inicialmente; demais apenas se configurados e instalados.
- `evidenceMode`: `economic | standard | complete | debug` (default `standard`).
- `catalogSha`: SHA conhecido, opcional somente para chamadas manuais CLI documentadas.

Todos inputs de `workflow_dispatch` são strings ou choices. Use um ref de execução confiável (branch default protegida), não aceite ref arbitrário no painel. Valide tamanho, formato, catálogo, ambiente e projeto antes de executar. Nunca interprete input como caminho, comando shell, regex arbitrária, URL ou código. Passe entradas por variáveis de ambiente e use `spawn` com argumentos e `shell: false`; construa a seleção a partir de IDs internos validados, regex escapada/ancorada com delimitadores ou mecanismo equivalente. Zero testes selecionados deve falhar, nunca executar tudo por acidente. Limite seleção a casos pertencentes ao ambiente escolhido.

### 4.3 Progresso e resumo

Chave única: `${runId}-${runAttempt}`. Identificar casos por `testId + project`, e tentativas por `retry`; jamais sobrescrever tentativas anteriores. O GitHub mantém o mesmo run ID em reruns e incrementa `run_attempt`.

`ProgressSnapshot` contém `schemaVersion`, `runId`, `runAttempt`, `requestId`, `sequence` monotônica, `updatedAt`, `total`, `counts` (pending/running/passed/failed/skipped, sem contagem dupla), e `activeTests` (ID, projeto, retry, step sanitizado, início). Não publicar stdout integral, URL com query sensível ou dados pessoais em snapshots.

`RunSummary` contém `schemaVersion`, `runId`, `runAttempt`, `requestId`, `sourceSha`, seleção, ambiente, browser, modo de evidência, `startedAt`, `finishedAt`, `durationMs`, `actor` quando disponível, `outcome` (`passed|failed|flaky|cancelled|timed_out|infrastructure_error|unknown`), contagens agregadas e lista `tests` com resultados finais, duração, tentativas, steps, erro sanitizado e referências de evidência (paths relativos e artifact role). Use limite de tamanho para manter resumo compacto; steps completos, stdout e erros extensos pertencem aos artifacts. Campos ausentes por cancelamento/setup devem ser explicitamente desconhecidos, não zero fictício. Diferenciar `skipped`, `interrupted`, `timedOut`, falha esperada e flaky (passou depois de retry); mapear a partir dos estados/outcomes reais do Playwright.

`EvidenceManifest`: versão, runId, attempt, arquivos com `id`, `testId` opcional, projeto/retry, `kind` (`video|screenshot|trace|log|report|json`), `relativePath`, `mimeType`, `sizeBytes`, `artifactRole`. Validar correspondência com arquivo real, nunca armazenar links assinados no Git.

## 5. Persistência no GitHub

### 5.1 Branch `qa-data`

Branch dedicada, inicializada sem arquivos privados de código desnecessários. Preferencialmente orphan branch. Escrevem somente workflows autorizados; usuários do dashboard precisam apenas leitura de Contents. Layout:

```text
catalog/catalog.json
history/2026/12/02/123456789-1.json
progress/123456789-1.json
indexes/2026/12.json
indexes/latest.json
metrics/2026/12.json
```

- `history` imutável por tentativa, exceto reconciliação controlada de resumo parcial para final; publicar idempotentemente. Índices são derivados reconstruíveis; o histórico individual é fonte de verdade.
- `latest.json` limitado às últimas 100 tentativas e ponteiros para índices mensais; paginar por mês para histórico antigo. Métricas derivadas, não armazenar binários.
- Publicar snapshots no máximo a cada 30 s quando houver alteração, com sequência e estado de stale. Proibir commit por step. Progress detalhado pode ser desativado por configuração e degradar para Actions API; no MVP limite a um writer por execução (um job Playwright, sem shards).
- Escritas concorrentes: arquivos exclusivos por run/attempt, conflito de SHA/ref tratado com releitura e retry exponencial limitado; sem force push. Usar Git Data API com atualização não forçada de ref ou Contents API com SHA correto. Índices são atualizados por um reconciliador único ou merge/retry com releitura, nunca read-modify-write cego. Não use grupo global de concurrency como fila confiável: Actions pode substituir execuções pendentes.
- Remover snapshots da árvore atual após finalização ou após reconciliação de runs órfãos; apagar um arquivo em Git NÃO apaga o histórico de commits. Por isso não publicar dados sensíveis nem logs no Git. Não reescrever história automaticamente. Monitorar crescimento da branch; se elevado, reduzir frequência de snapshots ou desligar esse modo.
- Meta inicial: resumo por execução abaixo de 256 KiB, snapshots abaixo de 32 KiB, índices paginados e limitados. Se truncar, incluir flag e referência ao artifact completo. Histórico resumido é permanente por padrão; política de governança futura pode redefinir isso.

### 5.2 Actions Artifacts

Criar artifacts por run/attempt com nomes estáveis, por exemplo `qa-result-a1`, `qa-evidence-a1`, `qa-failures-a1`, `qa-report-a1`, `qa-success-a1`. O run ID já pertence ao namespace de cada execução. Usar upload action oficial compatível com GitHub.com e fixar versão/commit verificado. Artifacts modernos são imutáveis; não tentar append em mesmo nome. Incluir manifest e caminho relativo consistente por ZIP. Upload em falha de teste também; cancelamento/kill/setup podem impedir uploads, portanto tratar ausência corretamente.

| Role | Retenção padrão proposta | Conteúdo |
|---|---:|---|
| result | 90 dias | JSON normalizado, logs resumidos, manifest |
| failures | 15 dias | Vídeos, imagens, traces, logs de falha |
| success | 3 dias | Vídeos e screenshots de sucesso quando solicitados |
| report | 15 dias | Relatório HTML completo com dependências |

Respeitar limite de retenção do repo/organização; clamp configurável e validação explícita. O GitHub expira artifacts automaticamente. Não criar cron de remoção de arquivos binários nem armazenar binários na branch. Logs nativos do workflow têm retenção própria conforme configuração do repositório. O resumo em `qa-data` continua acessível após expiração, e a UI apresenta «Evidência expirada» ou «Não gerada» conforme informação disponível. Não inferir expiração quando o artifact nunca foi criado.

Para não duplicar arquivos pesados, evitar upload redundante de `test-results/` e relatório HTML que já incorpora as mesmas evidências; preferir gerar relatório HTML somente em `complete/debug`, documentar exceções e medir impacto. Se HTML depender de anexos separados, empacotar estrutura completa no mesmo ZIP. Modo standard deve manter evidências de falha acessíveis mesmo sem HTML. Definir orçamento configurável de arquivo/execução; se excedido, preservar resumo, screenshot/trace úteis, indicar evidências omitidas e nunca fingir upload completo.

## 6. GitHub Actions — workflows

### 6.1 Regras comuns

- `permissions: contents: read` por padrão; elevar por job somente onde necessário (`contents: write` para dados, `pages: write` e `id-token: write` para deploy Pages, `actions: read` para reconciliação).
- `GITHUB_TOKEN` efêmero, nunca fornecer ao processo Playwright que visita site externo. Use job separado para persistência final, e credencial de progresso isolada no processo uploader do runner quando habilitada; não exportar token para subprocessos do navegador ou test runner. `checkout` com `persist-credentials: false` quando não houver necessidade de push.
- Usar runner Linux hospedado padrão, timeout explícito, pnpm install frozen lockfile, browser install com dependências (somente escolhido). Cache package manager quando útil, não salvar secrets em caches. Não confiar em código de PR não revisado para jobs com write/secrets. Não usar `pull_request_target` para executar código de fork.
- Fixar actions confiáveis em SHA completo com comentário da versão quando viável, configurar atualização por Dependabot. Não instalar ferramentas de fontes não verificadas.
- Testes públicos externos nunca são executados automaticamente em cada push/PR; CI usa fixtures locais. Cron da Natura desligado por padrão. Não habilitar retries agressivos nem muitos workers.

### 6.2 `run-tests.yml`

Nome: `QA / Run tests`. Trigger obrigatório `workflow_dispatch`. Exemplo de contrato (ajustar sintaxe e completar implementação):

```yaml
name: QA / Run tests
run-name: QA ${{ inputs.request_id }}
on:
  workflow_dispatch:
    inputs:
      request_id:
        description: Identificador de correlação (UUID)
        required: true
        type: string
      selection_type:
        required: true
        default: all
        type: choice
        options: [test, suite, all, tag]
      selection_value:
        required: false
        type: string
        default: ''
      environment:
        required: true
        type: choice
        options: [natura-public]
      browser:
        required: true
        type: choice
        options: [chromium]
      evidence_mode:
        required: true
        default: standard
        type: choice
        options: [economic, standard, complete, debug]
      catalog_sha:
        required: false
        type: string
permissions:
  contents: read
```

Fluxo a implementar:

1. Validar inputs, source SHA e catálogo no checkout da execução. Gerar manifest inicial de seleção. Rejeitar input inválido sem executar alvo. Configurar ambiente a partir de allowlist no código, jamais URL fornecida livremente pelo frontend.
2. Instalar dependências e browser, inicializar reporter(s), preparar diretório único de saída. Para Natura usar um worker e limite de tempo total (10–15 min).
3. Executar Playwright por script Node. Capturar exit code, sem `|| true` como resultado final. O step pode usar `continue-on-error` exclusivamente para permitir coleta e publicação posterior; preservar `steps.<id>.outcome` e marcar falha ao final. Não converter testes falhos em sucesso do workflow.
4. Gerar resultados normalizados, manifest, evidências classificadas e logs sanitizados em steps condicionados a `always()` quando apropriado. Registrar erros de setup separadamente. Publicar artifacts com retenção por role; upload vazio deve ser esperado apenas para roles opcionais.
5. Job de finalização com `if: always()` e `needs` explícitos, sem checkout/execução de código não confiável; baixar resultado mínimo do job de teste, gerar resumo e persistir em `qa-data`. Usar write somente nesse job. Se a persistência falhar, deixar artifact e status de erro/aviso explícitos; reconciliador pode recuperar.
6. Escrever `GITHUB_STEP_SUMMARY` com contagens, status e links seguros. Distinguir falha de teste, falha de setup e falha de publicação.
7. Permitir cancelamento pelo endpoint Actions. Não garantir execução de steps de finalização em cancelamento; reconciliador cobre lacunas. Rerun nativo cria nova tentativa; execução de seleção de falhas cria novo dispatch, preservando vínculo com tentativa original quando possível.

Para progresso detalhado, o reporter grava snapshots localmente por troca atômica de arquivo. Um processo Node uploader separado lê snapshots válidos, publica no máximo a cada 30 s, trata conflito/limite e para com o processo principal. Pode rodar em job de execução com `contents: write` apenas quando essa funcionalidade for habilitada, mas o token deve ser limitado ao uploader e o subprocesso de testes deve receber ambiente sanitizado. Caso não seja possível assegurar isolamento e menor privilégio, desligar progresso remoto detalhado, registrar decisão e manter status nativo; nunca expor a credencial a testes ou conteúdo do site. Falha do uploader não deve alterar resultado de testes.

### 6.3 Outros workflows

- `ci.yml`: em push/PR, lint, format check, typecheck, unitários, E2E do dashboard com dados mockados, build, schema/catálogo, actionlint. Sem secrets de QA, sem Natura. Validar descoberta de todos os IDs e ausência de dados privados no bundle público.
- `generate-catalog.yml`: em push confiável na branch padrão quando testes/config/contratos mudarem e `workflow_dispatch`. Gerar e validar catálogo, publicar na branch `qa-data` com source SHA. Não gerar loop de workflow por commit de dados. Evitar confiar em dispatch de outro workflow via `GITHUB_TOKEN` para encadear eventos; manter dependências explícitas ou gatilhos suportados.
- `deploy-dashboard.yml`: push branch principal quando UI/contratos mudarem + manual. CI prévio no próprio workflow ou dependência explícita; usar configure-pages, upload-pages-artifact e deploy-pages oficiais, `github-pages` environment e permissions específicas. Configurar `base` do Vite para `/nome-do-repo/` ou `/` em site de usuário/custom domain. HashRouter e refresh de rota devem funcionar. Nunca ler/publicar `qa-data`, artifacts ou `.env` no build.
- `reconcile-history.yml`: manual e schedule diário moderado (habilitar apenas após verificar custos e permissão). Consultar runs recentes e tentativas; reparar resumos ausentes usando artifacts quando disponíveis, ou resumo parcial claramente marcado com status GitHub; limpar snapshots órfãos e reconstruir índices. Checkpoint e paginação; não varrer todo histórico diariamente. Não executar testes nesse workflow.
- Agendamento de testes (fase posterior): usar workflows declarativos versionados com schedule e inputs fixos, reusando workflow com `workflow_call` ou script comum; não fingir que cron dinâmico é nativo. O painel pode mostrar agendamentos e links para configuração versionada. CRUD de cron pelo painel fora do MVP (exigiria escrita de workflows). Agendamentos sujeitos a atraso e políticas do GitHub. Natura sem agendamento por padrão.

## 7. Integração GitHub REST

Implementar `GitHubClient` único e tipado, API base fixa `https://api.github.com`, `Accept: application/vnd.github+json`, `Authorization: Bearer <token>` e `X-GitHub-Api-Version: 2026-03-10` (verificar suporte real no ambiente). Owner/repo validados e URL encoded. Nunca aceitar URL base arbitrária. Não adicionar Authorization a outro host, não seguir links de navegação arbitrários com token. Use `credentials: omit`, `AbortController`, timeout, cache por repo/identidade, sanitização de erros, paginação via `Link` validado e cabeçalhos de rate limit. Não registrar headers de autenticação. Não cachear dados privados em service worker/IndexedDB.

| Operação | Endpoint relativo a `/repos/{owner}/{repo}` |
|---|---|
| Validar repo/permissões | `GET /` (repo) e `GET /user` fora do prefixo |
| Ler catálogo/histórico | `GET /contents/{path}?ref=qa-data` |
| Disparar | `POST /actions/workflows/run-tests.yml/dispatches` |
| Listar runs QA | `GET /actions/workflows/run-tests.yml/runs` |
| Detalhe | `GET /actions/runs/{id}` |
| Tentativa específica | `GET /actions/runs/{id}/attempts/{attempt}` |
| Jobs da tentativa | `GET /actions/runs/{id}/attempts/{attempt}/jobs` |
| Cancelar | `POST /actions/runs/{id}/cancel` |
| Rerun completo | `POST /actions/runs/{id}/rerun` |
| Rerun jobs falhos | `POST /actions/runs/{id}/rerun-failed-jobs` (não equivale a casos Playwright individuais) |
| Artifacts do run | `GET /actions/runs/{id}/artifacts` |
| Download ZIP | `GET /actions/artifacts/{artifact_id}/zip` |
| Logs de run/job | `GET /actions/runs/{id}/logs`, `GET /actions/jobs/{job_id}/logs` |

O endpoint de repo é exatamente `GET /repos/{owner}/{repo}` sem slash adicional. `GET /user` é global. A API atual de dispatch documenta resposta HTTP 200 com `workflow_run_id`, `run_url`, `html_url`. Exemplo de body:

```json
{
  "ref": "main",
  "inputs": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "selection_type": "test",
    "selection_value": "natura-home",
    "environment": "natura-public",
    "browser": "chromium",
    "evidence_mode": "standard",
    "catalog_sha": "<sha>"
  }
}
```

Tratar 204 sem body para versões/ambientes legados; não chamar `response.json()` incondicionalmente. Correlacionar via UUID no `display_title`/run-name e janela temporal; mostrar «solicitação enviada, aguardando confirmação». Se POST tiver timeout/resultado ambíguo, procurar o UUID antes de qualquer novo dispatch; não fazer retry automático de mutações. UUID não evita duplicidade por si só. Desabilitar duplo clique, mostrar confirmação para suite/all, e não depender de ordenação para encontrar execução.

Leituras: retry exponencial limitado com jitter para 5xx/erros transitórios; respeitar `Retry-After`, `X-RateLimit-Remaining/Reset` e secondary rate limit. 401 pede reconexão; 403 explica política/permissão ou rate limit; 404 pode ser repo privado inacessível; 409/422 tratar inputs/conflitos; 410 artifact expirado. Não transformar falha de rede em lista vazia.

Polling: runs ativos 10–15 s, progresso detalhado 30 s, catálogo/histórico sob demanda ou a cada 60–120 s; parar/pausar quando aba invisível, offline ou sessão encerrada, deduplicar queries. Não consultar cada run histórico repetidamente; paginação default 25. Mostrar última atualização e botão atualizar. Contagem exata de steps não está disponível pela API nativa; se sem snapshot, mostrar status e jobs, sem barra percentual fictícia.

## 8. Autenticação e segurança do dashboard

Tela inicial de conexão: owner, repository e PAT individual (campo password), opção de testar conexão, link para criar fine-grained PAT e instruções de configuração. Identificar usuário pelo `/user`; validar repo e workflow; não afirmar que uma leitura bem-sucedida prova permissão de escrita. Permissões recomendadas: Metadata read (implícita), Contents read, Actions read para consulta ou read/write para operadores. Tokens podem exigir aprovação da organização/SSO e estar sujeitos a restrições. Não exigir acesso admin no token do painel. Documentar que token com Actions write pode também cancelar, reexecutar e gerenciar recursos de Actions conforme acesso; UI não é barreira de autorização.

- Token somente em memória por padrão; opcional «manter nesta aba» em `sessionStorage`, com aviso sobre XSS. Não usar `localStorage` para tokens; preferências não sensíveis podem ser armazenadas localmente.
- Logout revoga apenas sessão local, não o PAT no GitHub; limpar estado, query cache, dados carregados, ZIPs, Blob URLs, polling e sessionStorage. Mudança de repo/identidade também limpa cache anterior. Não armazenar token em query key, URL, analytics ou telemetria. Não copiar credencial do `gh` para o frontend.
- Sem scripts de terceiros, fontes remotas, analytics ou iframes remotos desnecessários; CSP restritiva compatível com Pages, sem unsafe-eval, validar `connect-src` para GitHub e destinos de artifact realmente necessários, `img-src`/`media-src` para blobs locais, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`. Se precisar de inline style para UI, documentar a exceção. Meta CSP em Pages não suporta todas as diretivas de header; não afirmar proteção que não existe.
- Renderizar logs/erros como texto (não HTML). Não executar HTML de relatórios importados no mesmo origin do painel. Abrir relatório HTML somente via download e instruções `playwright show-report` local; trace pode ser baixado e aberto com `playwright show-trace`, ou opcionalmente em visualizador oficial se usuário autorizar e política de dados permitir. Não enviar arquivo privado automaticamente a outro serviço.
- Validação estrita de todos dados remotos, links externos somente HTTPS para hosts permitidos, `rel="noopener noreferrer"`, sem enviar token em links. Proteger ZIP contra traversal, symlinks, entradas duplicadas, arquivos excessivos, descompressão explosiva, MIME inconsistente e conteúdo ativo (HTML/SVG não confiável); impor limites configuráveis e abortar processamento. Não confiar no tamanho declarado pelo ZIP sozinho. Usar somente tipos passivos permitidos em preview e checar bytes/signatura quando aplicável.
- Secrets de automações futuras em GitHub Secrets/Environments, nunca em inputs, catálogo, histórico, `.env` versionado ou artifacts de storage state. Vídeos/traces podem capturar dados de teste e headers; usar contas/dados sintéticos autorizados, ambientes adequados, minimizar evidências e revisar sensibilidade. Sanitização de texto não torna vídeo ou trace automaticamente seguro.
- No caso Natura, não usar credenciais, dados pessoais, endereço, CEP real de usuário, login, checkout, pagamento, serviços internos ou APIs privadas. Não enviar mensagens/formulários nem efetuar ações que alterem estado comercial.

## 9. UX e funcionalidades do frontend

Design de produto interno profissional, responsivo, em pt-BR. Priorizar clareza operacional, acessibilidade WCAG AA, teclado, foco, estados de carregamento, erro, vazio, stale e desconectado. Usar layout integrado, sidebar desktop e navegação adaptativa mobile, tabelas legíveis, filtros e indicadores de status com ícone/texto (não somente cor). Não usar números aleatórios em produção.

| Rota (hash) | Conteúdo e comportamento |
|---|---|
| `/connect` | Form de repo/PAT, validação, instruções de permissão, estado conectado/erro |
| `/` | KPIs reais, execuções ativas, resultados recentes, falhas recorrentes e ações rápidas |
| `/tests` | Catálogo pesquisável, agrupamento por sistema/suite, filtros por tags, browser e ambiente, seleção, botão Executar por item ou grupo |
| `/runs` | Lista paginada, filtros por status/período/ambiente, fila, execução em curso, ator, duração, links e cancelamento |
| `/runs/:id/:attempt` | Detalhes do workflow e testes, timeline/steps, tentativas, erro, evidências e ações |
| `/history` | Histórico independente da retenção, índices mensais, taxa de aprovação e duração, filtros |
| `/schedules` | Agendamentos versionados e links para configuração (fase de evolução) |
| `/settings` | Conexão, perfil, preferências de polling e retenção, modo de captura default, logout, limitações |

### 9.1 Disparar execução

Dialog com seleção, ambiente, browser, modo de captura, contagem prevista, breve explicação do custo e botão confirmar. Opções incompatíveis desabilitadas. Se catálogo estiver stale, orientar atualização ou deixar workflow rejeitar de forma explícita. Mostrar novo run imediatamente após retorno de ID, ou estado temporário com requestId enquanto reconcilia. Não mostrar sucesso antes do GitHub confirmar criação. Permitir novo dispatch quando anterior não bloquear por regra de segurança; cancelar com confirmação e manter «cancelamento solicitado» até atualização da API. Não oferecer rerun de tentativa em andamento.

### 9.2 Status e progresso

Mapear statuses GitHub (`queued`, `requested`, `waiting`, `pending`, `in_progress`, `completed` e outros) sem perder valor original; mapear conclusions (`success`, `failure`, `cancelled`, `timed_out`, `skipped`, `neutral`, `action_required`, etc.) com fallback desconhecido. Se workflow concluiu mas resumo ainda não apareceu, exibir «finalizado, aguardando publicação do resultado»; após janela de tolerância, estado explícito de resumo indisponível. Distinguir workflow verde de todos testes passaram quando há flaky/skip.

Mostrar tempo decorrido, etapa atual do job, usuário e link para GitHub. Quando houver snapshot recente, apresentar contagem de casos concluídos/total e casos ativos; se snapshot estiver antigo (> 90 s, configurável), marcar desatualizado. O snapshot não pode sobrepor conclusão mais recente do GitHub. Não calcular percentual arbitrário a partir do tempo.

### 9.3 Resultados e evidências

Detalhe por tentativa, agrupamento por teste e browser, tentativas de retry expansíveis. Abas Resumo, Steps, Logs, Screenshots, Vídeos e Trace. Exibir duração, mensagem de erro sanitizada, expected/actual quando disponível, link da execução e status de disponibilidade dos artifacts.

Fluxo de carregamento:

1. Carregar resumo leve pela Contents API (`qa-data`) e artifacts da execução por REST, filtrados por attempt/role. Não baixar vídeos da lista geral.
2. Ao abrir uma evidência, procurar artifact correto e testar download autenticado no browser com fetch e redirect normal (não reenviar Authorization ao destino externo). Validar tamanho máximo antes e durante leitura, cancelar ao sair da tela. Não gravar URL temporária no cache persistente.
3. Se fetch permitido, descompactar ZIP de forma limitada, validar manifest e caminhos, criar Blob URLs para imagens/vídeos (WebM/MP4 suportados conforme browser), exibir `<video controls preload="metadata">` sem autoplay, screenshot com zoom e logs textuais pesquisáveis. Liberar Blob URLs no unmount/logout/troca de arquivo.
4. Se CORS bloquear, mostrar instrução clara, botão «Abrir execução no GitHub» para baixar artifact e botão «Importar ZIP neste dispositivo». Importação usa File API e o mesmo parser; não faz upload a servidor. Conferir runId/attempt no manifest e informar divergência. Se ZIP inválido, rejeitar; não associar resultados de outro run silenciosamente.
5. Se arquivo expirado ou não gerado, exibir motivo conhecido, data de expiração quando disponível e manter resumo. Caso browser não suporte o codec, permitir download/importação e orientar abertura local.
6. Para HTML report, oferecer download com instrução `pnpm exec playwright show-report <pasta>`; para trace, `pnpm exec playwright show-trace <arquivo.zip>`. Não injetar HTML/JS de artifact no domínio do app. Logs nativos do GitHub: link e opção de leitura quando API/CORS permitirem, não prometer streaming live.

O fallback de importação local é parte obrigatória do produto, não uma TODO. Considerar o fluxo completo aceito somente se preview com ZIP real funcionar pelo menos nesse modo. A validação de fetch direto deve ser registrada em `docs/operations.md` com browser, origem, data e comportamento; nunca desabilitar segurança do browser nem usar proxy externo para forçar aprovação.

### 9.4 Métricas e histórico

KPIs com período e denominador explícito: runs totais, ativos, testes executados, taxa de aprovação e flaky. Definir taxa de aprovação por casos finais conclusivos (passed + flaky / passed + flaky + failed + timedOut, com regras de expected failure documentadas), excluindo skipped, interrupted e infraestrutura desconhecida; exibir flaky separadamente. Se denominador zero, mostrar N/D. Não confundir número de tentativas com número de casos. Gráfico de tendência por dia, top falhas por frequência e duração mediana; apresentar lacunas e fonte. Usar resumo persistente, não depender da disponibilidade de vídeo. Filtros e timezone local para exibição, timestamps UTC para armazenamento.

## 10. Motor Playwright

- `testDir` isolado para testes de alvo; suite E2E do próprio painel separada por config/projeto para nunca entrar no catálogo QA.
- Ambientes configurados por slug allowlisted. Inicialmente `natura-public` com `baseURL: https://www.natura.com.br/`. Validar seleção antes de abrir browser. Não oferecer URL livre. Suporte futuro a staging/production somente por código revisado/config permitida.
- Browser inicial Chromium headless, desktop viewport consistente (ex.: 1440x900), locale `pt-BR`, contexto isolado por teste, timeout de teste 60 s, assertion timeout 10–15 s, navegação até DOMContentLoaded ou condição específica; não depender de `networkidle` em e-commerce com trackers. Um worker e zero retries por padrão para alvo público; se houver autorização para retry, no máximo um. CI interno com fixtures pode ter política diferente.
- Modo local headed/UI e comandos de debug documentados. Sem waits fixos (`waitForTimeout`) para sincronização; usar locators e web-first assertions. Não mudar teste para aceitar qualquer resultado, não ocultar exceptions, não ignorar falhas de negócio.
- Page Objects ou helpers pequenos para home, busca, produto e overlays; não criar abstração excessiva. Priorizar `getByRole`, `getByLabel`, `getByPlaceholder`, texto e atributos estáveis verificados. Seletores CSS específicos apenas quando necessário. Não depender de classe gerada, `nth-child` arbitrário ou primeiro link sem identificar escopo de produto. `test.step` em português para relatório.
- Logs de console/error/pageerror e requisições relevantes podem ser capturados com limite, filtros e sanitização. Não coletar headers completos, cookies, tokens, payloads, querystrings sensíveis ou tráfego de analytics indiscriminadamente. Falha de recurso de terceiro não significa automaticamente falha do caso.
- Config de evidências derivada de enum validado, sem código injetado. `economic`: video/screenshot/trace off, logs e JSON; `standard`: video retain-on-failure, screenshot only-on-failure, trace retain-on-failure; `complete`: video on, screenshot on, trace on ou policy documentada, HTML; `debug`: complete + logs detalhados sanitizados e steps, não logs de credenciais. Screenshots de passos importantes apenas se modo permitir. Encerrar context corretamente para gravar vídeo. Traces podem conter dados privados; não habilitar por padrão para ambientes sensíveis sem política explícita.
- Repórteres: built-in JSON, console list, opcional HTML, e customizado. Implementar `onBegin`, `onTestBegin`, `onStepBegin`, `onStepEnd`, `onTestEnd`, `onStdOut`, `onStdErr`, `onError`, `onEnd` conforme API real. `onTestEnd` coleta attachments reais, tentativa, duração, status; `onEnd` consolida, preserva retries, gera summary/manifest e snapshot final. Não confiar exclusivamente em hooks para cancelamento abrupto; finalize/reconcile cobre ausência de JSON.
- Descoberta de catálogo roda sem browser e sem tocar site público. Seleção por ID/tag interna; confirmar quantidade real de testes selecionados antes de executar. Gerar ID estável por declaração de teste, não por hash de texto volátil.

## 11. Três automações reais de exemplo — Natura Brasil

Site: https://www.natura.com.br/. Em consulta de 02/12/2026, a home expunha um campo de busca com placeholder «o que está buscando hoje?» e navegação para perfumaria, corpo e banho, cabelos etc. O HTML consultado não substitui inspeção de browser; os locators abaixo são orientações, não seletores garantidos. Antes de codificar, abrir o site com Playwright local/headed, verificar DOM real, overlays e acessibilidade. Inspecionar também a execução headless em runner quando autorizado. Registrar escolhas e limitações em `docs/natura-smoke-tests.md`.

São exatamente três casos de negócio catalogados inicialmente. Podem compartilhar helpers, mas devem ser independentes, com contexto limpo e sem dependência de ordem. Não executar em loop, não fazer scraping extensivo, não burlar CAPTCHA, bloqueio de datacenter, rate limit ou mecanismos anti-bot, nem alterar fingerprint para evasão. Executar poucos acessos, manualmente, respeitando autorização e condições de uso do site. Se bloqueado, reportar `infrastructure_error`/bloqueio externo de forma explícita, preservar evidência e não marcar como sucesso. Não usar ambiente corporativo interno nem qualquer credencial real.

### NAT-001 — Página inicial e navegação principal

- ID: `natura-home`; tags: `@id-natura-home`, `@smoke`, `@public-site`; arquivo `home.spec.ts`.
- Objetivo: validar que a loja apresenta as funções principais para um visitante anônimo.
- Passos: (1) abrir home; (2) fechar ou rejeitar overlay de cookies quando presente e necessário, usando controle legítimo do site, sem falhar se não existir; (3) verificar URL HTTPS no domínio esperado e resposta de navegação bem-sucedida; (4) confirmar logo/identidade Natura no header, campo de busca visível e ao menos link/menu de categoria Perfumaria utilizável, com locators verificados e escopo de header/nav.
- Aceite: elementos principais realmente renderizados e visíveis, não apenas HTTP 200. Não validar campanha, banner sazonal, título exato da home ou número de ofertas. Em falha, capturar evidências previstas no modo escolhido.

### NAT-002 — Busca de produtos por linha

- ID: `natura-search`; tags: `@id-natura-search`, `@smoke`, `@public-site`, `@search`; arquivo `search.spec.ts`.
- Objetivo: validar busca pública por um termo estável, inicialmente `Kaiak` (linha observada no menu).
- Passos: (1) abrir home e tratar overlay se necessário; (2) preencher busca visível com `Kaiak`; (3) submeter pelo mecanismo real (Enter ou botão de busca); (4) aguardar estado de resultados, não tempo fixo; (5) verificar contexto de busca (termo visível em título/campo/estado de URL quando efetivamente usado) e pelo menos um card/link de produto coerente com Kaiak dentro da região de resultados.
- Aceite: resultado comercial navegável e relevante, não apenas termo permanecendo no input. Não exigir contagem, preço, ranking, SKU específico nem promoção. Se o termo deixar de retornar produtos legitimamente, reportar falha ou revisar fixture por alteração de catálogo em commit explícito; não trocar termo automaticamente até passar.

### NAT-003 — Abrir detalhes de produto a partir de categoria

- ID: `natura-product-details`; tags: `@id-natura-product-details`, `@smoke`, `@public-site`, `@catalog`; arquivo `product-details.spec.ts`.
- Objetivo: validar a jornada de navegação da categoria até uma página de detalhes de produto, sem modificar carrinho.
- Passos: (1) abrir home; (2) navegar pelo link/menu Perfumaria identificado no header (usar submenu real se for o caminho adequado); (3) confirmar região de listagem e cards de produto válidos; (4) selecionar um card de produto exibido (determinístico: primeiro card válido em região de produtos, excluindo banners; se necessário escolher produto disponível conforme estado visível); (5) guardar nome ou identificador observado antes do clique, abrir detalhe e aguardar conteúdo; (6) verificar nome/identidade coerente com o card, imagem principal visível e informações comerciais reais, por exemplo preço válido ou estado de indisponibilidade explícito; se disponível, verificar botão de compra/carrinho visível e habilitado, sem clicá-lo.
- Aceite: navegação realmente chegou ao detalhe do produto selecionado, não só mudou URL. Não fixar slug, preço, estoque, SKU ou campanha. Se a listagem não contiver produto válido ou detalhe não tiver informações, falhar com diagnóstico. Nenhum item é adicionado ao carrinho e nenhum formulário de compra é enviado.

### 11.4 Convenções de implementação dos exemplos

Exemplo conceitual de declaração (ajustar metadata e locators reais):

```ts
import { test, expect } from '@playwright/test';

test('Página inicial está acessível', {
  tag: ['@id-natura-home', '@smoke', '@public-site'],
  annotation: { type: 'description', description: 'Valida navegação e busca.' },
}, async ({ page }) => {
  await test.step('Abrir página inicial', async () => {
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
  });
  // Implementar tratamento legítimo de overlay e assertions reais de header.
});
```

O trecho não é um teste completo e não deve ser entregue como tal. Todos os três casos precisam de assertions significativas e execução de negócio real. Registrar URL final, seleção, resultado e limitações. Não alterar o site alvo nem interceptar sua resposta para fabricar aprovação. Testes de infraestrutura/contrato podem usar fixture local separada; não contar fixture como teste Natura. Criar adicionalmente fixture determinística de sucesso/falha somente para validar pipeline, artifacts, cancelamento e visualizador sem provocar erros no site público. Não disponibilizar essa fixture no catálogo Natura de produção.

## 12. GitHub CLI — provisionamento e validação real

Usar os comandos abaixo como referência, adaptando ao shell (PowerShell, Bash etc.). Placeholders não são valores reais. Primeiro, operações de leitura:

```bash
node --version
pnpm --version
git status --short
git remote -v
gh --version
gh auth status
gh repo view --json nameWithOwner,defaultBranchRef,visibility,url
```

Não executar `gh auth token` em terminal/log nem copiar autenticação do CLI para SPA. Se não autenticado, documentar `gh auth login` interativo como passo do usuário. Confirmar conta/owner e plano/capacidade do Pages. Se workspace novo, repo inexistente e criação autorizada, inicializar Git, commit e criar repo privado com `gh repo create <owner>/<repo> --private --source=. --remote=origin --push`. Não publicar repo privado como público. Se usar dashboard público separado, confirmar autorização e revisar lista de arquivos/bundle antes de `gh repo create ... --public` exclusivamente para o shell sanitizado.

Bootstrap `qa-data`: implementar script idempotente que verifica ref existente; se ausente, cria branch inicial com catálogo/índice vazios válidos usando Git Data API ou orphan worktree temporário, sem trocar branch de trabalho ou sobrescrever arquivos. Se branch existir, validar schema, não resetar. Documentar permissions e regras de proteção necessárias. Não relaxar branch protection automaticamente.

Configurar Pages com fonte GitHub Actions via Settings ou API (`gh api repos/<owner>/<repo>/pages --method POST -f build_type=workflow` quando aplicável a site ainda não criado; verificar endpoint e resposta antes de mutar, e usar update apropriado se existir). Se 403/422, investigar permissão/plano e não repetir cegamente. Configurar retention dentro de política existente; não habilitar gastos. Não mudar políticas de Actions da organização sem aprovação.

Após push de workflows autorizados, exemplos de verificação:

```bash
gh workflow list -R OWNER/REPO
gh workflow run generate-catalog.yml -R OWNER/REPO --ref main
gh run list -R OWNER/REPO --workflow generate-catalog.yml --limit 5
# Usar UUID novo real, SHA real do catálogo e branch padrão efetiva.
gh workflow run run-tests.yml -R OWNER/REPO --ref main \
  -f request_id=550e8400-e29b-41d4-a716-446655440000 \
  -f selection_type=test -f selection_value=natura-home \
  -f environment=natura-public -f browser=chromium \
  -f evidence_mode=standard -f catalog_sha=SHA_REAL
gh run list -R OWNER/REPO --workflow run-tests.yml --limit 10 \
  --json databaseId,displayTitle,status,conclusion,url
gh run watch RUN_ID -R OWNER/REPO --exit-status
gh run view RUN_ID -R OWNER/REPO --log-failed
gh run download RUN_ID -R OWNER/REPO --dir .local-artifacts/RUN_ID
gh api 'repos/OWNER/REPO/contents/catalog/catalog.json?ref=qa-data'
gh api repos/OWNER/REPO/actions/runs/RUN_ID/artifacts
gh api repos/OWNER/REPO/pages
```

Os IDs/SHA acima são placeholders ou UUID de exemplo: gerar um novo UUID por execução. `gh run download` descompacta artifacts; para validar importação de ZIP, baixar o ZIP original pela interface do GitHub ou endpoint apropriado. Não commitar `.local-artifacts/`. O CLI pode ser usado para validar serviços, mas não prova que CORS no navegador funciona. Validar Pages em browser real. Registrar run IDs/URLs, resultados, artifacts, data e eventuais erros no relatório sem incluir secrets, signed URLs ou logs sensíveis.

## 13. Scripts e experiência local

Padronizar scripts de raiz e documentar os comandos exatos efetivamente implementados:

```bash
pnpm install --frozen-lockfile
pnpm dev                     # Dashboard Vite
pnpm build                   # Build do dashboard
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test                    # Unitários/componentes (offline)
pnpm test:dashboard:e2e       # Fixtures determinísticas, sem Natura
pnpm qa:install               # Instala browser local necessário
pnpm qa:catalog               # Descoberta/validação sem rede alvo
pnpm qa:run -- --test natura-home --environment natura-public --browser chromium --evidence standard
pnpm qa:run -- --suite smoke --environment natura-public --browser chromium --evidence standard
pnpm qa:report                # Abre relatório local se gerado
pnpm verify                   # Quality gates locais offline agregados
```

Adaptar flags/implementação à ferramenta; se usar `pnpm --filter`, manter wrappers de raiz claros. No Windows e Linux, não depender de sintaxe shell incompatível para configurar env; usar scripts Node multiplataforma. `verify` não roda testes reais Natura por padrão. `.gitignore`: node_modules, dist, test-results, playwright-report, .local-artifacts, traces, storage state, logs locais e `.env*` exceto exemplo sanitizado. Usar arquivos de configuração com placeholders; nunca inserir token real em `.env.example`.

## 14. Qualidade, cenários de validação e critérios de aceite

Implementar testes unitários significativos, não apenas snapshots cosméticos. Cobrir normalização de status, schemas, catálogo, seleção segura, dispatch 200/204, timeout ambíguo, retries de leitura, rate limit, paginação, concorrência de publicação, idempotência, retries Playwright, cálculo de métricas, roles/attempts e ZIP manifest. Testar inputs inválidos/injeção (`;`, `$(...)`, regex maliciosa, path traversal, URL arbitrária), ZIP inválido e limite excedido. Não enfraquecer typecheck/lint para aprovar build. Meta sugerida: >= 80% de branches dos módulos críticos (contratos, seleção, API, parser, status), medir e documentar qualquer exceção; cobertura global não substitui testes de integração.

### 14.1 Testes E2E do painel com fixtures controladas

- Login/conexão válida e inválida, permissão insuficiente, repo sem catálogo e logout com limpeza do estado.
- Catálogo aparece, pesquisa/filtros funcionam, executar um teste envia payload correto e leva ao run correto; all/suite exige confirmação.
- Run queued → in_progress → completed, fallback de progresso nativo, snapshot stale, cancelamento solicitado/confirmado, nova tentativa.
- Execução falha com screenshot, vídeo WebM pequeno real de fixture, logs e steps; preview/importação funciona; artefato expirado, CORS simulado, ZIP incorreto e codec não suportado têm estados coerentes.
- Histórico permanece com evidência expirada; métricas sem denominador não mostram valores falsos; 401/403/429/offline com mensagens adequadas.
- Layout desktop e mobile, navegação teclado, deep link HashRouter, reload em Pages base path, foco em dialogs. Sem requisição a site público ou uso de PAT real nos testes do painel.

### 14.2 Aceite end-to-end real (GitHub)

- [ ] Projeto instala com lockfile em checkout limpo; lint/typecheck/test/build aprovados.
- [ ] Repositório e branch `qa-data` corretamente provisionados ou instruções bloqueadas documentadas.
- [ ] Catálogo gerado automaticamente contém exatamente os três IDs Natura iniciais (mais casos futuros revisados); source SHA e filtros corretos.
- [ ] SPA publicada em Pages elegível, ou shell separado autorizado; dados privados não presentes no bundle. Caso Pages bloqueado por plano/permissão, registrar e validar localhost sem alegar deploy.
- [ ] Usuário consegue conectar com PAT de menor privilégio e carregar catálogo real.
- [ ] Disparo real via CLI e, quando possível com PAT fornecido pelo próprio usuário, via dashboard; run ID e status coerentes. Não usar token do CLI no app para simular essa validação.
- [ ] Os três testes Natura foram implementados e tentados localmente e/ou em Actions dentro de limites autorizados; resultados registrados individualmente, incluindo bloqueios do site. Não declarar sucesso para casos não executados.
- [ ] Fixture controlada de falha comprova conclusão failure, artifact com screenshot/vídeo/log/trace conforme modo e resumo publicado; fixture de sucesso comprova modo econômico/padrão.
- [ ] Dashboard consegue exibir mídia de artifact real por download direto ou fallback de importação local; prova de CORS registrada, links nativos funcionam.
- [ ] Retenção dos artifacts conferida pela API (`expires_at` quando disponível); não aguardar dias para teste, simular estado expirado na UI e verificar configuração real do upload. Nenhum binário no Git.
- [ ] Cancelamento e rerun testados em fixture controlada, attempt distinto no histórico; ausência de resumo tratada pelo reconciliador.
- [ ] Duas publicações concorrentes em fixture/teste controlado não perdem dados; sem loops de workflow e sem force push.
- [ ] Documentação reproduzível para configurar token, Pages, Actions, adicionar teste e diagnosticar falhas. Resultados reais identificados sem tokens ou dados privados.

## 15. Plano de implementação incremental (ordem obrigatória)

| Fase | Entrega | Gate de conclusão |
|---|---|---|
| 00 | Inventário de repo, CLI, plano, ADRs e plano de subtarefas | status do workspace e restrições registrados |
| 01 | Workspaces, ferramentas, shared contracts, scripts e CI básico | instalação limpa, lint, types, unitários, build |
| 02 | Playwright, discovery e runner seguro, fixture controlada | catálogo validado, seleção exata, resultado real de fixture |
| 03 | Três casos Natura e helpers, documentação de locators | execução local limitada; resultados reais ou bloqueios registrados |
| 04 | Workflow run-tests, artifacts, bootstrap qa-data, publicação final | dispatch CLI real quando autorizado; retenção/resultado conferidos |
| 05 | Provas de conceito de Pages, token, CORS e ZIP real | ADR atualizado e fallback de importação comprovado; não adiar descoberta de restrições |
| 06 | SPA, conexão, cliente REST e catálogo | teste E2E de conexão/lista + integração leitura real quando possível |
| 07 | Execution Manager e Monitor nativo | seleção, dispatch, polling, cancelamento e rerun |
| 08 | Detalhes, parser, player, screenshots, logs, trace/download | E2E e ZIP real; expiração/erros tratados |
| 09 | Reporter de progresso detalhado e uploader limitado | contagens/retries corretos, sem perda por concorrência; fallback nativo seguro |
| 10 | Histórico, reconciliação, métricas | histórico sobrevive expiração e cancelamento; índices consistentes |
| 11 | Agendamentos declarativos e UX final | cron desativado para Natura, acessibilidade e responsividade |
| 12 | Deploy autorizado, revisão de segurança, validação final e handoff | checklist 14.2, documentação e status honestos |

Cada fase pode ser subdividida. Ao interromper uma sessão, deixar arquivos de status atualizados com a última tarefa concluída, comandos executados, resultados, decisões e próxima tarefa objetiva. Não marcar fase concluída se testes necessários falharem; distinguir `done`, `blocked`, `in_progress`, `not_started`. Bloqueio externo não impede outras tarefas independentes.

## 16. Custos, limites e operação

GitHub é a única infraestrutura, não necessariamente gratuito em qualquer volume. Na documentação consultada em 02/12/2026, plano Free inclui 500 MB de armazenamento de artifacts e US$ 12/mês de computação; Pro 1 GB/US$ 18, Team 2 GB/US$ 18, Enterprise Cloud 50 GB/US$ 300. Verificar política/conta e preços vigentes antes de execução intensiva; storage é medido conforme cobrança do GitHub, não apenas tamanho máximo instantâneo. Runners de repositórios públicos têm regras distintas; não tornar repositório público para evitar custo expondo dados.

Estimativa operacional simples: `runs por dia × minutos de runner × 30` para minutos mensais; `runs por dia × MB por execução × dias de retenção` para estoque em regime estável, somando roles separadamente. Por exemplo, 10 runs/dia com 5 minutos geram ~1.500 min/mês; 15 MB/run por 7 dias ~1,05 GB de estoque. Não apresentar isso como fatura real. Medir instalação, execução, uploads, finalização e workflows auxiliares. Retenção padrão conservadora, modo standard, um worker, sem cron Natura, limite de timeout e tamanho de artifacts. Instruir responsável a configurar orçamento/alertas no GitHub sem habilitar cobrança automaticamente.

Runbooks obrigatórios: conexão 401/403/404; dispatch sem ID; run queued; catálogo stale; Pages não elegível; artifact expirado/CORS; falha de upload/publicação; conflito em qa-data; bloqueio Natura; mudança de DOM; crescimento de Git; consumo de Actions. Incluir comandos `gh` e ações seguras de recuperação. Revisar dependências e permissões periodicamente.

## 17. Definition of Done / entrega final

Entregar código, workflows, lockfile, schemas, testes automatizados, três exemplos Natura, documentação, configuração de deploy e checklist. README deve explicar arquitetura, pré-requisitos, instalação local, como criar token, como provisionar GitHub, como adicionar teste com ID, como rodar pela UI/CLI, modos de evidência, retenção, segurança e limitações. Criar `AGENTS.md` curto apontando para esta especificação e documentos de plano/status, com comandos e regras de qualidade, sem duplicar toda a spec.

Relatório final do agente deve listar: fases concluídas/bloqueadas, arquivos principais, comandos e resultados de testes, run IDs/URLs e Pages URL verificados (quando disponíveis), evidência de CORS/fallback, estado dos três casos Natura, decisões tomadas e passos que dependem do usuário. Não incluir PAT, conteúdo de secrets ou dados sensíveis. Não entregar somente plano: implementar tudo que for possível na sessão e preservar estado para retomada. Nunca declarar que um deploy/teste ocorreu sem resultado real.

## 18. Referências oficiais e pontos a revalidar

- GitHub REST — workflows/dispatch: https://docs.github.com/en/rest/actions/workflows?apiVersion=2026-03-10
- GitHub REST — runs: https://docs.github.com/en/rest/actions/workflow-runs
- GitHub REST — jobs/logs: https://docs.github.com/en/rest/actions/workflow-jobs
- GitHub REST — artifacts: https://docs.github.com/en/rest/actions/artifacts
- GitHub REST — CORS: https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests
- GitHub Actions — retenção e permissões: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- GitHub Pages — criação e elegibilidade: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
- GitHub Pages — workflows: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- GitHub Pages — limites: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- GitHub Actions — cobrança: https://docs.github.com/pt/billing/concepts/product-billing/github-actions
- GitHub CLI: https://cli.github.com/manual/gh ; https://cli.github.com/manual/gh_workflow_run ; https://cli.github.com/manual/gh_run
- Playwright — reporters: https://playwright.dev/docs/test-reporters ; https://playwright.dev/docs/api/class-reporter
- Playwright — configuração de evidências: https://playwright.dev/docs/test-use-options
- Playwright — execução/debug: https://playwright.dev/docs/running-tests
- Site alvo: https://www.natura.com.br/

Revalidar versões estáveis de Node/pnpm/actions/bibliotecas, permissões reais de token, API de dispatch, plano Pages, limites de retenção e comportamento CORS durante implementação. O documento foi criado sem acesso ao repositório ou ao PAT do solicitante e sem execução Playwright; essas validações são tarefas explícitas do Codex no ambiente local/GitHub.
