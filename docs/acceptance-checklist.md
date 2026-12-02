# Checklist de aceite

Ver [relatório](validation-report.md) para comandos, resultados e URLs. Data: 02/12/2026.

- [x] Instalação frozen em checkout limpo, lint, TypeScript, unitários, build, catálogo e actionlint.
- [x] Repositório e qa-data provisionados; branch de dados iniciada sem parents, sem force push.
- [x] Catálogo real com exatamente três IDs Natura e source SHA validado.
- [x] Pages público autorizado e verificado em Chromium, HTTP 200.
- [x] Dispatch real por gh, correlação UUID e seleção revalidada no checkout.
- [x] Três casos Natura implementados, executados e aprovados localmente e em Actions, com falhas anteriores preservadas.
- [x] Fixture failure comprova workflow failure, PNG/WebM/trace/log e resumo; success comprova economic; flaky comprova retries e complete.
- [x] ZIP Actions real importado no Pages; PNG, vídeo e trace funcionam no fallback local.
- [x] Retenções 90/15/3/15 conferidas na API; expiração e CORS simulado cobertos nos E2E; nenhum binário no Git.
- [x] Cancelamento e rerun reais; duas tentativas persistidas, parcial cancelado reconciliado com counts null.
- [x] Dois writers concorrentes reais sem perda; índices paginados/reconstruíveis e métricas verificadas.
- [x] Documentação de token, Pages, adicionar teste, CLI/UI, manutenção e recuperação.
- [x] Secret scanning, push protection, Dependabot e proteção de main no provisionamento final.
- [ ] Conexão/dispatch/cancel/rerun reais pela SPA com PAT individual digitado pelo usuário.
- [ ] Download direto autenticado de artifact pelo browser com PAT do usuário e verificação do storage/CORS nessa sessão autenticada.

Os dois últimos itens dependem da credencial pessoal do operador. Não foi copiada a autenticação do CLI para a SPA. O fluxo tem testes controlados e fallback real comprovado; esses itens não são apresentados como validação autenticada concluída.
