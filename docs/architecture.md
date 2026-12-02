# Arquitetura e decisões

SPA React/Vite/HashRouter publicada em Pages; dados dinâmicos via REST API 2026-03-10. Build não lê qa-data, tokens, artifacts ou env privado. TanStack Query com cache por sessão aleatória; PAT privado no objeto cliente e somente em memória. Zod valida dados lidos/escritos; schemaVersion 1 e IDs numéricos convertidos apenas com precisão segura.

Código em main; metadados em qa-data; evidências em Actions Artifacts. qa-data começa com commit sem parents. Layout: catalog/catalog.json, history/AAAA/MM/DD/RUN-ATTEMPT.json, indexes/latest.json (100 tentativas), indexes/AAAA/MM.json e metrics/AAAA/MM.json. Índices mensais particionam o histórico; o arquivo individual é fonte de verdade. Reconstrução é manual. Nenhum binário é versionado.

Cada writer lê o head, constrói tree/commit com parent exato e atualiza ref com force false. Conflitos 409/422 provocam releitura, recálculo e backoff limitado; outros erros interrompem. Publicação final e índices são uma transação. Resumos finais são imutáveis e reenvio é idempotente; resumo partial pode ser substituído por resultado normalizado disponível. Um workflow não serializa execuções por grupo global de concurrency.

O runner recebe inputs por env, valida schema e allowlist, redescobre testes e usa spawnSync com argumentos e shell false. Regex contém apenas IDs internos com delimitadores. Seleção vazia nunca executa tudo. Zero retry e um worker para Natura. Fixtures de falha/sucesso/slow/flaky são opt-in, sem acesso à Natura e fora do catálogo.

Reporter registra tentativas e steps, estados reais e anexos. Esperado failed que falha conta como caso aprovado; passou após falha vira flaky. Skipped/interrupted/timeout são preservados. Contagens desconhecidas são null em resumos parciais. Os campos de contexto sem evidência também são null. Taxa usa passed + flaky no numerador e passed + flaky + failed + timedOut no denominador; zero denominador é N/D.

Progresso detalhado é local, escrito por rename atômico, sequência monotônica e contagem por caso/browser sem dupla contagem de retry. Upload remoto permanece desligado: o job de testes tem somente contents read e não recebe token em env. O job final separado tem contents write, baixa e valida JSON mínimo. O painel mostra estado e steps nativos do Actions e nunca deriva percentual a partir de tempo. Snapshot local não substitui conclusão do GitHub.

Reconciliação manual: até 100 runs recentes, até 20 attempts por run, checkpoint com sobreposição de um dia. Recupera summary de artifact result válido ou cria registro partial com dados desconhecidos e estado nativo. Reruns de runs muito antigos fora da janela exigem recuperação específica revisada. Cron de reconciliação não foi habilitado por padrão; não roda testes. `--rebuild-indexes` reconstitui índice recente a partir de history, sem substituir resumos finais.

ADR de privacidade: repo criado privado e tornado público após autorização explícita em 02/12/2026. Isso viabiliza Pages no Free. Todo o histórico e código deste repo são públicos; apenas site público/fixtures autorizadas. Para uso interno futuro, use repo privado com plano elegível ou shell público separado sanitizado. Nunca espelhe todo monorepo privado.

ZIP: download sob demanda, 64 MiB comprimidos; expansão acumulada 100 MiB, arquivo 50 MiB, 500 entradas, razão máxima 1000. Limites aplicados aos metadados e aos bytes efetivamente descomprimidos. Biblioteca ZIP carregada sob demanda; processamento incremental sem Web Worker neste MVP, mantendo implementação portátil e limites modestos. Preview somente de tipos passivos validados. HTML report é baixado e aberto localmente. Toda Blob URL é revogada na saída/troca de arquivo; logout remove cache e aborta requests da sessão.
