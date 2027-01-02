# -*- coding: utf-8 -*-
"""
Gerador de dados do catalogo Caieiras Pesca.

Le o arquivo Catalogo_Produtos.xlsx, copia as imagens de cada produto e as logos
para a pasta assets/ e gera o arquivo js/data.js consumido pelo site estatico.

Tambem escreve os produtos direto no HTML (pagina inicial, categorias e uma pagina
por produto), para o site abrir rapido e o Google ler nomes e precos.

Instale uma vez:   pip install openpyxl pillow
Rode sempre que atualizar o Excel ou adicionar imagens:
    python gerar_dados.py
"""
from __future__ import annotations

import hashlib
import html
import json
import re
import shutil
import unicodedata
from pathlib import Path, PureWindowsPath

import openpyxl
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent

# Endereco final do site, sem barra no fim (ex.: "https://www.seudominio.com.br").
# Vazio: canonical, sitemap e dados de produto ficam de fora, porque exigem URL completa.
SITE_URL = ""

EXCEL = ROOT / "Catalogo_Produtos.xlsx"
LOGO_SRC = ROOT / "Logo"
ASSETS = ROOT / "assets"
PROD_ASSETS = ASSETS / "produtos"
LOGO_ASSETS = ASSETS / "logo"
DATA_JS = ROOT / "js" / "data.js"

IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}

# Ordem oficial das categorias no menu (todas, mesmo sem produtos ainda).
CATEGORIAS = [
    "Varas",
    "Molinetes",
    "Iscas",
    "Linhas",
    "Vestuário",
    "Facas",
    "Coolers",
    "Acessórios de Pesca",
]

# Logos relevantes -> nome limpo no site.
LOGO_MAP = {
    "Logo Horizontal .png": "logo-horizontal.png",
    "Logo Horizontal branco.png": "logo-horizontal-branco.png",
    "Logo Horizontal preto.png": "logo-horizontal-preto.png",
    "isotipo.png": "isotipo.png",
    "isotipo branco.png": "isotipo-branco.png",
    "isotipo preto.png": "isotipo-preto.png",
    "logo vertical.png": "logo-vertical.png",
    "logo vertical branco.png": "logo-vertical-branco.png",
    "logotipo.png": "logotipo.png",
    "logotipo branco.png": "logotipo-branco.png",
}


def slug(value: str) -> str:
    value = unicodedata.normalize("NFKD", str(value))
    value = value.encode("ascii", "ignore").decode("ascii")
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def norm(value) -> str:
    """Normaliza texto p/ comparação: sem acento, maiúsculo, só alfanumérico."""
    value = unicodedata.normalize("NFKD", str(value or ""))
    value = value.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^A-Za-z0-9]+", "", value).upper()


def find_col(header_norm: list[str], *candidates: str):
    """Acha índice da coluna cujo cabeçalho começa por algum candidato."""
    for cand in candidates:
        for i, h in enumerate(header_norm):
            if h.startswith(cand):
                return i
    return None


def normalize_tag(value) -> str:
    n = norm(value)
    if not n:
        return "em-estoque"  # padrão: em estoque
    if "INDISPON" in n:
        return "indisponivel"
    if "PROMO" in n or "OFERTA" in n:
        return "promocao"
    if "ESTOQUE" in n:
        return "em-estoque"
    return "em-estoque"


def copy_logos() -> None:
    LOGO_ASSETS.mkdir(parents=True, exist_ok=True)
    for src_name, dst_name in LOGO_MAP.items():
        src = LOGO_SRC / src_name
        if src.exists():
            shutil.copy2(src, LOGO_ASSETS / dst_name)
        else:
            print(f"  [aviso] logo nao encontrada: {src_name}")


def find_folder(value) -> Path | None:
    """A planilha traz o caminho do PC; em outra maquina, procura em imagens/ do projeto."""
    folder = Path(str(value))
    if folder.is_dir():
        return folder
    parts = PureWindowsPath(str(value)).parts
    low = [p.lower() for p in parts]
    if "imagens" not in low:
        return None
    cur = ROOT / "imagens"
    for part in parts[len(low) - low[::-1].index("imagens"):]:
        cur = next((d for d in cur.iterdir() if d.is_dir() and d.name.lower() == part.lower()), None) if cur.is_dir() else None
        if cur is None:
            return None
    return cur


