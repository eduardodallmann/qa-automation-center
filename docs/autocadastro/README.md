# Autocadastro

Automação Playwright do autocadastro, um arquivo por país. Países migrados: [Equador](equador.md).

## Organização

- `packages/automation/tests/autocadastro/<pais>/`: casos de negócio.
- `packages/automation/pages/autocadastro/`: page objects (`base.ts` comum e um por país).
- `packages/automation/support/autocadastro/`: massa sintética, evidências, variáveis e gerador de documento.

## Configuração

Em `.env.local` (não versionado) ou no ambiente:

| Variável                    | Uso                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `QA_MOCK_OTP`               | Código de verificação simulado de QA. No Actions, Variable do repositório com o mesmo nome. |
| `QA_DOCUMENT_TEMPLATES_DIR` | Pasta com `ci_ec_front.png` e `ci_ec_back.png`.                                             |
| `QA_PYTHON`                 | Opcional: executável do Python.                                                             |

Requer Python 3 com Pillow.

Os templates do documento **não são versionados**: o repositório é público, eles imitam um documento de identidade e `pnpm security:check` proíbe PNG. No Actions eles vêm dos secrets `QA_EC_FRONT_1..2` e `QA_EC_BACK_1..5` (base64 de JPEG qualidade 90, dividido pelo limite de 48 KB por secret), restaurados só quando o ambiente é `autocadastro-qa`.

Em Windows, o `actionlint` 1.7.12 precisa estar no `PATH` para o `pnpm verify`.

## Execução

```bash
pnpm qa:run -- --test autocadastro-ec-cadastro-completo --environment autocadastro-qa --browser chromium --evidence complete
```

Cada execução cria um cadastro sintético novo em QA. Capturas de tela inteira são feitas por ação nos modos diferentes de `economic`.

No Windows este caso desliga o trace: com ele, a execução completa terminava o cadastro mas estourava o limite global de 10 minutos no encerramento (causa não confirmada). No Linux o trace segue o modo de evidência; ainda não foi validado nesse ambiente.

Os artifacts contêm a massa sintética e as telas do cadastro; em repositório público, considere isso antes de executar no Actions.
