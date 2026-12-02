# Testes públicos Natura

Inspeção real em 02/12/2026, Chromium headless, desktop 1440×900, sem conta ou dados pessoais. Home HTTP 200.

Observados: header sem main semântico; link de logo com nome acessível «logotipo Natura»; busca com placeholder «o que está buscando hoje?» e botão «buscar»; menu Perfumaria com submenu Alta perfumaria. Cards têm data-testid product-card-NATBRA-*, product-card-title e links /p/. Busca navega para /s/produtos?busca=Kaiak.

Não usar main a como locator: a página observada não possui main. Submissão pelo botão acessível evita assumir comportamento de Enter. Categoria usa submenu real observado. Identidade do produto é capturada do card, nunca SKU/preço fixo.

Três IDs de negócio: natura-home, natura-search, natura-product-details. Um worker, zero retries, contextos independentes, sem carrinho/login/checkout. Bloqueio 403/429/503 ou desafio reconhecido vira diagnóstico BLOQUEIO_EXTERNO. Não contornar proteção. Falta de produto ou mudança de DOM é falha explícita. Resultados reais serão registrados no relatório de validação.

## Busca após hidratação

O trace real de Actions demonstrou duas fases: header SSR com aria-label «Estou buscando por...» e header cliente com «O que está buscando hoje? Buscar.». O clique neste último abre um dialog acessível «buscar», com textbox próprio («Estou buscando por... Digite...»), placeholder «estou buscando por creme» e botão buscar. Preencher o header antes de o diálogo abrir perde o termo. O teste aguarda o header cliente, abre o diálogo e preenche seu textbox visível antes de submeter. URL/contexto e card Kaiak continuam obrigatórios. Sem sleeps fixos e sem retry de negócio.