def collect_images(folder: Path | None, cat_slug: str, prod_slug: str) -> list[dict]:
    """Gera WebP em dois tamanhos e ignora fotos repetidas."""
    if folder is None:
        raise SystemExit(f"ERRO: pasta de imagens nao encontrada para '{prod_slug}'. Nada foi alterado no catalogo.")
    dest = PROD_ASSETS / cat_slug / prod_slug
    dest.mkdir(parents=True, exist_ok=True)
    fotos, vistos = [], set()
    for img in sorted(folder.iterdir()):
        if not (img.is_file() and img.suffix.lower() in IMG_EXTS):
            continue
        digest = hashlib.md5(img.read_bytes()).hexdigest()
        if digest in vistos:
            continue
        vistos.add(digest)
        im = ImageOps.exif_transpose(Image.open(img)).convert("RGB")
        base = f"{prod_slug}-{len(fotos) + 1}"
        for suf, largura in (("", 1000), ("-p", 480)):
            v = im if im.width <= largura else im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
            v.save(dest / f"{base}{suf}.webp", quality=80, method=6)
            if not suf:
                w, h = v.size
        rel = f"assets/produtos/{cat_slug}/{prod_slug}/{base}"
        fotos.append({"g": f"{rel}.webp", "p": f"{rel}-p.webp", "w": w, "h": h})
    if not fotos:
        raise SystemExit(f"ERRO: nenhuma foto em {folder} para '{prod_slug}'.")
    manter = {Path(f[k]).name for f in fotos for k in "gp"}
    for velho in dest.iterdir():
        if velho.name not in manter:
            velho.unlink()
    return fotos


def recorte(prod_slug: str) -> dict:
    """Produto com recorte (ferramentas/recortar.py) aparece sendo fisgado na abertura."""
    f = ROOT / "assets" / "cena" / "recortes" / f"{prod_slug}.webp"
    if not f.exists():
        return {}
    alfa = Image.open(f).convert("RGBA").crop((0, 0, 512, 512)).getchannel("A").point(lambda v: 255 * (v > 127))
    return {"recorte": f"assets/cena/recortes/{f.name}", "recorteAlto": round(alfa.getbbox()[3] / 512, 3)}


# Bump a cada deploy para forçar o navegador a baixar CSS/JS novos (anti-cache)
ASSET_VER = "20270105"
WHATS = "https://wa.me/5527996209785"
LOCAL = "Vitória/ES"

# Mesmo texto do pop-up de produto (NOTAS em js/ui.js)
NOTAS = """<dl class="pm-note">
          <div><dt>Retirada</dt><dd>Rua Felicidade Correa dos Santos, 910, São Pedro. Segunda a sábado, das 8h às 19h.</dd></div>
          <div><dt>Entrega</dt><dd>Valor e prazo combinados no WhatsApp, antes de você pagar.</dd></div>
          <div><dt>Pagamento</dt><dd>Combinado no WhatsApp.</dd></div>
        </dl>"""
PAR = {"varas": "molinetes", "molinetes": "varas"}  # vara pede molinete e vice-versa

# slug: (nome na busca do Google, frase da pagina)
CAT_INFO = {
    "varas": ("Varas de pesca", "Ação rápida, média e pesada"),
    "molinetes": ("Molinetes de pesca", "Para a sua próxima pescaria"),
    "iscas": ("Iscas de pesca", "Artificiais e naturais"),
    "linhas": ("Linhas de pesca", "Multifilamento e nylon"),
    "vestuario": ("Roupas de pesca", "Camisas, bonés e proteção"),
    "facas": ("Facas de pesca", "Corte e filetagem"),
    "coolers": ("Coolers para pesca", "Caixas térmicas"),
    "acessorios-de-pesca": ("Acessórios de pesca", "Tudo para sua pescaria"),
}

PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>'
SETAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 9.5 12 5.5l4 4M8 14.5l4 4 4-4"/></svg>'

e = html.escape


def brl(v: float) -> str:
    return "R$\u00a0" + f"{v:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")


def preco(p: dict) -> str:
    return f"{brl(p['precoPromo'])} <s>{brl(p['valor'])}</s>" if p["precoPromo"] else brl(p["valor"])


