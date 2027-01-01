# Caieiras Pesca

Site-catálogo da Caieiras Pesca, loja de pesca da Grande Vitória/ES. HTML, CSS e JavaScript puro, sem etapa de compilação, com carrinho persistente e pedido finalizado pelo WhatsApp.

## Identidade visual

O site desce como a linha do pescador: céu amarelo, mar azul, fundo escuro.

- Cores (dos logos): azul `#32699f`, laranja `#d37f27`, amarelo `#eec81d`, marrom `#503715`, mais os azuis de apoio em `css/styles.css`.
- Letras: Londrina Solid (títulos) e Instrument Sans (texto), servidas do próprio site em `assets/fontes/`.
- `assets/marca/robalo.svg`: ilustração do robalo usada na abertura e nas categorias.

## Estrutura

```
index.html              Página inicial
<categoria>.html        Uma página por categoria (GERADAS, não editar à mão)
css/styles.css          Estilos
js/data.js              Catálogo (GERADO, não editar à mão)
js/cart.js              Carrinho e mensagem do WhatsApp
js/ui.js                Topo, rodapé, catálogo, busca, pop-up e mapa
js/icons.js             Ícones SVG
assets/marca/           Logos reduzidos para a web e ilustrações
assets/produtos/        Fotos dos produtos
vendor/leaflet/         Biblioteca do mapa
Logo/, imagens/         Originais (não são publicados)
gerar_dados.py          Gera js/data.js, copia fotos e cria as páginas de categoria
Catalogo_Produtos.xlsx  Fonte dos produtos
amplify.yml             Publicação no AWS Amplify
```

## Atualizar o catálogo

1. Edite `Catalogo_Produtos.xlsx` (`CATEGORIA | PRODUTO | DESCRIÇÃO | VALOR | PASTA_IMAGENS | TAG | PRECO_PROMO`).
   - `TAG`: `Em estoque` (padrão), `Promoção` ou `Indisponível`. Indisponível fica em cinza, sem compra, com "Consultar no WhatsApp".
   - `PRECO_PROMO`: só vale se for menor que `VALOR`. O produto ganha destaque na faixa laranja da página inicial.
2. Rode `python gerar_dados.py`.
3. Faça commit e push.

Ao mudar CSS ou JS, troque o `?v=` em `index.html` e o `ASSET_VER` em `gerar_dados.py` para o navegador baixar a versão nova.

## Dados da loja

- Coordenadas e redes sociais: objeto `STORE` em `js/ui.js`. Instagram e Facebook só aparecem no rodapé quando o link estiver preenchido.
- Endereço e horário: seção `#mapa` em `index.html` (endereço também em `STORE`).
- WhatsApp: `WHATSAPP_PHONE` em `js/cart.js`, `STORE.phoneRaw` em `js/ui.js` e seção `#mapa` em `index.html`.
- Depoimentos: seção `#depoimentos` em `index.html`. Os atuais são textos de exemplo; troque por relatos reais antes de publicar.

## Publicação (AWS Amplify)

1. No Amplify, crie um app a partir deste repositório e escolha a branch `main`.
2. O Amplify lê o `amplify.yml`, que publica só os arquivos do site. Não há servidor nem variáveis de ambiente.
3. Cada push na branch publica de novo.
