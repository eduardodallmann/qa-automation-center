# Autocadastro Colômbia (CO)

- Teste: `autocadastro-co-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=co`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

document, name, phone, region-comuna, email, birthday, gender, address, document-upload (bloqueio).

## Particularidades

- Três listas de localização.
- Na primeira execução apareceu "Error al generar el código de verificación"; o teste tenta uma vez mais e anota a ocorrência.

## Resultado

Bloqueado na biometria em 03/12/2026 (Windows, Chromium, `standard`): as etapas até `address` foram concluídas e o caso terminou como ignorado. Ver [Biometria](README.md#biometria).

Com a chave de bypass (03/12/2026): o servidor não aceitou o bypass e o caso terminou como ignorado após `address`. Em duas execuções antes dessa, o telefone voltou vazio após a nova tentativa de gerar o código e o teste falhou; o teste passou a preencher o campo de novo, mas esse caminho ainda não se repetiu para ser confirmado.

## Não coberto

Upload do documento, biometria, senha e resultado final; landing page, validações negativas, viewport mobile e execução no GitHub Actions.
