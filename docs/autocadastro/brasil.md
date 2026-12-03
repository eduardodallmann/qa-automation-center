# Autocadastro Brasil (BR)

- Teste: `autocadastro-br-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=br`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

document, name, phone, postalcode, email, birthday, gender, address, document-upload (biometria; com bypass, segue para senha e resultado).

## Particularidades

- Documento: CPF sintético válido.
- Endereço por código postal.
- Sem tela de código de verificação.

## Resultado

Bloqueado na biometria em 03/12/2026 (Windows, Chromium, `standard`): as etapas até `address` foram concluídas e o caso terminou como ignorado. Ver [Biometria](README.md#biometria).

## Bypass de biometria

Ver [Biometria](README.md#biometria). Validado em QA em 03/12/2026 (Windows, Chromium com janela, `standard`):

- aprovado (padrão): cadastro concluído com resultado APROVADO;
- `QA_BIOMETRIA_RESULTADO=reproved`: BIOMETRIA REPROVADA, com a tela "Não foi possível validar o documento!".

O `pnpm qa:run` não aceita `--headed`; a execução com janela foi feita chamando o Playwright CLI diretamente com `--headed`.

## Não coberto

Upload do documento; landing page, validações negativas, viewport mobile e execução no GitHub Actions.