def img(p: dict, i: int, sizes: str, extra: str) -> str:
    f = p["fotos"][i]
    alt = p["nome"] + (f", foto {i + 1}" if i else "")
    return (f'<img src="{f["g"]}" srcset="{f["p"]} 480w, {f["g"]} {f["w"]}w" sizes="{sizes}" '
            f'width="{f["w"]}" height="{f["h"]}" alt="{e(alt)}" {extra}>')


def card(p: dict, i: int) -> str:
    fora = p["tag"] == "indisponivel"
    tag = ""
    if fora:
        tag = '<span class="card-tag out">Indisponível</span>'
    elif p["precoPromo"]:
        tag = f'<span class="card-tag">{round((1 - p["precoPromo"] / p["valor"]) * 100)}% off</span>'
    elif p["tag"] == "promocao":
        tag = '<span class="card-tag">Promoção</span>'
    passo = "" if fora else f"""
          <div class="passo" data-passo="{p['id']}">
            <button data-tira="{p['id']}" aria-label="Tirar um {e(p['nome'])} do carrinho">{MINUS}</button><span aria-live="polite"></span>
            <button data-add="{p['id']}" aria-label="Adicionar {e(p['nome'])} ao carrinho">{PLUS}</button>
          </div>"""
    foto = img(p, 0, "(max-width: 760px) 46vw, 320px", 'loading="eager"' if i < 4 else 'loading="lazy"')
    valor = p["precoPromo"] or p["valor"]
    return f"""
        <article class="card{' is-out' if fora else ''}" id="{p['id']}" data-cat="{p['categoriaSlug']}" data-estoque="{0 if fora else 1}" data-promo="{1 if p['precoPromo'] else 0}" data-preco="{valor}">
          <div class="card-foto"><div class="card-pic">{foto}{tag}</div>{passo}</div>
          <div class="card-body">
            <h3><a href="produto-{p['id']}.html" data-open="{p['id']}">{e(p['nome'])}</a></h3>
            <div class="card-price">{preco(p)}</div>
            <p>{e(p['descricao'])}</p>
          </div>
        </article>"""


def grade(produtos: list[dict], filtros: list[tuple[str, str]]) -> str:
    ordem = sorted(produtos, key=lambda p: (p["tag"] == "indisponivel", not p["precoPromo"]))
    botoes = "".join(f'<button data-filter="{k}" aria-pressed="{"true" if k == "todos" else "false"}">{e(n)}</button>' for k, n in filtros)
    barra = f'<div class="filters" role="group" aria-label="Filtrar"><i class="pilula"></i>{botoes}</div>' if len(filtros) > 2 or any(p["tag"] == "indisponivel" for p in produtos) else ""
    return f"""
      <div class="tools">
        {barra}
        <label class="sort">Ordenar
          <span><select id="cat-sort">
            <option value="rel">Relevância</option>
            <option value="menor">Menor preço</option>
            <option value="maior">Maior preço</option>
            <option value="az">Nome (A a Z)</option>
          </select>{SETAS}</span>
        </label>
      </div>
      <div class="grid" id="grade">{"".join(card(p, i) for i, p in enumerate(ordem))}
      </div>
      <p class="none" id="nada" hidden>Nenhum produto com esse filtro.</p>"""


