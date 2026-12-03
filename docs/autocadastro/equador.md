# Autocadastro Equador (EC)

- Teste: `autocadastro-ec-cadastro-completo`
- Ambiente: `autocadastro-qa` (somente QA)
- Entrada: direta, `/document?company=natura&country=ec`. A landing page não é coberta.

## Etapas observadas em QA (03/12/2026)

A automação decide a próxima etapa pela URL (e pelo campo visível em `/document`).

| Ordem | Etapa                                                   | Ação                                         |
| ----- | ------------------------------------------------------- | -------------------------------------------- |
| 1     | document                                                | Cédula sintética e aceite                    |
| 2     | identity-validation                                     | Mock Equifax: "Resposta Correta" em todas    |
| 3     | name                                                    | Nome                                         |
| 4     | phone                                                   | Telefone e código, quando pedido             |
| 5     | region-comuna                                           | Provincia, Cantón, Parroquia                 |
| 6     | email, birthday, gender, marital-status, funds, address | Preenchimento                                |
| 7     | document-upload                                         | Frente e reverso gerados, enviados pela tela |
| 8     | password                                                | Senha e confirmação                          |
| 9     | phone-validator                                         | Código por SMS ou WhatsApp                   |
| 10    | resultado                                               | APROVADO, REJEITADO ou REGISTRO ENVIADO      |

Os três desfechos contam como sucesso do fluxo. O resultado obtido fica na anotação `resultado` e no log.

## Comportamentos relevantes para a automação

- O aceite marcado antes da hidratação não habilita "Continuar"; o teste remarca a caixa.
- Uma senha sintética longa (cerca de 18 caracteres) deixou "Continuar" desabilitado; com 10 caracteres passou. A regra exata não foi confirmada.
- No reverso, o botão "enviar reverso" abre o seletor de arquivo diretamente.
- Não é usada a transição de substatus por API nem chaves de API.

## Não coberto

Landing page, validações negativas por campo, biometria, e-mail de boas-vindas, viewport mobile e execução no GitHub Actions (configurada, ainda não executada).
