# QA Automation Center

Leia QA-AUTOMATION-SPEC.md e docs/implementation-{plan,status}.md antes de alterar o projeto. Registre resultados reais no status.

Node 24.22.3, pnpm 12.25.1. Rode pnpm verify e pnpm test:dashboard:e2e. Não rode Natura em CI de push/PR; use fixtures. Nunca disponibilize GITHUB_TOKEN ao Playwright. IDs técnicos são estáveis. Evidências somente em artifacts; resumos em qa-data. Nenhum force push, token em logs/bundle ou infraestrutura externa.
