# QA Automation Center

Leia QA-AUTOMATION-SPEC.md e docs/implementation-{plan,status}.md antes de alterar o projeto. Registre resultados reais no status.

Node 24.22.3, pnpm 12.25.1. Rode pnpm verify. Por solicitação explícita do usuário, não criar nem executar suites de testes do próprio projeto: sem unitários, E2E do dashboard ou fixtures de pipeline. Os únicos testes são os casos de negócio em packages/automation/tests, executados sob demanda pelo painel/CLI; nunca em CI de push/PR.

O usuário autorizou conexão compartilhada: o build da main lê QA_DASHBOARD_TOKEN do environment github-pages e expõe VITE_QA_DASHBOARD_TOKEN no JavaScript público. Não tratar essa credencial como privada após publicação. Nunca imprimi-la, versioná-la, copiar o token do CLI para a SPA ou contornar detecção de credenciais. Sem infraestrutura externa.

Nunca disponibilize GITHUB_TOKEN ao Playwright. IDs técnicos são estáveis. Evidências somente em artifacts; resumos em qa-data. Nenhum force push. Manter proteção da main e usar PR/check verify.

Por solicitação do usuário em 03/12/2026, não há importação manual de ZIP. Evidências são carregadas diretamente do Actions pelas abas; manter o parser interno dos artifacts e os downloads de trace/relatório. Em falha de download, orientar nova tentativa ou acesso ao GitHub, sem reintroduzir importação de arquivos.
