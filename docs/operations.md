# Operação e recuperação

Todos os comandos assumem a pasta do projeto e sessão gh autenticada. Nunca executar gh auth token para transferir credencial ao painel.

| Situação           | Diagnóstico e recuperação segura                                                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 401                | Confira validade do PAT; reconecte. Logout não revoga token remoto.                                                                                            |
| 403/404            | Confira owner/repo, acesso, Contents read, Actions read/write, aprovação/SSO e políticas. 404 pode esconder repo privado. Não ampliar para admin.              |
| Dispatch sem ID    | Procure request_id em gh run list; HTTP 204 e timeout são ambíguos. Não reenviar automaticamente.                                                              |
| Run queued         | Consulte gh run view e GitHub Status; verifique concorrência/políticas/runners. Não criar duplicatas para furar fila.                                          |
| Catálogo stale     | pnpm qa:catalog no commit main efetivo, pnpm data:publish --catalog; atualize o painel. Commit/push antes de publicar catálogo remoto.                         |
| Pages indisponível | Confira elegibilidade e resposta gh api repos/OWNER/REPO/pages. Use localhost se privado sem plano; shell público separado só com autorização e revisão.       |
| Artifact expirado  | O resumo continua no history; expired/expires_at vêm da API. Ausência sem artifact não comprova expiração. Reexecute somente se novo resultado for necessário. |
| CORS               | Abra execução autenticada, baixe ZIP original e importe no painel; não usar proxy externo ou desativar segurança do browser.                                   |
| Upload falhou      | gh run view RUN --log-failed; compare tamanho, retenção, permissões e limites. Summary pode existir mesmo com falha de upload.                                 |
| Publicação falhou  | Artifact result preserva summary. Dispare reconcile-history; não force push em qa-data.                                                                        |
| Conflito qa-data   | Writers fazem até 5 tentativas com releitura. Após erro, rerun da finalização/reconciliação é idempotente. Não resetar branch.                                 |
| Bloqueio Natura    | Preserve evidência; registre infrastructure_error quando desafio/HTTP de bloqueio é observado. Não contornar CAPTCHA/anti-bot nem repetir em massa.            |
| DOM mudou          | Inspecione headed, atualize locators em commit revisado, rode caso afetado poucas vezes. Não reduzir assertions para passar.                                   |
| Crescimento de Git | Desligue progresso remoto (já desligado), meça tree/commits. Não reescrever histórico automaticamente.                                                         |
| Consumo Actions    | Consulte billing/usage e artifacts pela API. Reduza volume, modo/TTL, avalie orçamento no GitHub; não habilitar faturamento automaticamente.                   |

```bash
gh workflow list
gh run list --workflow run-tests.yml --limit 10 --json databaseId,displayTitle,status,conclusion,url
gh run view RUN_ID --log-failed
gh run cancel RUN_ID
gh run rerun RUN_ID
gh run download RUN_ID --dir .local-artifacts/RUN_ID
gh api repos/eduardodallmann/qa-automation-center/actions/runs/RUN_ID/artifacts
gh api 'repos/eduardodallmann/qa-automation-center/contents/catalog/catalog.json?ref=qa-data'
gh workflow run reconcile-history.yml --ref main
pnpm data:reconcile
pnpm data:reconcile --rebuild-indexes
```

Reconciliação cobre cancelamento e setup sem reporter. Procura artifact result, valida manifest/summary e repara partial. Sem artifact: counts/duração/contexto desconhecidos são null. Histórico final por tentativa é imutável; índices são derivados. A janela padrão é 100 runs recentes, 20 attempts/run; para runs antigos fora da janela, faça recuperação explícita. Cron Natura não existe; reconciliação também é manual inicialmente. Para habilitar schedule diário, altere workflow em PR revisado após verificar consumo/políticas.

Retenção: Variables QA_RETENTION_RESULT/FAILURES/SUCCESS/REPORT aceitam inteiros e são limitadas a 1–90 dias. Se organização impor menos, ajuste variables ao limite; falha de upload não é ocultada. O painel mostra expires_at retornado pelo GitHub. Budgets de captura limitam mídia; omissões constam no manifest. HTML em complete/debug contém dependências e pode duplicar evidências; não usar para todas as execuções rotineiras.

CORS deve ser testado com PAT inserido pelo próprio usuário no navegador. Autenticação do CLI não é prova de autenticação/CORS na SPA. Não foi transferida credencial CLI ao browser. Resultados por origem/browser, importações e run IDs reais constam em validation-report.md. E2E do painel usa API controlada; o vídeo/screenshot são reais de fixture Playwright. Não confundir isso com download autenticado do Actions.

Estimativa de capacidade: runs/dia × minutos/run × 30 e soma de runs/dia × MiB/role × dias de retenção. São estimativas de volume, não fatura. Confira política e preços vigentes na documentação oficial antes de execução intensiva. Sem cron de exclusão de binários: Actions Artifacts expira automaticamente.

## Índices e upgrade

Os resumos individuais em history são completos. Índices usam projeções leves sem steps/anexos; as páginas mensais têm orçamento de 480 KiB mais ponteiros. `latest` mantém até 100 tentativas sob o mesmo orçamento. O painel pagina o mês e indica denominador por página. `pnpm data:reconcile --rebuild-indexes` reconstrói todos os índices mensais, suas páginas e métricas, sem force push nem alteração de resumos finais. Mudanças de schema exigem atualizar conjuntamente shell e motor antes de expor novo formato.

Publicação de catálogo remoto exige worktree limpo e source SHA igual ao HEAD remoto da branch padrão; commit/push antes do comando. Resultados locais `local-*` ficam em .local-artifacts e não são publicados como execuções Actions.
