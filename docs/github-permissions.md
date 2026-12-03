# Permissões do GitHub para uso corporativo

Revisão: **03/12/2026**. Base: os [workflows atuais do projeto](../.github/workflows/). Este guia considera GitHub.com/Enterprise Cloud. O tipo e as políticas do GitHub da companhia ainda precisam ser confirmados; diferenças de Enterprise Server estão descritas ao final.

## 1. Commits na master e na branch de dados

**Não é necessário liberar commits diretos na `master` ou `main`.** O código pode continuar passando por PR, revisões, CODEOWNERS e checks obrigatórios, sem bypass ou force push.

A exceção operacional é a branch **`qa-data`**: o projeto publica catálogo, resumos, índices e métricas por commits automáticos nessa branch, usando a Git Data API. A automação precisa criar e atualizar essa branch sem PR.

Se um ruleset exigir PR para todas as branches, essas gravações serão bloqueadas. A companhia precisará permitir as atualizações da automação especificamente na `qa-data`, ou será necessário adaptar a persistência. Regras de assinatura de commits e outras restrições também precisam ser compatíveis com os commits gerados pela API.

Ter `contents: write` não concede bypass automático de proteções. A branch principal pode continuar protegida, inclusive para administradores. Consulte [proteção de branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

## 2. Recursos e liberações para instalação e operação

| Recurso              | Liberação necessária                                                             | Escopo e observações                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Repositório          | Criar ou utilizar um repositório da companhia                                    | Pode ser privado; não precisa reproduzir a visibilidade pública da POC.                                                    |
| Desenvolvimento      | Acesso `Write` para criar branches, enviar alterações e abrir PRs                | Merge conforme as regras da companhia; sem bypass da branch principal.                                                     |
| Configuração inicial | Um responsável administrativo pelo repositório                                   | Configurar Actions, Pages, environment, secrets e regras. O desenvolvedor não precisa ser owner da organização.            |
| GitHub Pages         | Habilitar publicação por GitHub Actions                                          | Para acesso restrito, solicitar publicação privada; repositório privado sozinho não garante site privado.                  |
| GitHub Actions       | Executar eventos `push`, `pull_request` e `workflow_dispatch`                    | O último é usado pelo painel para iniciar testes sob demanda.                                                              |
| Actions utilizadas   | Aprovar as oito actions da seção 5                                               | Podem ser liberadas individualmente por SHA; não é necessário liberar todo o Marketplace.                                  |
| Runners              | Disponibilizar runner autorizado para o repositório                              | Os workflows atuais usam `ubuntu-24.04`. Para sistemas internos, o runner precisa alcançar a rede da companhia.            |
| Environment          | Criar/configurar `github-pages`                                                  | Autorizar a branch de publicação; aprovações manuais de deploy podem ser mantidas.                                         |
| Secrets              | Cadastrar e rotacionar `QA_DASHBOARD_TOKEN`, se reproduzir o modelo atual da POC | O operador do painel não precisa administrar secrets. O modelo de token compartilhado exige a revisão descrita na seção 8. |
| Branch de dados      | Criar e atualizar `qa-data` pela automação                                       | Catálogo e histórico dependem dessa escrita; regras da branch principal não precisam ser relaxadas.                        |
| Artifacts e logs     | Permitir upload, leitura e download                                              | Screenshots, vídeos, traces e relatórios são armazenados em Actions Artifacts.                                             |
| Capacidade           | Disponibilizar minutos de runner e armazenamento                                 | Retenção e volume devem respeitar as políticas da companhia; não é necessário habilitar faturamento automaticamente.       |

Pages em repositórios privados está disponível em planos elegíveis. **Publicação privada com controle de acesso exige Enterprise Cloud**; os visitantes precisam de acesso de leitura ao repositório. Consulte [disponibilidade do Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) e [sites publicados privadamente](https://docs.github.com/en/enterprise-cloud%40latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites).

Configurar environments de um repositório da organização exige acesso administrativo. Essa configuração pode ser feita pelo time responsável, sem conceder administração permanente a todos os operadores. Consulte [gerenciamento de environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## 3. Token usado pelo painel

Fine-grained PAT limitado **somente ao repositório do projeto**:

| Permissão  | Nível                             | Finalidade                                                                  |
| ---------- | --------------------------------- | --------------------------------------------------------------------------- |
| `Metadata` | Leitura, incluída automaticamente | Metadados do repositório.                                                   |
| `Contents` | Leitura                           | Catálogo e histórico em `qa-data`.                                          |
| `Actions`  | Leitura e escrita                 | Consultar execuções/artifacts e executar, cancelar ou reexecutar workflows. |

O token do painel **não precisa de `Administration`, `Contents: write`, administração de secrets, `Workflows: write` ou permissões de administração da organização**. A permissão `Actions: write` permite outras operações de gerenciamento de Actions além de iniciar testes; a interface não restringe o uso do token fora do painel. Consulte [permissões do dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event).

A organização precisa permitir fine-grained PATs e aprová-los quando sua política exigir. Expiração, SSO e restrições de acesso devem ser atendidos. A identidade que gera o token precisa ter acesso suficiente ao repositório: o token não aumenta suas permissões. Consulte [políticas de PAT da organização](https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization).

Para executar diretamente pela interface do Actions, o usuário precisa de acesso de escrita ao repositório. Consulte [execução manual de workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

### Token de desenvolvimento não é o token do painel

Se o envio de código for autenticado por fine-grained PAT, o token de desenvolvimento precisa de `Contents: write` e, para modificar arquivos em `.github/workflows`, `Workflows: write`. Isso não deve ser acrescentado ao PAT de operação do dashboard. Consulte [permissões para modificar workflows](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents).

## 4. Token automático dos workflows

O `GITHUB_TOKEN` é gerado automaticamente pelo GitHub. Ele é diferente do PAT do painel; não é necessário criar outro PAT para publicar histórico ou fazer deploy.

| Job                                          | Permissões declaradas atualmente    | Finalidade                                            |
| -------------------------------------------- | ----------------------------------- | ----------------------------------------------------- |
| CI, build do dashboard e execução Playwright | `contents: read`                    | Checkout e leitura do código.                         |
| Geração/publicação do catálogo               | `contents: write`                   | Atualizar catálogo na branch `qa-data`.               |
| Finalização e reconciliação do histórico     | `contents: write` e `actions: read` | Ler resultados/artifacts e persistir resumos/índices. |
| Deploy do Pages                              | `pages: write` e `id-token: write`  | Publicar o site pelo fluxo de deploy do Pages.        |

`id-token: write` é usado pelo deploy do Pages; não concede administração da organização. Consulte [requisitos de deploy](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages#deploying-github-pages-artifacts).

Não é necessário deixar todos os workflows com escrita global. O padrão pode continuar restrito, com permissões declaradas por job, respeitando as políticas aplicáveis. Também **não é necessário habilitar “Allow GitHub Actions to create and approve pull requests”**. Consulte [configuração de Actions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository) e [autenticação com GITHUB_TOKEN](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token).

## 5. Actions e ferramentas que precisam ser aprovadas

As actions abaixo já são fixadas por SHA nos workflows:

```text
actions/checkout
actions/setup-node
actions/configure-pages
actions/upload-pages-artifact
actions/deploy-pages
actions/upload-artifact
actions/download-artifact
pnpm/action-setup
```

`pnpm/action-setup` é de terceiro. A política pode permitir somente essas actions e seus SHAs aprovados, sem liberar todas as actions públicas.

Além delas, a CI baixa `rhysd/actionlint`, com checksum verificado, e instala dependências npm com lockfile. Esses downloads também precisam estar de acordo com as políticas de software e rede da companhia.

Dependabot é utilizado para atualizações, mas não é requisito para executar os testes ou publicar o painel. Secret scanning, push protection e revisões de código podem permanecer habilitados.

## 6. Rede e preparação dos runners

Esses itens são requisitos operacionais, não permissões do PAT:

| Origem                      | Acesso necessário                                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Navegadores dos usuários    | Pages, API do GitHub e armazenamento dos artifacts, incluindo `*.githubusercontent.com` e `*.blob.core.windows.net` no GitHub.com.      |
| Runners                     | GitHub, dependências npm, downloads de Node/pnpm/Chromium/actionlint e o sistema testado.                                               |
| Runner corporativo restrito | Dependências do Chromium previamente instaladas ou permissão para instalá-las; hoje o workflow usa `playwright install --with-deps`.    |
| Sistemas internos           | DNS, rotas, certificados e acesso de rede do runner ao alvo. Pode exigir runner corporativo autorizado ao repositório/grupo de runners. |
| VPN, proxy e listas de IPs  | Permitir as chamadas dos usuários e dos runners, conforme as políticas da companhia.                                                    |

As ferramentas de desenvolvimento estão fixadas no projeto: Node 24.22.3 e pnpm 12.25.1. Runners próprios também precisam ser compatíveis com as actions aprovadas.

Os domínios listados são os relevantes ao projeto, não uma lista completa de firewall do Actions. Consulte os [requisitos oficiais de comunicação dos runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#communication-requirements-for-github-hosted-runners). Em Enterprise Server, os endereços e a configuração de artifacts precisam ser revistos.

## 7. Retenção e armazenamento

| Artifact              | Retenção atual | Variable de configuração |
| --------------------- | -------------- | ------------------------ |
| Resultados            | 90 dias        | `QA_RETENTION_RESULT`    |
| Evidências de falhas  | 15 dias        | `QA_RETENTION_FAILURES`  |
| Evidências de sucesso | 3 dias         | `QA_RETENTION_SUCCESS`   |
| Relatório HTML        | 15 dias        | `QA_RETENTION_REPORT`    |

Não é obrigatório obter liberação desses prazos: reduza as Variables conforme a política corporativa. O limite da organização/enterprise prevalece; não ampliar políticas para contornar a restrição. Resumos em `qa-data` sobrevivem à expiração dos artifacts.

## 8. Autenticação da POC antes da migração

Atualmente `QA_DASHBOARD_TOKEN` é injetado no JavaScript publicado. Todos os visitantes autorizados a abrir o site conseguem obter essa mesma credencial, mesmo se o Pages for privado, e as operações usam uma identidade única.

Isso deve ser apresentado à segurança como uma decisão de arquitetura, separada da autorização para usar PAT. A recomendação para uso corporativo é autenticação individual. É possível continuar exclusivamente no GitHub com PAT individual, ajustando a publicação para não embutir uma credencial compartilhada. A conexão manual já existe em builds sem token; o deploy atual, porém, exige o secret e precisaria ser adaptado.

Manter o token em um Environment secret não o torna privado depois que seu valor entra no bundle. Mais detalhes em [security.md](security.md).

## 9. Ajustes de configuração e Enterprise Server

Esses ajustes não são novas permissões:

- Os workflows usam `main`; se a companhia usa `master`, ajustar gatilhos, condições e regra do environment.
- Adaptar nome do repositório, caminho base e URL do Pages. Sites privados do Pages podem usar endereço e caminho diferentes dos da POC.
- Respeitar revisões, CODEOWNERS, checks, merge queue e workflows obrigatórios da companhia; adaptar a CI quando necessário, sem solicitar bypass da branch principal.
- Em GitHub Enterprise Server, adaptar endereços da API e links, hoje voltados ao GitHub.com, e verificar compatibilidade das versões de actions/API.
- A família `upload-artifact@v4+`, que inclui a versão usada na POC, não é suportada no GHES segundo o [repositório oficial da action](https://github.com/actions/upload-artifact#ghes-support). A migração para GHES exige adaptação, não apenas liberação de permissões.

## 10. Liberações que não são necessárias ao funcionamento atual

- Commit direto, bypass ou force push na `main`/`master`.
- Repositório público, se o plano corporativo oferecer Pages no repositório privado.
- Administração da organização para os operadores.
- `Contents: write` ou administração de secrets no PAT do painel.
- Criação/aprovação automática de PRs pelo `GITHUB_TOKEN`.
- Webhooks, GitHub App, deploy key ou serviço externo para o desenho atual.

O time administrador pode provisionar os recursos e manter as configurações sob sua responsabilidade; os operadores recebem somente o acesso necessário ao uso aprovado.
