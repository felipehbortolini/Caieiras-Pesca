# Caieiras Pesca

Site-catálogo da Caieiras Pesca, loja de pesca da Grande Vitória/ES. HTML, CSS e JavaScript puro, sem etapa de compilação, com carrinho persistente e pedido finalizado pelo WhatsApp.

## Identidade visual

A loja vem primeiro: abertura curta com a foto da garça e o mar em 3D, e os produtos logo abaixo. Comandos no padrão do macOS (barra de vidro, menus que nascem do botão, respostas em mola).

- `js/cena.js`: cena 3D da abertura (WebGL2, sem bibliotecas). Roteiro de 4,3 segundos: o pescador arremessa, a câmera mergulha com a isca até o fundo do mar, a garateia engata na argola da seção Produtos e ele a iça até a tela. A seção é o HTML normal (`#produtos`): o script só move o `transform` dela, então o lugar no layout, o SEO e os cliques não mudam.
  - Os tempos ficam no começo do Roteiro (`ARMA`, `AGUA`, `FISGA`, `PUXA`, `FIM`), o caminho da câmera em `CAMERA` e o da seção em `ICA`. No CSS, `--topo` diz onde a seção para.
  - Não prende a rolagem: rolar, tocar ou teclar acelera; clicar em "Ver produtos" encerra. Roda ao abrir ou recarregar a página inicial, e não ao voltar de outra página do site.
  - Sem WebGL2, com economia de dados, com movimento reduzido ou se a cena não carregar em 4 s, os produtos aparecem no lugar sem o roteiro. Fora da tela, a cena para.
  - Para conferir um instante no console: `CENA.quadro(2.1)`.
- `ferramentas/isca.py`: gera a isca, a argola, as pedras, as algas e a textura da areia. `ferramentas/barco.py`: gera o barco e o pescador.
- `js/efeitos.js`: brilho e inclinação pelo ponteiro, entrada das seções e skeleton das fotos. Nada roda durante a rolagem.
- `assets/cena/`: foto, fundo, texturas e modelos 3D. O barco e o pescador foram modelados para a loja por `ferramentas/barco.py`. O peixe é o BarramundiFish, dos exemplos glTF da Khronos (CC0). O ícone do WhatsApp vem do Simple Icons (CC0).
- Cores (dos logos): azul `#32699f`, laranja `#d37f27`, amarelo `#eec81d`, marrom `#503715`, mais os azuis de apoio em `css/styles.css`.
- Letras: Londrina Solid (títulos) e Instrument Sans (texto), servidas do próprio site em `assets/fontes/`.

## Estrutura

```
index.html              Página inicial (o trecho dos produtos é GERADO)
produto-<id>.html       Uma página por produto (GERADAS)
<categoria>.html        Uma página por categoria (GERADAS, não editar à mão)
css/styles.css          Estilos
js/data.js              Catálogo (GERADO, não editar à mão)
js/cart.js              Carrinho e mensagem do WhatsApp
js/ui.js                Topo, rodapé, filtros, busca, pop-up e mapa
js/icons.js             Ícones SVG
js/cena.js              Cena 3D da abertura
js/efeitos.js           Animações e skeleton loading
assets/cena/            Foto, texturas e modelos da cena 3D
404.html                Página não encontrada
assets/marca/           Logos reduzidos para a web, foto e mapa de apoio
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
   - `PRECO_PROMO`: só vale se for menor que `VALOR`. O produto aparece primeiro na lista, com o desconto.
2. Rode `python gerar_dados.py` (uma vez antes: `pip install openpyxl pillow`). Ele cria as fotos em WebP e escreve os produtos no HTML.
3. Faça commit e push.

Ao mudar CSS ou JS, troque o `ASSET_VER` em `gerar_dados.py` e rode o gerador: ele atualiza o `?v=` de todas as páginas.

## Google

Com o domínio definido, preencha `SITE_URL` em `gerar_dados.py` e rode de novo. Isso cria o `sitemap.xml`, os endereços canônicos e os dados de cada produto (preço e disponibilidade) para a busca. Categorias sem produto ficam fora do índice até receberem o primeiro.

## Dados da loja

- Coordenadas e redes sociais: objeto `STORE` em `js/ui.js`. Instagram e Facebook só aparecem no rodapé quando o link estiver preenchido.
- Endereço e horário: seção `#mapa` em `index.html` (endereço também em `STORE`).
- WhatsApp: `WHATSAPP_PHONE` em `js/cart.js`, `STORE.phoneRaw` em `js/ui.js` e seção `#mapa` em `index.html`.
- Depoimentos: seção `#depoimentos` em `index.html`. Os atuais são textos de exemplo; troque por relatos reais antes de publicar.

## Publicação (AWS Amplify)

1. No Amplify, crie um app a partir deste repositório e escolha a branch `main`.
2. O Amplify lê o `amplify.yml`, que publica só os arquivos do site. Não há servidor nem variáveis de ambiente.
3. Cada push na branch publica de novo.
