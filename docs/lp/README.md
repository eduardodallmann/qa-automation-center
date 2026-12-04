# Regressivo da LP de cadastro

Casos em QA para os 7 países, somente desktop. Nada é enviado: nenhum lead é criado.

| Cenário        | O que valida                                                         |
| -------------- | -------------------------------------------------------------------- |
| `carregamento` | resposta, idioma, título da aba e títulos                            |
| `imagens`      | imagens da Natura/Avon carregam e são as mesmas da referência        |
| `textos`       | textos visíveis iguais à referência (o formulário fica fora)         |
| `links`        | destinos iguais à referência e links da Natura/Avon respondem        |
| `botoes`       | botões de cadastro levam ao formulário ou abrem o cadastro do país   |
| `formulario`   | avanço desabilitado vazio e habilitado com dados sintéticos e aceite |
| `faq`          | cada pergunta abre; pergunta e resposta iguais à referência          |
| `videos`       | cada vídeo abre e existe no YouTube; lista igual à referência        |
| `visual`       | página inteira igual à imagem de referência da máquina               |
| `invalido-*`   | por campo: mensagem do valor inválido e avanço desabilitado          |

## Execução

```bash
pnpm qa:run -- --tag lp-regressivo --environment lp-cadastro-qa   # tudo (cerca de 15 min)
pnpm qa:run -- --tag pe --environment lp-cadastro-qa              # um país
pnpm qa:run -- --tag lp-imagens --environment lp-cadastro-qa      # um cenário
pnpm qa:run -- --test lp-br-formulario --environment lp-cadastro-qa
```

## Referência de conteúdo

Fica em `packages/automation/support/lp/conteudo/` e é o retrato do que estava em QA em 03/12/2026. Ela não prova que o conteúdo está certo, só que mudou ou não. Quando a mudança for esperada, atualize o país, revise o diff e versione:

```powershell
$env:QA_LP_ATUALIZAR=1; pnpm qa:run -- --test lp-pe-carregamento --environment lp-cadastro-qa
Remove-Item Env:QA_LP_ATUALIZAR
```

## Comparação visual

As imagens ficam em `.local-artifacts/lp-visual/`, fora do Git (o repositório é público e não aceita PNG). Em uma máquina sem elas o caso é ignorado; grave com `QA_LP_ATUALIZAR=1` e `--tag lp-visual`. No México, repita até gravar as três variantes. A tolerância é de 0,1% dos pixels.

## Valores inválidos

Os valores e mensagens esperados ficam em `support/lp/invalidos.ts`. Validado em QA em 04/12/2026 (documento nos 7 países; nome e celular em BR, PE e MX). Exceção: no Peru os casos esperam espanhol ("Documento inválido para el tipo seleccionado" e "campo obligatorio"). Enquanto a LP mostrar português, os casos `lp-pe-invalido-*` reprovam: é um defeito conhecido.

Fora dos casos: CPF (BR) e RUT (CL) com dígito verificador errado deixam o botão habilitado e são rejeitados no envio ("CPF incorreto. Confira os números." e "RUT incorrecto. Revisa los números y el dígito final."), conferido em QA em 04/12/2026. AR e PE (DNI) validam só o formato.

## Particularidades observadas

- BR, PE e MX têm formulário na LP; AR, CO, CL e EC abrem o cadastro em nova aba.
- O MX sorteia o formato por visita (Canary): `control` (sem formulário, botões abrem o cadastro), `with-document` e `without-document`. Há uma referência por formato e cada execução testa só o sorteado. Para atualizar, repita até gravar os três.
- Sem janela visível, o formulário da LP não carregou (erro de CORS no `hero-form`) e o accounts-qa respondeu 403. Por isso o Chromium abre visível fora do CI. No GitHub Actions estes casos não foram validados e a expectativa é de falha. A causa não foi confirmada.
- O limite global da execução passou para 25 minutos. O job do GitHub Actions continua com 12.

## Não coberto

Envio do formulário, reprodução do vídeo (só abertura e disponibilidade), web mobile e produção.