def ld(obj) -> str:
    return '\n  <script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def trilha(*itens: tuple[str, str]) -> str:
    """BreadcrumbList; exige SITE_URL."""
    if not SITE_URL:
        return ""
    return ld({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": f"{SITE_URL}/{u}"} for i, (n, u) in enumerate(itens)]})


def endereco(arq: str, foto: str) -> str:
    if not SITE_URL:
        return ""
    return (f'\n  <link rel="canonical" href="{SITE_URL}/{arq}">\n  <meta property="og:url" content="{SITE_URL}/{arq}">'
            f'\n  <meta property="og:image" content="{SITE_URL}/{foto}">')


PAGINA = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{titulo}</title>
  <meta name="description" content="{desc}">{robots}
  <meta name="theme-color" content="#0a2238">
  <meta property="og:title" content="{titulo}">
  <meta property="og:description" content="{desc}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">{extra}
  <link rel="icon" href="assets/marca/icone.png">
  <link rel="apple-touch-icon" href="assets/marca/icone.png">
  <link rel="preload" href="assets/fontes/londrina-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="css/styles.css?v={ver}">
  <script>document.documentElement.classList.add("js")</script>
</head>
<body data-page="{tipo}">
  <main id="conteudo">{corpo}
  </main>
  <script defer src="js/icons.js?v={ver}"></script>
  <script defer src="js/data.js?v={ver}"></script>
  <script defer src="js/cart.js?v={ver}"></script>
  <script defer src="js/ui.js?v={ver}"></script>
  <script defer src="js/efeitos.js?v={ver}"></script>
</body>
</html>
"""


def categorias_nav(categorias: list[dict], produtos: list[dict], atual: str) -> str:
    links = []
    for c in categorias:
        if c["slug"] == atual:
            continue
        n = sum(p["categoriaSlug"] == c["slug"] for p in produtos)
        links.append(f'<a href="{c["slug"]}.html"{"" if n else " class=\"soon\""}>{e(c["nome"])}<small>{n or "em breve"}</small></a>')
    return f"""
    <section class="cats" aria-labelledby="cats-t">
      <div class="wrap">
        <h2 id="cats-t">Outras categorias</h2>
        <nav class="cats-list" aria-label="Categorias">{" ".join(links)}</nav>
      </div>
    </section>"""


def write_pages(produtos: list[dict], categorias: list[dict]) -> None:
    sitemap = [""]

    # Pagina inicial: so o trecho entre os marcadores e gerado
    index = ROOT / "index.html"
    txt = index.read_text(encoding="utf-8")
    com = [c for c in categorias if any(p["categoriaSlug"] == c["slug"] for p in produtos)]
    filtros = [("todos", "Todos")] + [(c["slug"], c["nome"].replace(" de Pesca", "")) for c in com]
    a, b = "<!-- produtos:inicio (gerado por gerar_dados.py) -->", "<!-- produtos:fim -->"
    i, j = txt.index(a) + len(a), txt.index(b)
    txt = txt[:i] + grade(produtos, filtros) + "\n      " + txt[j:]
    a, b = "<!-- endereco:inicio -->", "<!-- endereco:fim -->"
    i, j = txt.index(a) + len(a), txt.index(b)
    txt = txt[:i] + endereco("", "assets/cena/foto.webp") + txt[j:]
    txt = re.sub(r"\?v=\d+", f"?v={ASSET_VER}", txt)
    index.write_text(txt, encoding="utf-8")
    nf = ROOT / "404.html"
    nf.write_text(re.sub(r"\?v=\d+", f"?v={ASSET_VER}", nf.read_text(encoding="utf-8")), encoding="utf-8")

    for c in categorias:
        slg, nome = c["slug"], c["nome"]
        busca, frase = CAT_INFO.get(slg, (nome, ""))
        prods = [p for p in produtos if p["categoriaSlug"] == slg]
        if prods:
            desc = f"{busca} em {LOCAL}: {', '.join(p['nome'] for p in prods)}. Veja fotos e preços, monte o pedido e envie pelo WhatsApp."
            filtros = [("todos", "Todos"), ("em-estoque", "Em estoque")] + ([("promocao", "Promoção")] if any(p["precoPromo"] for p in prods) else [])
            conteudo = grade(prods, filtros)
            sitemap.append(f"{slg}.html")
        else:
            desc = f"{busca} na Caieiras Pesca, loja de pesca em {LOCAL}. Pergunte pelo WhatsApp o que já tem na loja."
            conteudo = f"""
      <div class="soon-box">
        <h2>Em breve por aqui</h2>
        <p>Ainda não cadastramos produtos em {e(nome)}. Fale com a gente no WhatsApp: talvez a loja já tenha o que você procura.</p>
        <a class="btn btn-yellow" data-whats="Olá! Estou procurando produtos da categoria {e(nome)}. O que vocês têm na loja?" href="{WHATS}" target="_blank" rel="noopener">Perguntar no WhatsApp</a>
      </div>"""
        corpo = f"""
    <section class="cat-top wrap">
      <nav class="trilha" aria-label="Você está em"><a href="index.html">Início</a></nav>
      <h1>{e(nome)}</h1>
      <p>{e(frase)}</p>
    </section>
    <section class="catalog wrap">{conteudo}
    </section>""" + categorias_nav(categorias, produtos, slg)
        (ROOT / f"{slg}.html").write_text(PAGINA.format(
            titulo=e(f"{busca} em {LOCAL} | Caieiras Pesca"), desc=e(desc), tipo="categoria", corpo=corpo, ver=ASSET_VER,
            robots="" if prods else '\n  <meta name="robots" content="noindex,follow">',
            extra=endereco(f"{slg}.html", prods[0]["fotos"][0]["g"] if prods else "assets/cena/foto.webp") + trilha(("Início", ""), (nome, f"{slg}.html")),
        ), encoding="utf-8")

    atuais = {f"produto-{p['id']}.html" for p in produtos}
    for velho in ROOT.glob("produto-*.html"):
        if velho.name not in atuais:
            velho.unlink()
    for p in produtos:
        arq = f"produto-{p['id']}.html"
        sitemap.append(arq)
        fora = p["tag"] == "indisponivel"
        valor = p["precoPromo"] or p["valor"]
        acoes = (f'<a class="btn btn-yellow" data-whats="Olá! Tenho interesse no produto &quot;{e(p["nome"])}&quot;. Está disponível?" href="{WHATS}" target="_blank" rel="noopener">Consultar no WhatsApp</a>'
                 if fora else
                 f'<button class="btn btn-yellow" data-add="{p["id"]}">Adicionar ao carrinho</button>'
                 f'<a class="btn btn-ghost" data-whats="Olá! Tenho uma dúvida sobre o produto &quot;{e(p["nome"])}&quot;." href="{WHATS}" target="_blank" rel="noopener">Tirar dúvida</a>')
        rel = [x for x in produtos if x["id"] != p["id"]]
        rel = [x for x in rel if x["tag"] != "indisponivel"]
        rel.sort(key=lambda x: (x["categoriaSlug"] != PAR.get(p["categoriaSlug"]), x["categoriaSlug"] != p["categoriaSlug"]))
        fotos = "".join(img(p, i, "(max-width: 760px) 92vw, 560px", 'fetchpriority="high"' if i == 0 else 'loading="lazy"') for i in range(len(p["fotos"])))
        corpo = f"""
    <section class="produto wrap">
      <nav class="trilha" aria-label="Você está em"><a href="index.html">Início</a><a href="{p['categoriaSlug']}.html">{e(p['categoria'])}</a></nav>
      <div class="produto-fotos">{fotos}</div>
      <div class="produto-info">
        <h1>{e(p['nome'])}</h1>
        <p class="pm-desc">{e(p['descricao'])}</p>
        <div class="pm-price">{preco(p)}{' <span class="pm-state">Indisponível no momento</span>' if fora else ''}</div>
        <div class="pm-actions">{acoes}</div>
        {NOTAS}
      </div>
    </section>
    <section class="catalog wrap" aria-labelledby="rel-t">
      <h2 id="rel-t">{'Monte seu conjunto' if p['categoriaSlug'] in PAR else 'Leve também'}</h2>
      <div class="grid">{"".join(card(x, 9) for x in rel[:4])}
      </div>
    </section>"""
        dados = ""
        if SITE_URL:
            dados = ld({"@context": "https://schema.org", "@type": "Product", "name": p["nome"], "description": p["descricao"],
                        "image": [f"{SITE_URL}/{f['g']}" for f in p["fotos"]],
                        "offers": {"@type": "Offer", "url": f"{SITE_URL}/{arq}", "priceCurrency": "BRL", "price": f"{valor:.2f}",
                                   "availability": "https://schema.org/" + ("OutOfStock" if fora else "InStock")}})
            dados += trilha(("Início", ""), (p["categoria"], f"{p['categoriaSlug']}.html"), (p["nome"], arq))
        (ROOT / arq).write_text(PAGINA.format(
            titulo=e(f"{p['nome']} | Caieiras Pesca, {LOCAL}"),
            desc=e(f"{p['nome']} por {brl(valor)} na Caieiras Pesca. Veja as fotos e peça pelo WhatsApp, com retirada na loja em {LOCAL} ou entrega a combinar."),
            tipo="produto", corpo=corpo, ver=ASSET_VER, robots="", extra=endereco(arq, p["fotos"][0]["g"]) + dados,
        ), encoding="utf-8")

    if SITE_URL:
        urls = "".join(f"  <url><loc>{SITE_URL}/{u}</loc></url>\n" for u in sitemap)
        (ROOT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', encoding="utf-8")
    (ROOT / "robots.txt").write_text("User-agent: *\nAllow: /\n" + (f"\nSitemap: {SITE_URL}/sitemap.xml\n" if SITE_URL else ""), encoding="utf-8")
    print(f"  paginas geradas: {len(categorias)} categorias, {len(produtos)} produtos")


def main() -> None:
    print("Lendo catalogo...")
    wb = openpyxl.load_workbook(EXCEL, data_only=True)
    ws = wb.active

    rows = list(ws.iter_rows(values_only=True))
    header = [str(c).strip() if c is not None else "" for c in rows[0]]
    hn = [norm(c) for c in header]
    print("  colunas:", header)

    col = {
        "categoria": find_col(hn, "CATEGOR"),
        "produto": find_col(hn, "PRODUTO"),
        "descricao": find_col(hn, "DESCRI"),
        "valor": find_col(hn, "VALOR"),
        "pasta": find_col(hn, "PASTA"),
        "tag": find_col(hn, "TAG"),
        "promo": find_col(hn, "PRECOPROMO", "PROMO"),
    }
    if col["tag"] is None or col["promo"] is None:
        print("  [aviso] colunas TAG/PRECO_PROMO nao encontradas no Excel salvo "
              "-> usando padrao 'Em estoque' sem promocao. Salve o Excel e rode de novo.")

    def cell(raw, key):
        i = col[key]
        return raw[i] if (i is not None and i < len(raw)) else None

    def to_float(v):
        if v is None or str(v).strip() == "":
            return None
        try:
            return float(str(v).replace("R$", "").replace(".", "").replace(",", ".").strip()) \
                if isinstance(v, str) else float(v)
        except (TypeError, ValueError):
            return None

    produtos = []
    for raw in rows[1:]:
        if raw is None or all(c is None for c in raw):
            continue
        produto = cell(raw, "produto")
        if not produto:
            continue
        categoria = cell(raw, "categoria")
        cat_slug = slug(categoria)
        prod_slug = slug(produto)
        imgs = collect_images(find_folder(cell(raw, "pasta")), cat_slug, prod_slug)
        valor = to_float(cell(raw, "valor")) or 0.0
        promo = to_float(cell(raw, "promo"))
        tag = normalize_tag(cell(raw, "tag"))
        # promo só vale se for menor que o valor cheio
        if promo is not None and not (0 < promo < valor):
            promo = None
        produtos.append(
            {
                "id": prod_slug,
                "categoria": str(categoria).strip(),
                "categoriaSlug": cat_slug,
                "nome": str(produto).strip(),
                "descricao": (str(cell(raw, "descricao")).strip() if cell(raw, "descricao") else ""),
                "valor": valor,
                "precoPromo": promo,
                "tag": tag,
                "imagens": [f["g"] for f in imgs],
                **recorte(prod_slug),
                "fotos": imgs,
            }
        )
        print(f"  + {produto} [{tag}{', promo ' + str(promo) if promo else ''}] ({len(imgs)} img)")

    categorias = [{"nome": c, "slug": slug(c)} for c in CATEGORIAS]

    write_pages(produtos, categorias)
    copy_logos()
    dados = [{k: v for k, v in p.items() if k != "fotos"} for p in produtos]

    DATA_JS.parent.mkdir(parents=True, exist_ok=True)
    payload = (
        "// Arquivo gerado automaticamente por gerar_dados.py — NAO editar a mao.\n"
        "// Atualize o Excel/imagens e rode `python gerar_dados.py`.\n"
        "window.CAIEIRAS_DATA = {\n"
        f"  categorias: {json.dumps(categorias, ensure_ascii=False, indent=2)},\n"
        f"  produtos: {json.dumps(dados, ensure_ascii=False, indent=2)}\n"
        "};\n"
    )
    DATA_JS.write_text(payload, encoding="utf-8")
    print(f"\nOK: {len(produtos)} produtos, {len(categorias)} categorias -> {DATA_JS}")


if __name__ == "__main__":
    main()
