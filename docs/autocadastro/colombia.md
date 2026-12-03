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

Com a chave de bypass (03/12/2026): o servidor não aceitou o bypass e o caso terminou como ignorado após `address`.

## Instabilidade na geração do código

Em QA (03/12/2026), a gravação do telefone respondeu 400 em parte das execuções (`OTP_GENERATION_FAILED` no `omni-register`, com o serviço de código retornando 400). Entre 22h e 23h59 UTC os logs mostraram 9 falhas e 7 sucessos para a Colômbia. A causa dentro do serviço de código não foi identificada; trocar o prefixo do número não resolveu. O teste faz uma nova tentativa com outro número; se falhar de novo, o caso falha.

## Não coberto

Upload do documento, biometria, senha e resultado final; landing page, validações negativas, viewport mobile e execução no GitHub Actions.
