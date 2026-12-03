# Autocadastro Chile (CL)

- Teste: `autocadastro-cl-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=cl`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

document, name, phone, region-comuna, email, birthday, gender, address, document-upload (bloqueio).

## Particularidades

- Documento: RUT sintético com dígito verificador.
- Duas listas de localização.

## Resultado

Bloqueado na biometria em 03/12/2026 (Windows, Chromium, `standard`): as etapas até `address` foram concluídas e o caso terminou como ignorado. Ver [Biometria](README.md#biometria).

Com a chave de bypass (03/12/2026): o servidor não aceitou o bypass e o caso terminou como ignorado após `address`.

## Não coberto

Upload do documento, biometria, senha e resultado final; landing page, validações negativas, viewport mobile e execução no GitHub Actions.
