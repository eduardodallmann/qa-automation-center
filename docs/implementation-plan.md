# Plano de implementação

A implementação inicial está registrada em validation-report.md. Esta revisão atende à solicitação explícita do usuário de 02/12/2026 e prevalece sobre o escopo original de autenticação individual e testes do projeto.

| Etapa | Alteração                                              | Critério de conclusão                                                                                         |
| ----- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| 1     | Conferir environment, secret e proteção da main com gh | Secret presente e branch main permitida, sem expor seu valor                                                  |
| 2     | Injetar QA_DASHBOARD_TOKEN no build do Pages           | Build na main usa environment github-pages, falha se faltar secret e não imprime credencial                   |
| 3     | Conectar automaticamente no frontend                   | Conexão compartilhada no build publicado; saída/reconexão coerentes; modo manual sem token local              |
| 4     | Remover todos os testes internos                       | Apenas packages/automation/tests conserva casos; remover fixtures, configs, scripts e dependências exclusivas |
| 5     | Ajustar CI, deploy, documentação e lockfile            | Lint, formato, tipos, build, catálogo, actionlint e audit, sem executar testes                                |
| 6     | Publicar por branch/PR e acompanhar Pages              | Check verify aprovado, merge sem alterar proteção e deploy concluído                                          |
| 7     | Conferir publicação e registrar resultados             | Site acessível e conexão real conferida sem registrar credenciais; resultado em implementation-status.md      |

Não adicionar serviços externos nem tentar evitar detecção/revogação de credenciais pelo GitHub. Não executar Natura automaticamente em push/PR ou ao publicar o painel.

## Correção das abas de evidências

1. Conferir modo, resumo e artifacts da execução 46996520179, sem executar novos casos.
2. Reproduzir os cliques e o download no Pages; identificar o destino bloqueado pela CSP sem registrar URLs assinadas.
3. Permitir o storage de artifacts documentado pelo GitHub, carregar o pacote ao abrir cada aba, acumular pacotes de aprovação/falha e mostrar estados explícitos.
4. Explicar a importação local de ZIP e preservar limites de tamanho/assinatura/execução/tentativa.
5. Rodar pnpm verify, publicar por PR e conferir screenshot, vídeo, trace e importação usando os artifacts existentes. Não criar suites de testes do projeto.

## Revisão de 03/12/2026 — remover importação manual

A pedido do usuário, remover botão/input de arquivo, handler, ícone, estilos e instruções de importação de ZIP. Manter o parser dos artifacts automáticos e downloads de trace/relatório. Erros orientam nova tentativa ou Abrir no GitHub. Atualizar os documentos operacionais, rodar pnpm verify e publicar por PR, sem suites internas ou nova execução Natura. As referências à importação na validação anterior são históricas.

## Catálogo por projeto e ambiente — 03/12/2026

1. Registrar Natura site principal e LP cadastro em configuração compartilhada; manter IDs existentes e acrescentar ambientes lp-cadastro-qa/prd com as URLs fornecidas.
2. Validar associação projeto/ambiente na descoberta e no executor, sem alterar o schema do catálogo ou os contratos de histórico.
3. Agrupar o catálogo por projeto e suite, com filtros e confirmações de execução restritas ao projeto, URL visível e QA padrão na LP.
4. Adicionar apenas um caso de negócio inicial da LP: abertura e CTA visível/habilitado, sem preencher ou enviar dados. Conferir em QA e produção, sem criar suites internas.
5. Rodar pnpm verify, publicar, atualizar o catálogo e conferir interface e execução QA no Actions. A autorização do usuário para commit direto não remove a proteção remota existente; usar PR se exigido pelo GitHub, sem alterar regras.
