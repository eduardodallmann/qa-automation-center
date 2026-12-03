# Autocadastro Peru (PE)

- Teste: `autocadastro-pe-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=pe`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

document, name, phone (com código), region-comuna (Región, Departamento, Provincia, Distrito), email, birthday, gender, address, document-upload, password e resultado.

## Diferenças em relação ao Equador

- Quatro listas de localização.
- O upload pergunta o tipo de documento; é usado "DNI Electrónico con chip adelante", o mesmo da automação Robot do time.
- Documento gerado com o template `dni_pe` e apenas o primeiro sobrenome. Com a opção "DNI convencional (azul)" e os dois sobrenomes, o reverso foi recusado ("No pudimos leer la imagen"); as duas mudanças foram feitas juntas, então não se sabe qual resolveu.

## Resultado

Aprovado em QA em 03/12/2026 com evidência `standard` (3,3 min), desfecho REGISTRO ENVIADO.

## Não coberto

Landing page, outros tipos de DNI, validações negativas, viewport mobile e execução no GitHub Actions.
