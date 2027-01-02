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
  const NOTAS = `<dl class="pm-note">
    <div><dt>Retirada</dt><dd>${STORE.addressLine}, São Pedro. Segunda a sábado, das 8h às 19h.</dd></div>
    <div><dt>Entrega</dt><dd>Valor e prazo combinados no WhatsApp, antes de você pagar.</dd></div>
    <div><dt>Pagamento</dt><dd>Combinado no WhatsApp.</dd></div>
  </dl>`;
  const WHATS = `https://wa.me/${STORE.phoneRaw}`;

  const byCat = (slug) => DATA.produtos.filter((p) => p.categoriaSlug === slug);
  const byId = (id) => DATA.produtos.find((p) => p.id === id);
  const photos = (p) => (p.imagens && p.imagens.length ? p.imagens : ["assets/marca/isotipo.webp"]);
  const isOut = (p) => p.tag === "indisponivel";
  /* ---------- Estrutura comum ---------- */
  function catLinks() {
    return DATA.categorias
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
        <nav class="top-links vidro" aria-label="Principal"><i class="pilula"></i>
          <a href="index.html#produtos">Produtos</a>
          <a href="index.html#sobre">Quem somos</a>
          <a href="index.html#depoimentos">Depoimentos</a>
          <a href="index.html#mapa">Onde estamos</a>
        </nav>
        <div class="top-acts">
          <div class="grupo vidro">
            <button class="ic" data-search-open aria-label="Buscar produtos" title="Buscar">${ICON("search")}</button>
            <button class="ic" data-cart-open aria-label="Abrir carrinho" title="Carrinho">${ICON("cart")}<span class="cart-count"></span></button>
          </div>
          <button class="top-menu vidro tecla" aria-haspopup="dialog" data-menu-open aria-label="Abrir menu de categorias">${ICON("menu")}<span>Categorias</span></button>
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
      <button class="cart-bar vidro tecla" id="cart-bar-text" data-cart-open></button>
      <div class="scrim" id="scrim"></div>

      <aside class="sheet janela" id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div class="sheet-top"><strong>Categorias</strong><button class="ic" data-menu-close aria-label="Fechar menu">${ICON("close")}</button></div>
        <nav class="big" aria-label="Categorias">${catLinks()}</nav>
        <nav class="more" aria-label="A loja">
          <a href="index.html">Início</a>
          <a href="index.html#sobre">Quem somos</a>
          <a href="index.html#depoimentos">Depoimentos</a>
          <a href="index.html#mapa">Onde estamos</a>
        </nav>
        <a class="btn btn-ghost" href="${WHATS}" target="_blank" rel="noopener">${ICON("whatsapp")} Falar no WhatsApp</a>
      </aside>

      <aside class="cart-drawer janela" id="cart-drawer" role="dialog" aria-modal="true" aria-label="Carrinho de compras">
        <div class="cart-top">
          <h2>Seu carrinho</h2>
          <button class="btn btn-ghost" data-cart-clear>Limpar</button>
          <button class="ic" data-cart-close aria-label="Fechar carrinho">${ICON("close")}</button>
        </div>
        <div class="cart-items" id="cart-body"></div>
        <div class="cart-foot" id="cart-foot">
          <div class="filters receber" role="group" aria-label="Como quer receber"><i class="pilula"></i><button data-receber="retirar" aria-pressed="true">Retirar na loja</button><button data-receber="entrega" aria-pressed="false">Combinar entrega</button></div>
          <input class="field" id="cart-nome" type="text" aria-label="Seu nome (opcional)" placeholder="Seu nome (opcional)" autocomplete="name" maxlength="60">
          <textarea id="cart-obs" class="field" rows="1" aria-label="Observação do pedido" placeholder="Observação: cor, tamanho..."></textarea>
          <div class="cart-sum"><span id="cart-total-count"></span><strong id="cart-total-value"></strong></div>
          <button class="btn btn-yellow wide" data-checkout>${ICON("whatsapp")} Enviar pedido no WhatsApp</button>
          <p class="cart-nota">Você não paga nada agora. A loja confirma disponibilidade, pagamento e entrega na conversa.</p>
        </div>
      </aside>

      <div class="modal-wrap product" id="product-modal" role="dialog" aria-modal="true" aria-labelledby="pm-name">
        <div class="modal-bg" data-product-close></div>
        <div class="pm-card janela">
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
            ${NOTAS}
            <div class="pm-related" id="pm-related"></div>
          </div>
        </div>
      </div>

      <div class="modal-wrap search" id="search-overlay" role="dialog" aria-modal="true" aria-label="Buscar produtos">
        <div class="modal-bg" data-search-close></div>
        <div class="modal janela">
          <div class="search-campo">${ICON("search")}
            <input class="field" id="search-input" type="text" inputmode="search" enterkeyhint="search" aria-label="Buscar produtos" placeholder="Buscar produtos" autocomplete="off">
            <button class="ic modal-close" data-search-close aria-label="Fechar">${ICON("close")}</button>
          </div>
          <div id="search-results" aria-live="polite"></div>
        </div>
      </div>

      <div class="toast janela" id="toast" role="status"></div>`;
    while (el.firstChild) document.body.appendChild(el.firstChild);
  }

  /* ---------- Produtos ---------- */
  function priceHTML(p) {
    return p.precoPromo ? `${brl(p.precoPromo)} <s>${brl(p.valor)}</s>` : brl(p.valor);
  }

  /* Os cards já vêm prontos no HTML (gerar_dados.py); aqui só se filtra e ordena */
  function initGrade() {
    const grade = $("#grade");
    if (!grade) return;
    const cards = $$(".card", grade), pr = (c) => +c.dataset.preco;
    const sorts = {
      rel: (a, b) => cards.indexOf(a) - cards.indexOf(b),
      menor: (a, b) => pr(a) - pr(b),
      maior: (a, b) => pr(b) - pr(a),
      az: (a, b) => byId(a.id).nome.localeCompare(byId(b.id).nome, "pt"),
    };
    const filtros = $(".tools .filters");
    let filtro = "todos";
    const aplica = () => {
      let n = 0;
      cards.forEach((c) => {
        c.hidden = !(filtro === "todos" || (filtro === "em-estoque" ? c.dataset.estoque === "1" : filtro === "promocao" ? c.dataset.promo === "1" : c.dataset.cat === filtro));
        n += !c.hidden;
      });
      grade.append(...cards.slice().sort(sorts[$("#cat-sort").value]));
      $("#nada").hidden = n > 0;
    };
    // Cada card desliza para o novo lugar (onde não há View Transitions, troca direto)
    const troca = () => {
      const r = grade.getBoundingClientRect();
      if (!document.startViewTransition || REDUCE || r.bottom < 0 || r.top > innerHeight) return aplica();
      cards.forEach((c) => (c.style.viewTransitionName = "card-" + c.id));
      document.startViewTransition(aplica).finished.finally(() => cards.forEach((c) => (c.style.viewTransitionName = "")));
    };
    $("#cat-sort").addEventListener("change", troca);
    filtros?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-filter]");
      if (!b || b.dataset.filter === filtro) return;
      filtro = b.dataset.filter;
      $$("[data-filter]", filtros).forEach((x) => x.setAttribute("aria-pressed", x === b));
      troca();
    });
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
    document.documentElement.classList.add("vt"); // a janela entra pronta: quem anima é a transição
    const vt = document.startViewTransition(() => {
      from.style.viewTransitionName = "";
      change();
      const t = to();
      if (t) t.style.viewTransitionName = "foto";
    });
    vt.finished.finally(() => { document.documentElement.classList.remove("vt"); const t = to(); if (t) t.style.viewTransitionName = ""; });
  }

  let origem = null;
  function openProduct(id, t) {
    const box = t && (t.closest(".card") || t);
    origem = box && box.querySelector("img");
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
    $("#search-overlay").classList.remove("open"); // troca de painel, sem destravar a página no meio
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
    // Vara pede molinete e vice-versa; no resto, a mesma categoria
    const PAR = { varas: "molinetes", molinetes: "varas" }, par = PAR[p.categoriaSlug];
    const rel = byCat(par || p.categoriaSlug).filter((x) => x.id !== p.id && !isOut(x)).slice(0, 3);
    const combina = encodeURIComponent(`Olá! Quero montar um conjunto com ${p.nome}. Qual ${par === "varas" ? "vara" : "molinete"} combina?`);
    $("#pm-related").innerHTML = rel.length ? `<h3>${par ? "Monte seu conjunto" : "Leve também"}</h3>${rel.map(row).join("")}
      ${par ? `<a class="btn btn-ghost wide" href="${WHATS}?text=${combina}" target="_blank" rel="noopener">${ICON("whatsapp")} Perguntar o que combina</a>` : ""}` : "";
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
  let lastFocus = null, saindo = false;
  window.syncLock = function () {
    const open = $$(PANELS);
    const was = document.body.classList.contains("locked");
    if (open.length && !was) {
      lastFocus = document.activeElement;
      // O botão Voltar do celular fecha o painel em vez de sair da loja
      history.pushState({ painel: 1 }, "");
    }
    if (!open.length && was && !saindo && history.state?.painel) history.back();
    document.body.classList.toggle("locked", open.length > 0);
    $("#scrim").classList.toggle("show", !!$(".sheet.open, .cart-drawer.open"));
    $("#scrim").classList.toggle("leve", !!$(".sheet.open"));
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
    for (const s of ["#search-overlay", "#product-modal", "#cart-drawer", "#sheet"]) {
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
      window.voar?.(t.closest(".card, .produto")?.querySelector("img"));
    },
    tira: (t) => Cart.dec(t.dataset.tira),
    cartOpen: () => Cart.open(),
    cartClose: () => Cart.close(),
    cartClear: () => { if (Cart.count()) Cart.clear(); },
    checkout: () => Cart.checkout(),
    receber(t) { Cart.setCliente("receber", t.dataset.receber); marcaReceber(); },
    menuOpen: () => openPanel("#sheet"),
    menuClose: () => closePanel("#sheet"),
    searchOpen() { runSearch($("#search-input").value); openPanel("#search-overlay"); $("#search-input").focus(); },
    searchClose: () => closePanel("#search-overlay"),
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

  function marcaReceber() {
    const c = Cart.getCliente();
    $$("[data-receber]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.receber === c.receber));
  }

  function wire() {
    document.addEventListener("click", (e) => {
      for (let t = e.target; t && t !== document.body; t = t.parentElement) {
        const key = t.dataset && Object.keys(t.dataset).find((k) => ACTIONS[k]);
        if (key) {
          if (t.tagName === "A") {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
            e.preventDefault();
          }
          return ACTIONS[key](t);
        }
      }
      if (e.target.closest(".sheet a")) { saindo = true; closePanel("#sheet"); saindo = false; }
    });
    $("#scrim").addEventListener("click", closeTop);
    document.addEventListener("input", (e) => {
      if (e.target.id === "search-input") runSearch(e.target.value);
      else if (e.target.id === "cart-obs") Cart.setObs(e.target.value);
      else if (e.target.id === "cart-nome") Cart.setCliente("nome", e.target.value);
    });
    addEventListener("popstate", () => {
      if (!document.body.classList.contains("locked")) return;
      saindo = true;
      $$(PANELS).forEach((el) => el.classList.remove("open"));
      window.syncLock();
      saindo = false;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeTop();
      else if (e.key === "Tab") trapTab(e);
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ACTIONS.searchOpen(); }
      else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && $("#search-overlay").classList.contains("open")) {
        const l = [$("#search-input"), ...$$("#search-results .found")], i = l.indexOf(document.activeElement);
        e.preventDefault();
        l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length].focus();
      }
      else if (e.key === "Enter" && e.target.id === "search-input") $("#search-results .found")?.click();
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
  $$("[data-whats]").forEach((a) => { a.href = `${WHATS}?text=${encodeURIComponent(a.dataset.whats)}`; a.insertAdjacentHTML("afterbegin", ICON("whatsapp")); });
  initGrade();
  buildFooter();
  wire();
  initZoom();
  $("#cart-nome").value = Cart.getCliente().nome;
  marcaReceber();
  Cart.render();
  initMap();
  goToHash();
})();
