# Checklist do escopo atual

- [x] Environment github-pages contém QA_DASHBOARD_TOKEN e permite somente main.
- [x] Build lê o secret pelo environment e o publica no JavaScript por autorização explícita do usuário.
- [x] Frontend implementa conexão automática e reconexão; modo manual permanece sem token no build.
- [x] Saída não inicia reconexão automática imediatamente.
- [x] Unitários, E2E, fixtures de pipeline e dependências exclusivas removidos.
- [x] Únicos testes mantidos: casos de negócio Natura e LP cadastro em packages/automation/tests, executados sob demanda.
- [x] CI/deploy não executam testes; GITHUB_TOKEN não é disponibilizado ao Playwright.
- [x] Instalação frozen, lint, formato, tipos, build, catálogo, actionlint e audit aprovados após a revisão.
- [x] PR aprovado pelo check verify e merge sem relaxar proteção da main.
- [x] Deploy concluído e conexão automática conferida no Pages.
- [x] Documentado que o PAT fica público e que todas as operações usam a mesma identidade.
- [x] Infraestrutura exclusivamente GitHub; sem promessa de evitar detecção/revogação do token.
- [x] Abas carregam evidências reais: screenshot exibido, vídeo reproduzido e trace baixado da execução 46996520179.
- [x] CSP permite o storage do próprio Actions e o carregamento direto de evidências.
- [x] Importação manual de ZIP removida por solicitação do usuário; falhas orientam nova tentativa ou acesso ao GitHub.
- [x] Catálogo agrupado por Natura site principal e LP cadastro, com ambientes QA/produção distintos e confirmação restrita ao projeto.
- [x] LP cadastro validada localmente nos dois ambientes; seleção cruzada de projeto/ambiente recusada antes da execução.

Os resultados da implementação inicial, incluindo mídia de artifact real e execuções Natura, constam no relatório histórico validation-report.md. As suites internas citadas ali não são mais mantidas ou executadas.
