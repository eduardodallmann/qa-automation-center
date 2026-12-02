# Relatório de validação

Data: 02/12/2026. Resultados em atualização durante implementação.

## Local

- Node 24.22.3, pnpm 12.25.1, TypeScript 6.0.3, Playwright 1.65.2, React 19.3.1 e Vite 8.4.1; versões consultadas no registry e fixadas no lockfile.
- Instalação frozen, lint, typecheck, unitários e build executados. Última bateria unitária: 70/70. Cobertura medida antes dos ajustes finais: 90,55% branches global dos módulos críticos medidos; API 95,41%, ZIP 95,23%, status 88,88%. Wrapper gh em data-store tem cobertura menor e será exercitado pela integração real.
- Catálogo gerado via suite.allTests: natura-home, natura-search, natura-product-details; nenhum acesso ao alvo durante discovery.
- Fixture success passou; fixture failure retornou exit 1 e produziu PNG/WebM/trace reais e manifests. Saídas em .local-artifacts/fixture-failure, ignoradas pelo Git.
- Natura: primeira bateria 1 passou (home), 2 falharam (link oculto no card e interação de busca durante hidratação). Depois da correção, home e product-details passaram; busca passou após aguardar o carregamento legítimo da página, sem waits fixos. Os três casos têm aprovação local; não foi fabricado resultado. Zero retry, um worker, execução limitada.
- E2E do painel: 16/16 passaram em desktop/mobile. Inclui conexão, catálogo, seleção/dispatch, confirmação, cancel/rerun, histórico, deep link, teclado, ausência de overflow, CORS simulado, artifact expirado e preview real de PNG/WebM/log. Detectou e corrigiu binding incorreto de fetch no browser. Não usa PAT real.

## GitHub

- https://github.com/eduardodallmann/qa-automation-center criado privado via gh, depois tornado público por autorização explícita do usuário; arquivos versionados revisados sem tokens/evidências.
- Pages habilitado por API, build_type workflow, HTTPS habilitado. URL configurada: https://eduardodallmann.github.io/qa-automation-center/ . Primeiro deploy ainda não verificado.
- qa-data provisionada por Git Data API com commit sem parents e schemas válidos.
- Em consulta ao GitHub Status, incidente aberto de Actions/Webhooks desde 16:26 UTC em 02/12/2026, Actions Major Outage; atraso/falha de início pode afetar validação remota. Fonte: https://www.githubstatus.com/ .

## Limites e pendências de aceitação

- Conexão/dispatch reais pela SPA dependem do PAT individual digitado pelo usuário. Credencial do CLI não será copiada para a SPA.
- CORS autenticado de artifact real no browser ainda não comprovado; fallback de importação em validação com ZIP contendo mídia Playwright real.
- CI remoto, dispatch, retenção real, cancelamento/rerun e deploy aguardam push/workflows e disponibilidade de Actions. Não marcar como sucesso apenas por workflow aceito ou site configurado.
