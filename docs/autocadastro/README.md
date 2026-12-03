# Autocadastro

Automação Playwright do autocadastro, um arquivo por país. Países migrados: [Equador](equador.md), [Peru](peru.md), [México](mexico.md), [Brasil](brasil.md), [Argentina](argentina.md), [Colômbia](colombia.md) e [Chile](chile.md). Argentina, Colômbia e Chile ficam [bloqueados na biometria](#biometria); o Brasil conclui o cadastro com o bypass.

## Organização

Tudo fica em `packages/automation/`:

| Caminho                           | Conteúdo                                           |
| --------------------------------- | -------------------------------------------------- |
| `tests/autocadastro/<pais>/`      | Um caso por país, só com identificação e anotações |
| `pages/autocadastro/base.ts`      | Interações genéricas (preencher, avançar, listas)  |
| `pages/autocadastro/cadastro.ts`  | Etapas do cadastro, comuns aos países              |
| `support/autocadastro/paises.ts`  | O que muda por país                                |
| `support/autocadastro/massa/`     | Massa sintética                                    |
| `support/autocadastro/caso.ts`    | Percurso do início ao resultado                    |
| `support/autocadastro/documento/` | Gerador de documento (Python)                      |
| `scripts/autocadastro-lote.ts`    | Vários cadastros independentes                     |

## Adicionar um país

1. Criar a massa em `massa/<pais>.ts` e declarar o país em `paises.ts`.
2. Incluir o layout do documento em `documento/generate_document.py`.
3. Criar o caso em `tests/autocadastro/<pais>/`.
4. Rodar em QA e documentar o que foi observado.

## Levar para outro repositório

Copiar as três pastas `autocadastro` (tests, pages e support) e `docs/autocadastro/`. Elas não importam código das outras partes da central. No destino são necessários Playwright, Python com Pillow, o projeto `autocadastro` com o ambiente `autocadastro-qa` (ou um `baseURL` equivalente), as variáveis abaixo e os templates de documento.

## Vários cadastros (local)

```bash
pnpm autocadastro:lote -- --pedido br:5
pnpm autocadastro:lote -- --pedido ec,pe,mx --simultaneos 3
```

`--pedido` lista `país[:quantidade]` (até 30 cadastros). Cada um roda em processo, massa e pasta próprios; a falha de um não interrompe os demais. `--simultaneos` vai de 1 a 3 (padrão 2) e `--evidence` segue os modos da central (padrão `standard`).

O resultado fica em `.local-artifacts/lote/<data>/resumo.md` (não versionado), com país, resultado, última etapa, tempo, documento, e-mail e senha sintéticos e a pasta da evidência. O log de cada cadastro é `execucao.log`. Para repetir o que falhou, rode um novo pedido só com aquele país.

Países com biometria aparecem como `BLOQUEADO`, exceto o BR quando `QA_TEST_AUTOMATION_KEY` está definida. O comando ainda não está disponível no painel nem no GitHub Actions.

## Biometria

BR, AR, CO e CL exigem biometria. O caso percorre o cadastro até a rota `document-upload`, registra a captura e termina como ignorado ("BLOQUEADO"): não conta como sucesso. No navegador automatizado a tela ficou em branco (só o cabeçalho), então o bloqueio é reconhecido pela rota; a causa não foi confirmada.

Bypass (JAEI-6367): com `QA_TEST_AUTOMATION_KEY` definida, o teste envia `X-Test-Automation-Key` e `X-Test-Automation-Bypass: biometrics` (ou `biometrics=reproved`, conforme `QA_BIOMETRIA_RESULTADO`) só às rotas `/api/{personId}/get-ocr-url` e `/api/check-caf-execution` da origem do cadastro, por `page.route`. O trace fica desligado nesses testes. Em 03/12/2026 o bypass funcionou no BR tanto com janela quanto sem janela (`pnpm qa:run` e lote). Até 03/12/2026 o servidor só implementa o bypass para o **BR**; em AR, CO e CL o teste detecta que o bypass não foi aceito e termina como ignorado. Sem a chave, o comportamento antigo (ignorado na biometria) continua.

## Configuração

Em `.env.local` (não versionado) ou no ambiente:

| Variável                    | Uso                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `QA_MOCK_OTP`               | Código de verificação simulado de QA. No Actions, Variable do repositório com o mesmo nome. |
| `QA_DOCUMENT_TEMPLATES_DIR` | Pasta com `ci_ec_{front,back}.png` e `dni_pe_{front,back}.png`.                             |
| `QA_PYTHON`                 | Opcional: executável do Python.                                                             |

Requer Python 3 com Pillow.

Os templates do documento **não são versionados**: o repositório é público, eles imitam um documento de identidade e `pnpm security:check` proíbe PNG. No Actions eles vêm dos secrets `QA_EC_FRONT_1..2` e `QA_EC_BACK_1..5` (base64 de JPEG qualidade 90, dividido pelo limite de 48 KB por secret), restaurados só quando o ambiente é `autocadastro-qa`. Os templates do Peru ainda não estão nos secrets: o caso PE não roda no Actions.

Em Windows, o `actionlint` 1.7.12 precisa estar no `PATH` para o `pnpm verify`.

## Execução

```bash
pnpm qa:run -- --test autocadastro-ec-cadastro-completo --environment autocadastro-qa --browser chromium --evidence complete
```

Cada execução cria um cadastro sintético novo em QA. Capturas de tela inteira são feitas por ação nos modos diferentes de `economic`.

No Windows este caso desliga o trace: com ele, a execução completa terminava o cadastro mas estourava o limite global de 10 minutos no encerramento (causa não confirmada). No Linux o trace segue o modo de evidência; ainda não foi validado nesse ambiente.

Os artifacts contêm a massa sintética e as telas do cadastro; em repositório público, considere isso antes de executar no Actions.
