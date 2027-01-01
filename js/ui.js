/* Caieiras Pesca: monta topo, rodapé, painéis, catálogo e mapa. */
(function () {
  "use strict";

  const DATA = window.CAIEIRAS_DATA || { produtos: [], categorias: [] };
  const brl = window.brl;
  const priceOf = window.priceOf;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = (s) =>
    String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Dados da loja ---- */
  const STORE = {
    name: "Caieiras Pesca",
    tagline: "Feito por filhos de pescador, pra quem vive a pesca.",
    phoneDisplay: "(27) 99620-9785",
    phoneRaw: "5527996209785",
    addressLine: "Rua Felicidade Correa dos Santos, 910",
    lat: -20.2801272,
    lng: -40.3344564,
    // Preencha com o link completo do perfil; vazio = não aparece no rodapé
    instagram: "https://www.instagram.com/caieiraspesca/",
    facebook: "",
  };
  const WHATS = `https://wa.me/${STORE.phoneRaw}`;

  const CAT_DESC = {
    varas: "Ação rápida, média e pesada",
    molinetes: "Molinetes e carretilhas",
    iscas: "Artificiais e naturais",
    linhas: "Multifilamento e nylon",
    vestuario: "Camisas, bonés e proteção",
    facas: "Corte e filetagem",
    coolers: "Caixas térmicas",
    "acessorios-de-pesca": "Tudo para sua pescaria",
  };

  const byCat = (slug) => DATA.produtos.filter((p) => p.categoriaSlug === slug);
  const byId = (id) => DATA.produtos.find((p) => p.id === id);
  const photos = (p) => (p.imagens && p.imagens.length ? p.imagens : ["assets/marca/isotipo.webp"]);
  const off = (p) => Math.round((1 - p.precoPromo / p.valor) * 100);
  const isOut = (p) => p.tag === "indisponivel";
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* ---------- Estrutura comum ---------- */
  function catLinks(skip) {
    return DATA.categorias
      .filter((c) => c.slug !== skip)
      .map((c) => {
        const n = byCat(c.slug).length;
        return `<a href="${c.slug}.html"${n ? "" : ' class="soon"'}>${esc(c.nome)}<small>${n || "em breve"}</small></a>`;
      })
      .join(" ");
  }

  function buildHeader() {
    const el = document.createElement("header");
    el.className = "top";
    el.innerHTML = `
      <div class="wrap top-in">
        <a class="top-logo" href="index.html" aria-label="Caieiras Pesca, página inicial">
          <img src="assets/marca/logo-horizontal-branco.webp" alt="" width="640" height="171">
        </a>
        <nav class="top-links" aria-label="Principal">
          <a href="index.html#produtos">Produtos</a>
          <a href="index.html#sobre">Quem somos</a>
          <a href="index.html#depoimentos">Depoimentos</a>
          <a href="index.html#mapa">Onde estamos</a>
        </nav>
        <div class="top-acts">
          <button class="ic" data-search-open aria-label="Buscar produtos">${ICON("search")}</button>
          <button class="ic" data-cart-open aria-label="Abrir carrinho">${ICON("cart")}<span class="cart-count"></span></button>
          <button class="top-menu" data-menu-open aria-label="Abrir menu de categorias">${ICON("menu")}<span>Categorias</span></button>
        </div>
      </div>`;
    document.body.prepend(el);
    const skip = document.createElement("a");
    skip.className = "skip";
    skip.href = "#conteudo";
    skip.textContent = "Ir para o conteúdo";
    document.body.prepend(skip);
  }

  function buildFooter() {
    const social = [["Instagram", STORE.instagram], ["Facebook", STORE.facebook]]
      .filter(([, url]) => url)
      .map(([n, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${n}</a></li>`)
      .join("");
    const el = document.createElement("footer");
    el.className = "foot";
    el.innerHTML = `
      <div class="wrap">
        <div class="foot-grid">
          <p class="foot-tag">${STORE.tagline}</p>
          <ul class="two">${DATA.categorias.map((c) => `<li><a href="${c.slug}.html">${esc(c.nome)}</a></li>`).join("")}</ul>
          <ul>
            <li><a href="${WHATS}" target="_blank" rel="noopener">WhatsApp ${STORE.phoneDisplay}</a></li>
            <li><a href="index.html#mapa">${STORE.addressLine}</a></li>
            <li><a href="index.html#sobre">Quem somos</a></li>
            ${social}
          </ul>
        </div>
        <img class="foot-logo" src="assets/marca/logotipo-branco.webp" alt="Caieiras Pesca" width="1600" height="357" loading="lazy">
        <div class="foot-end">
          <span>© ${new Date().getFullYear()} Caieiras Pesca</span>
          <span>Pesque com responsabilidade. Respeite o defeso.</span>
        </div>
      </div>`;
    document.body.appendChild(el);
  }

  function buildPanels() {
    const el = document.createElement("div");
    el.innerHTML = `
      <button class="cart-bar" id="cart-bar-text" data-cart-open></button>
      <div class="scrim" id="scrim"></div>

      <aside class="sheet" id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <button class="ic" data-menu-close aria-label="Fechar menu">${ICON("close")}</button>
        <nav class="big" aria-label="Categorias">${catLinks()}</nav>
        <nav class="more" aria-label="A loja">
          <a href="index.html">Início</a>
          <a href="index.html#sobre">Quem somos</a>
          <a href="index.html#depoimentos">Depoimentos</a>
          <a href="index.html#mapa">Onde estamos</a>
        </nav>
        <a class="btn btn-yellow" href="${WHATS}" target="_blank" rel="noopener">${ICON("whatsapp")} Falar no WhatsApp</a>
      </aside>

      <aside class="cart-drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-label="Carrinho de compras">
        <div class="cart-top">
          <h2>Seu carrinho</h2>
          <button class="ic" data-cart-close aria-label="Fechar carrinho">${ICON("close")}</button>
        </div>
        <div class="cart-items" id="cart-body"></div>
        <div class="cart-foot" id="cart-foot">
          <textarea id="cart-obs" class="field" rows="2" aria-label="Observação do pedido" placeholder="Observação: cor, tamanho, retirada..."></textarea>
          <div class="cart-sum"><span id="cart-total-count"></span><strong id="cart-total-value"></strong></div>
          <button class="btn btn-yellow wide" data-checkout>${ICON("whatsapp")} Finalizar no WhatsApp</button>
          <div class="cart-links">
            <button data-cart-close>Continuar comprando</button>
            <button data-cart-clear>Limpar carrinho</button>
          </div>
        </div>
      </aside>

      <div class="modal-wrap product" id="product-modal" role="dialog" aria-modal="true" aria-labelledby="pm-name">
        <div class="modal-bg" data-product-close></div>
        <div class="pm-card">
          <button class="ic modal-close" data-product-close aria-label="Fechar">${ICON("close")}</button>
          <div class="pm-gallery">
            <div class="pm-main" id="pm-main"><img id="pm-img" alt=""></div>
            <div id="pm-navs">
              <button class="pm-nav prev" data-pm="-1" aria-label="Foto anterior">${ICON("chevronLeft")}</button>
              <button class="pm-nav next" data-pm="1" aria-label="Próxima foto">${ICON("chevronRight")}</button>
            </div>
            <div class="pm-thumbs" id="pm-thumbs"></div>
          </div>
          <div class="pm-info">
            <span id="pm-cat"></span>
            <h2 id="pm-name"></h2>
            <p class="pm-desc" id="pm-desc"></p>
            <div class="pm-price" id="pm-price"></div>
            <div class="pm-actions" id="pm-actions"></div>
            <p class="pm-note">Pagamento e entrega ou retirada combinados pelo WhatsApp.</p>
            <div class="pm-related" id="pm-related"></div>
          </div>
        </div>
      </div>

      <div class="modal-wrap ask" id="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
        <div class="modal-bg" data-checkout-close></div>
        <div class="modal">
          <button class="ic modal-close" data-checkout-close aria-label="Fechar">${ICON("close")}</button>
          <h2 id="checkout-title">Quase lá!</h2>
          <p>Seu pedido abre pronto no WhatsApp da loja.</p>
          <div class="modal-summary" id="checkout-summary"></div>
          <label for="checkout-name">Como podemos te chamar?</label>
          <input class="field" id="checkout-name" type="text" placeholder="Ex.: João Pescador" autocomplete="name" maxlength="60" aria-describedby="checkout-error">
          <div class="field-error" id="checkout-error" aria-live="assertive"></div>
          <button class="btn btn-yellow wide" data-checkout-confirm>${ICON("whatsapp")} Enviar pedido</button>
        </div>
      </div>

      <div class="modal-wrap search" id="search-overlay" role="dialog" aria-modal="true" aria-label="Buscar produtos">
        <div class="modal-bg" data-search-close></div>
        <div class="modal">
          <button class="ic modal-close" data-search-close aria-label="Fechar">${ICON("close")}</button>
          <h2>Buscar produtos</h2>
          <input class="field" id="search-input" type="search" aria-label="Nome do produto" placeholder="Vara, molinete, alicate..." autocomplete="off">
          <div id="search-results" aria-live="polite"></div>
        </div>
      </div>

      <div class="toast" id="toast" role="status"></div>`;
    while (el.firstChild) document.body.appendChild(el.firstChild);
  }

  /* ---------- Produtos ---------- */
  function priceHTML(p) {
    return p.precoPromo ? `${brl(p.precoPromo)} <s>${brl(p.valor)}</s>` : brl(p.valor);
  }

  function card(p) {
    const tag = isOut(p)
      ? `<span class="card-tag out">Indisponível</span>`
      : p.precoPromo
        ? `<span class="card-tag">${off(p)}% off</span>`
        : p.tag === "promocao" ? `<span class="card-tag">Promoção</span>` : "";
    return `<article class="card sk${isOut(p) ? " is-out" : ""}" id="${p.id}">
      <div class="card-pic">
        ${photos(p).map((src, i) => `<img${i ? "" : ' class="active"'} src="${esc(src)}" alt="" loading="lazy">`).join("")}
        <span class="luz"></span>
        ${tag}
      </div>
      <div class="card-body">
        <h3><button data-open="${p.id}">${esc(p.nome)}</button></h3>
        <p>${esc(p.descricao)}</p>
        <div class="card-price">${priceHTML(p)}</div>
        ${isOut(p) ? "" : `<button class="card-add" data-add="${p.id}" aria-label="Adicionar ${esc(p.nome)} ao carrinho">${ICON("plus")}</button>`}
      </div>
    </article>`;
  }

  function renderDeck() {
    const host = $("#deck");
    if (!host) return;
    const cheias = DATA.categorias.filter((c) => byCat(c.slug).length);
    const vazias = DATA.categorias.filter((c) => !byCat(c.slug).length);
    host.innerHTML = cheias.map((c) => {
      const ps = byCat(c.slug), fotos = ps.map((p) => photos(p)[0]);
      const par = fotos.find((f) => f !== fotos[0]);
      return `<a class="panel" href="${c.slug}.html">
        <span class="panel-pic"><img src="${esc(fotos[0])}" alt="" loading="lazy"><span class="luz"></span></span>
        ${par ? `<span class="panel-pic b"><img src="${esc(par)}" alt="" loading="lazy"></span>` : ""}
        <strong>${esc(c.nome)}</strong>
        <small>${plural(ps.length, "produto", "produtos")}</small>
      </a>`;
    }).join("") + (vazias.length ? `<div class="panel panel-soon">
      <small>Em breve no site. Pergunte o que já tem na loja.</small>
      ${vazias.map((c) => `<a href="${c.slug}.html">${esc(c.nome)}</a>`).join("")}
    </div>` : "");
  }

  function renderHome() {
    const host = $("#home-categories");
    if (!host) return;

    const promos = DATA.produtos.filter((p) => p.precoPromo && !isOut(p));
    const offers = $("#ofertas");
    offers.hidden = !promos.length;
    offers.innerHTML = promos
      .map((p) => `<article class="offer wrap">
        <button class="offer-pic" data-open="${p.id}" aria-label="Ver ${esc(p.nome)}"><img src="${esc(photos(p)[0])}" alt="" loading="lazy"><span class="luz"></span></button>
        <div class="offer-copy">
          <span class="offer-off" data-m>Oferta: ${off(p)}% de desconto</span>
          <h2 data-split>${esc(p.nome)}</h2>
          <p data-m>${esc(p.descricao)}</p>
          <div class="offer-price" data-m>${priceHTML(p)}</div>
          <button class="btn btn-yellow" data-m data-add="${p.id}">Adicionar ao carrinho</button>
        </div>
      </article>`)
      .join("");

    host.innerHTML = DATA.categorias
      .map((c) => ({ c, prods: byCat(c.slug) }))
      .filter((x) => x.prods.length)
      .map(({ c, prods }) => `<section class="shelf" aria-label="${esc(c.nome)}">
        <div class="shelf-head">
          <h2 data-split>${esc(c.nome)}</h2>
          <p data-m>${CAT_DESC[c.slug] || ""}</p>
          <a data-m href="${c.slug}.html">Ver categoria</a>
        </div>
        <div class="rail">
          <div class="rail-track">${prods.map(card).join("")}</div>
          <div class="rail-nav">
            <button data-rail="-1" aria-label="Produtos anteriores">${ICON("chevronLeft")}</button>
            <button data-rail="1" aria-label="Próximos produtos">${ICON("chevronRight")}</button>
          </div>
        </div>
      </section>`)
      .join("");

    $$(".rail", host).forEach((rail) => {
      const track = $(".rail-track", rail);
      const [prev, next] = $$("[data-rail]", rail);
      const update = () => {
        const max = track.scrollWidth - track.clientWidth;
        prev.disabled = track.scrollLeft <= 4;
        next.disabled = track.scrollLeft >= max - 4;
        $(".rail-nav", rail).hidden = max <= 8;
      };
      track.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    });
  }

  function renderCategory() {
    const host = $("#category-content");
    if (!host) return;
    const slug = document.body.dataset.categoria;
    const nome = (DATA.categorias.find((c) => c.slug === slug) || { nome: "Categoria" }).nome;
    const prods = byCat(slug);

    $("#cat-top").innerHTML = `
            <div class="wrap">
        <a href="index.html">Início</a>
        <h1 data-split>${esc(nome)}</h1>
        <p>${CAT_DESC[slug] || ""}</p>
      </div>`;

    if (!prods.length) {
      const msg = encodeURIComponent(`Olá! Estou procurando produtos da categoria ${nome}. O que vocês têm na loja?`);
      host.innerHTML = `<div class="soon-box">
        <h2>Em breve por aqui</h2>
        <p>Ainda não cadastramos produtos em ${esc(nome)}. Fale com a gente no WhatsApp: talvez a loja já tenha o que você procura.</p>
        <a class="btn btn-yellow" href="${WHATS}?text=${msg}" target="_blank" rel="noopener">${ICON("whatsapp")} Perguntar no WhatsApp</a>
      </div>`;
      return;
    }

    const filters = [["todos", "Todos", () => true], ["em-estoque", "Em estoque", (p) => !isOut(p)]];
    if (prods.some((p) => p.precoPromo)) filters.push(["promocao", "Promoção", (p) => p.precoPromo]);
    const sorts = {
      rel: null,
      menor: (a, b) => priceOf(a) - priceOf(b),
      maior: (a, b) => priceOf(b) - priceOf(a),
      az: (a, b) => a.nome.localeCompare(b.nome, "pt"),
    };
    let filtro = "todos", ordem = "rel";

    host.innerHTML = `
      <div class="tools">
        <div class="filters" role="group" aria-label="Filtrar">${filters
          .map(([k, label]) => `<button data-filter="${k}" aria-pressed="${k === filtro}">${label}</button>`).join("")}</div>
        <label class="sort">Ordenar por
          <select id="cat-sort">
            <option value="rel">Relevância</option>
            <option value="menor">Menor preço</option>
            <option value="maior">Maior preço</option>
            <option value="az">Nome (A a Z)</option>
          </select>
        </label>
      </div>
      <div class="grid" id="cat-grid"></div>`;

    const draw = () => {
      const list = prods.filter(filters.find((f) => f[0] === filtro)[2]);
      if (sorts[ordem]) list.sort(sorts[ordem]);
      $("#cat-grid").innerHTML = list.length ? list.map(card).join("") : `<p class="none">Nenhum produto com esse filtro.</p>`;
      watchCards();
      window.EFEITOS?.watch($("#cat-grid"));
    };
    draw();
    $("#cat-sort").addEventListener("change", (e) => { ordem = e.target.value; draw(); });
    $(".filters").addEventListener("click", (e) => {
      const b = e.target.closest("[data-filter]");
      if (!b) return;
      filtro = b.dataset.filter;
      $$(".filters button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      draw();
    });
  }

  /* Troca automática de fotos: só cards visíveis, fora do hover e sem painel aberto */
  const visible = new Set();
  const cardIO = "IntersectionObserver" in window
    ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))), { threshold: 0.4 })
    : null;
  function watchCards() {
    if (!cardIO || REDUCE) return;
    visible.clear();
    cardIO.disconnect();
    $$(".card").filter((c) => $$(".card-pic img", c).length > 1).forEach((c) => cardIO.observe(c));
  }
  function startRotation() {
    if (REDUCE) return;
    setInterval(() => {
      if (document.hidden || document.body.classList.contains("locked")) return;
      visible.forEach((c) => {
        if (c.matches(":hover")) return;
        const imgs = $$(".card-pic img", c);
        const cur = imgs.findIndex((i) => i.classList.contains("active"));
        imgs[cur].classList.remove("active");
        imgs[(cur + 1) % imgs.length].classList.add("active");
      });
    }, 6000);
  }

  /* ---------- Pop-up de produto ---------- */
  let PM = { id: null, idx: 0, qty: 1 };

  function drawPhoto() {
    const imgs = photos(byId(PM.id));
    PM.idx = (PM.idx + imgs.length) % imgs.length;
    $("#pm-img").src = imgs[PM.idx];
    $("#pm-img").style.transformOrigin = "center";
    $("#pm-main").classList.remove("zoomed");
    $("#pm-navs").hidden = imgs.length < 2;
    $("#pm-thumbs").innerHTML = imgs.length < 2 ? "" : imgs
      .map((s, i) => `<button class="pm-thumb${i === PM.idx ? " active" : ""}" data-pmthumb="${i}" aria-label="Foto ${i + 1}"><img src="${esc(s)}" alt=""></button>`)
      .join("");
  }

  function row(p) {
    return `<button class="found" data-open="${p.id}">
      <img src="${esc(photos(p)[0])}" alt="" loading="lazy">
      <span><strong>${esc(p.nome)}</strong><small>${esc(p.categoria)}${isOut(p) ? ", indisponível" : ""}</small></span>
      <b>${brl(priceOf(p))}</b>
    </button>`;
  }

  // View Transitions: a foto tocada cresce até virar a galeria (onde não há suporte, abre direto)
  function morph(from, to, change) {
    if (!document.startViewTransition || REDUCE || !from) return change();
    from.style.viewTransitionName = "foto";
    const vt = document.startViewTransition(() => {
      from.style.viewTransitionName = "";
      change();
      const t = to();
      if (t) t.style.viewTransitionName = "foto";
    });
    vt.finished.finally(() => { const t = to(); if (t) t.style.viewTransitionName = ""; });
  }

  let origem = null;
  function openProduct(id, t) {
    const box = t && (t.closest(".card") || t.closest(".offer") || t);
    origem = box && (box.querySelector("img.active") || box.querySelector("img"));
    morph(origem, () => $("#pm-img"), () => showProduct(id));
  }
  function closeProduct() {
    const o = origem && origem.isConnected && origem.getBoundingClientRect();
    const vis = o && o.width && o.bottom > 0 && o.top < innerHeight;
    morph(vis ? $("#pm-img") : null, () => origem, () => closePanel("#product-modal"));
  }

  function showProduct(id) {
    const p = byId(id);
    if (!p) return;
    closePanel("#search-overlay");
    PM = { id, idx: 0, qty: 1 };
    $("#pm-cat").textContent = p.categoria;
    $("#pm-name").textContent = p.nome;
    $("#pm-desc").textContent = p.descricao || "";
    $("#pm-img").alt = p.nome;
    $("#pm-price").innerHTML = priceHTML(p) + (isOut(p) ? ` <span class="pm-state">Indisponível no momento</span>` : "");
    if (isOut(p)) {
      const msg = encodeURIComponent(`Olá! Tenho interesse no produto "${p.nome}". Está disponível?`);
      $("#pm-actions").innerHTML = `<a class="btn btn-yellow" href="${WHATS}?text=${msg}" target="_blank" rel="noopener">${ICON("whatsapp")} Consultar no WhatsApp</a>`;
    } else {
      $("#pm-actions").innerHTML = `
        <div class="qty">
          <button data-pmqty="-1" aria-label="Diminuir">${ICON("minus")}</button>
          <span id="pm-qtyval" aria-live="polite">1</span>
          <button data-pmqty="1" aria-label="Aumentar">${ICON("plus")}</button>
        </div>
        <button class="btn btn-yellow" data-pm-add="${p.id}">Adicionar ao carrinho</button>`;
    }
    const rel = byCat(p.categoriaSlug).filter((x) => x.id !== p.id).slice(0, 3);
    $("#pm-related").innerHTML = rel.length ? `<h3>Da mesma categoria</h3>${rel.map(row).join("")}` : "";
    drawPhoto();
    openPanel("#product-modal");
    $(".pm-info").scrollTop = 0;
    $(".pm-card").scrollTop = 0;
  }

  function initZoom() {
    const main = $("#pm-main"), img = $("#pm-img");
    const origin = (e) => {
      const r = main.getBoundingClientRect();
      img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    };
    main.addEventListener("click", (e) => { if (main.classList.toggle("zoomed")) origin(e); });
    main.addEventListener("mousemove", (e) => { if (main.classList.contains("zoomed")) origin(e); });
  }

  /* ---------- Busca ---------- */
  const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function runSearch(q) {
    const term = plain(q.trim());
    const hits = term
      ? DATA.produtos.filter((p) => plain(`${p.nome} ${p.categoria} ${p.descricao}`).includes(term))
      : DATA.produtos.slice(0, 6);
    $("#search-results").innerHTML = hits.length
      ? hits.map(row).join("")
      : `<p>Nenhum produto encontrado para "${esc(q.trim())}".</p>`;
  }

  /* ---------- Painéis: foco, rolagem e fundo ---------- */
  const PANELS = ".sheet.open, .cart-drawer.open, .modal-wrap.open";
  let lastFocus = null;
  window.syncLock = function () {
    const open = $$(PANELS);
    const was = document.body.classList.contains("locked");
    if (open.length && !was) lastFocus = document.activeElement;
    document.body.classList.toggle("locked", open.length > 0);
    $("#scrim").classList.toggle("show", !!$(".sheet.open, .cart-drawer.open"));
    if (!open.length && was && lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  };
  function openPanel(sel) {
    const el = $(sel);
    el.classList.add("open");
    window.syncLock();
    $("button:not(.modal-bg)", el)?.focus({ preventScroll: true });
  }
  function closePanel(sel) { $(sel).classList.remove("open"); window.syncLock(); }
  // Fecha só o painel que está por cima
  function closeTop() {
    for (const s of ["#checkout-modal", "#search-overlay", "#product-modal", "#cart-drawer", "#sheet"]) {
      if ($(s).classList.contains("open")) return s === "#product-modal" ? closeProduct() : closePanel(s);
    }
  }
  function trapTab(e) {
    const open = $$(PANELS).pop();
    if (!open) return;
    const f = $$("a[href], button:not(:disabled), input, textarea, select", open).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!open.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const ACTIONS = {
    add(t) {
      Cart.add(t.dataset.add, 1);
      const de = t.closest(".card, .offer");
      window.voar?.(de && (de.querySelector("img.active") || de.querySelector("img")));
      if (!t.classList.contains("card-add")) return;
      t.classList.add("added");
      t.innerHTML = ICON("check");
      setTimeout(() => { t.classList.remove("added"); t.innerHTML = ICON("plus"); }, 1200);
    },
    cartOpen: () => Cart.open(),
    cartClose: () => Cart.close(),
    cartClear: () => { if (Cart.count()) Cart.clear(); },
    checkout: () => Cart.startCheckout(),
    checkoutClose: () => Cart.closeCheckout(),
    checkoutConfirm: () => Cart.confirmCheckout(),
    menuOpen: () => openPanel("#sheet"),
    menuClose: () => closePanel("#sheet"),
    searchOpen() { runSearch($("#search-input").value); openPanel("#search-overlay"); $("#search-input").focus(); },
    searchClose: () => closePanel("#search-overlay"),
    rail(t) {
      const track = $(".rail-track", t.closest(".rail"));
      track.scrollBy({ left: +t.dataset.rail * track.clientWidth * 0.8, behavior: REDUCE ? "auto" : "smooth" });
    },
    open: (t) => openProduct(t.dataset.open, t),
    productClose: () => closeProduct(),
    pm(t) { PM.idx += +t.dataset.pm; drawPhoto(); },
    pmthumb(t) { PM.idx = +t.dataset.pmthumb; drawPhoto(); },
    pmqty(t) { PM.qty = Math.max(1, PM.qty + +t.dataset.pmqty); $("#pm-qtyval").textContent = PM.qty; },
    pmAdd(t) { window.voar?.($("#pm-img")); Cart.add(t.dataset.pmAdd, PM.qty); closePanel("#product-modal"); },
    act(t) {
      const id = t.closest(".cart-item")?.dataset.id;
      if (id) Cart[t.dataset.act](id);
    },
  };

  function wire() {
    document.addEventListener("click", (e) => {
      for (let t = e.target; t && t !== document.body; t = t.parentElement) {
        const key = t.dataset && Object.keys(t.dataset).find((k) => ACTIONS[k]);
        if (key) return ACTIONS[key](t);
      }
      if (e.target.closest(".sheet a")) closePanel("#sheet");
    });
    $("#scrim").addEventListener("click", closeTop);
    document.addEventListener("input", (e) => {
      if (e.target.id === "search-input") runSearch(e.target.value);
      else if (e.target.id === "cart-obs") Cart.setObs(e.target.value);
    });
    $("#checkout-name").addEventListener("keydown", (e) => { if (e.key === "Enter") Cart.confirmCheckout(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeTop();
      else if (e.key === "Tab") trapTab(e);
      else if ($("#product-modal").classList.contains("open") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        PM.idx += e.key === "ArrowLeft" ? -1 : 1;
        drawPhoto();
      }
    });
  }

  /* ---------- Mapa: o Leaflet só é baixado quando o mapa se aproxima da tela ---------- */
  function initMap() {
    const el = $("#map");
    if (!el) return;
    const load = () => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "vendor/leaflet/leaflet.css";
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = "vendor/leaflet/leaflet.js";
      js.onload = () => {
        const map = L.map(el, { scrollWheelZoom: false }).setView([STORE.lat, STORE.lng], 15);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(map);
        const icon = L.divIcon({ className: "map-pin", html: `<img src="assets/marca/icone.png" alt="">`, iconSize: [52, 52], iconAnchor: [26, 26] });
        L.marker([STORE.lat, STORE.lng], { icon, title: STORE.name }).addTo(map).bindPopup(`<strong>${STORE.name}</strong><br>${STORE.addressLine}`);
      };
      document.body.appendChild(js);
    };
    if (!("IntersectionObserver" in window)) return load();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "600px" });
    io.observe(el);
  }

  function goToHash() {
    const el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el) return;
    el.scrollIntoView({ block: el.classList.contains("card") ? "center" : "start" });
    if (el.classList.contains("card")) {
      el.classList.add("hit");
      setTimeout(() => el.classList.remove("hit"), 2200);
    }
  }

  buildHeader();
  buildPanels();
  const list = $("#cats-list");
  if (list) list.innerHTML = catLinks(document.body.dataset.categoria);
  renderDeck();
  renderHome();
  renderCategory();
  buildFooter();
  wire();
  initZoom();
  Cart.render();
  watchCards();
  startRotation();
  initMap();
  goToHash();
})();
