# Autocadastro México (MX)

- Teste: `autocadastro-mx-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=mx`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

document, name, phone, direction, email, birthday, gender, address, password e resultado.

## Particularidades

- Documento: CURP sintética.
- `direction`: código postal e duas listas. As listas voltavam a ficar vazias após a escolha; com a janela de 1440x1200 nessa etapa o passo passou (hipótese: redimensionamento da captura de página inteira).
- Não apareceu etapa de upload de documento.

## Resultado

Aprovado em QA em 03/12/2026 (Windows, Chromium, `standard`), desfecho REGISTRO ENVIADO.

## Não coberto

Landing page, validações negativas, viewport mobile e execução no GitHub Actions.
