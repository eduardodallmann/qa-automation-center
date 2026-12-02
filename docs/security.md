# Segurança

Colaboradores confiáveis versionam e executam os testes. O dashboard não aceita código, URL alvo, path de teste, regex livre ou ref arbitrário. Fine-grained PAT é individual; UI não é RBAC. Actions write também dá outros poderes conforme GitHub. Fine-grained PAT pode exigir aprovação/SSO.

Token não vai para URL, query key, storage, Git, logs ou bundle. Não copiar credencial do CLI para a SPA. Autorização é enviada somente a api.github.com; fetch usa credentials omit, redirect normal e abort/timeout. Navegador remove Authorization em redirecionamento entre origens. Paginação valida origem/path antes de nova chamada autenticada. Mutações nunca são repetidas automaticamente. Requisições em andamento são abortadas no logout; o PAT não é revogado remotamente.

CSP de produção em meta: scripts self, sem eval/inline, connect GitHub API e githubusercontent, mídias locais/blob, object none, base-uri none, form-action none. Inline styles são permitidos para dimensões do gráfico; fontes são do sistema. Meta CSP não equivale a headers de servidor (por exemplo frame-ancestors); não há alegação de proteção por diretiva não suportada. Dev Vite necessita preamble inline/HMR; a política é retirada somente no HTML servido em dev localhost, nunca no build.

Inputs malformados são rejeitados antes do browser. Subprocesso recebe env sem variáveis TOKEN/SECRET/PASSWORD/AUTH/CREDENTIAL/PRIVATE_KEY/GIT_CONFIG/NODE_OPTIONS. GITHUB_TOKEN não é exportado no step que executa Playwright. Checkout não persiste credencial. Job de finalização tem privilégio de escrita separado; workflows de escrita são restritos à main. Sem pull_request_target, secrets em PR ou execução de código não revisado com token write. Actions são oficiais e fixadas por SHA verificado; Dependabot monitora npm e Actions.

Resumo, logs e steps são textos sanitizados com limite; URLs com query e padrões de tokens são redigidos. Sanitização não garante anonimização de vídeo/trace: revise dados capturados antes de usar alvos com informação sensível. Natura usa visitante anônimo, sem CEP, conta, checkout, pagamento, envio de formulário comercial ou alteração de carrinho.

ZIPs não executam HTML/SVG/JS. Manifest valida run/attempt, path, tamanho e MIME; PNG/WebM/trace têm assinatura conferida. Symlinks, duplicatas e traversal são rejeitados, limites existem durante a expansão. Relatórios ativos só podem ser baixados. Logs usam React/pre, sem innerHTML. Links externos operacionais só github.com HTTPS, noopener/noreferrer. Nenhuma mídia é enviada automaticamente a visualizadores externos.

Repo público por autorização explícita: não adicionar código, URLs ou fixtures internos. qa-data guarda histórico Git permanente; excluir arquivo não apaga commits anteriores. Nunca publicar secrets ali. Evidências têm TTL via Artifacts; storage states, .env e binários são ignorados. Secret scan local verifica arquivos versionados; CI roda audit de dependências. Revise permissões e dependências periodicamente.
