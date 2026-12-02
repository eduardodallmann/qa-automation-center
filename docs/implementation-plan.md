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
