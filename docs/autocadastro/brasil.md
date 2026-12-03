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

Com `QA_TEST_AUTOMATION_KEY`, em QA (03/12/2026, Windows, Chromium, `standard`):

- sem janela, aprovado: `pnpm qa:run` (1 cadastro) e lote (2 cadastros), todos APROVADO;
- com janela: APROVADO e, com `QA_BIOMETRIA_RESULTADO=reproved`, BIOMETRIA REPROVADA, com a tela "Não foi possível validar o documento!".

Sem a chave, o caso para na biometria e fica ignorado. Ver [Biometria](README.md#biometria).

## Não coberto

Upload do documento; landing page, validações negativas, viewport mobile e execução no GitHub Actions.
