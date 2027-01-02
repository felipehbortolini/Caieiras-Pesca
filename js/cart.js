/* =============================================================
   Carrinho Caieiras Pesca
   - Estado persistido em localStorage (continua entre abas/páginas)
   - Finalização via WhatsApp com a mensagem-padrão do pedido
   ============================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "caieiras_cart_v1";
  const WHATSAPP_PHONE = "5527996209785"; // 55 (BR) + 27 (DDD) + número

  const brl = (n) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);
  window.brl = brl;

  const DATA = window.CAIEIRAS_DATA || { produtos: [], categorias: [] };
  const byId = {};
  DATA.produtos.forEach((p) => (byId[p.id] = p));

  // Preço efetivo: usa promoção quando houver
  const priceOf = (p) => (p && p.precoPromo ? p.precoPromo : p ? p.valor : 0);
  window.priceOf = priceOf;

  const OBS_KEY = "caieiras_obs_v1";
  const CLIENTE_KEY = "caieiras_cliente_v1"; // só neste aparelho: nome e forma de receber
  let items = load();
  let obs = localStorage.getItem(OBS_KEY) || "";
  let cliente = { nome: "", receber: "retirar" };
  try { Object.assign(cliente, JSON.parse(localStorage.getItem(CLIENTE_KEY) || "{}")); } catch (e) { /* valor antigo ou inválido */ }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter((it) => it && byId[it.id]).map((it) => ({ id: it.id, qty: Math.max(1, +it.qty || 1) }));
    } catch (e) {
      return [];
    }
  }
  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  const Cart = {
    phone: WHATSAPP_PHONE,
    product: (id) => byId[id],
    items: () => items.slice(),
    count: () => items.reduce((s, it) => s + it.qty, 0),
    total: () => items.reduce((s, it) => s + priceOf(byId[it.id]) * it.qty, 0),
    priceOf: (id) => priceOf(byId[id]),

    add(id, qty = 1) {
      if (!byId[id]) return;
      if (byId[id].tag === "indisponivel") {
        this.toast("Produto indisponível no momento");
        return;
      }
      const found = items.find((it) => it.id === id);
      if (found) found.qty += qty;
      else items.push({ id, qty });
      persist();
      this.render(true);
      this.bumpFab();
      const p = byId[id];
      this.toast(`${p.nome} adicionado ao carrinho`);
    },
    setQty(id, qty) {
      const found = items.find((it) => it.id === id);
      if (!found) return;
      found.qty = qty;
      if (found.qty <= 0) items = items.filter((it) => it.id !== id);
      persist();
      this.render();
    },
    inc(id) { const it = items.find((i) => i.id === id); this.setQty(id, (it ? it.qty : 0) + 1); },
    dec(id) { const it = items.find((i) => i.id === id); if (it) this.setQty(id, it.qty - 1); },
    remove(id) { items = items.filter((it) => it.id !== id); persist(); this.render(); },
    clear() {
      const before = items;
      items = [];
      persist();
      this.render();
      this.toast("Carrinho limpo", () => { items = before; persist(); this.render(); });
    },
    setObs(v) { obs = v; localStorage.setItem(OBS_KEY, obs); },
    getObs() { return obs; },
    setCliente(k, v) { cliente[k] = v; localStorage.setItem(CLIENTE_KEY, JSON.stringify(cliente)); },
    getCliente() { return { ...cliente }; },

    /* ---------- Drawer ---------- */
    open() {
      document.getElementById("cart-drawer")?.classList.add("open");
      document.getElementById("scrim")?.classList.add("show");
      window.syncLock?.();
      document.querySelector("#cart-drawer [data-cart-close]")?.focus({ preventScroll: true });
    },
    close() {
      document.getElementById("cart-drawer")?.classList.remove("open");
      window.syncLock?.();
    },
    toggle() {
      const d = document.getElementById("cart-drawer");
      d && d.classList.contains("open") ? this.close() : this.open();
    },

    bumpFab() {
      const fab = document.querySelector(".cart-bar");
      if (!fab) return;
      fab.classList.remove("bump");
      void fab.offsetWidth;
      fab.classList.add("bump");
    },

    toast(msg, undo) {
      const t = document.getElementById("toast");
      if (!t) return;
      t.innerHTML = '<img src="assets/marca/icone.png" alt=""><span>' + esc(msg) + "</span>";
      if (undo) {
        const b = document.createElement("button");
        b.textContent = "Desfazer";
        b.onclick = () => { undo(); t.classList.remove("show"); };
        t.appendChild(b);
      }
      t.classList.add("show");
      clearTimeout(this._tt);
      this._tt = setTimeout(() => t.classList.remove("show"), undo ? 6000 : 2600);
    },

    /* ---------- Render ---------- */
    // Contadores dos cards: abertos quando o produto está no carrinho
    sync() {
      document.querySelectorAll("[data-passo]").forEach((el) => {
        const it = items.find((i) => i.id === el.dataset.passo);
        el.classList.toggle("on", !!it);
        if (it) el.querySelector("span").textContent = it.qty;
      });
    },
    render(justAdded) {
      this.sync();
      const count = this.count();
      document.querySelectorAll(".cart-count").forEach((el) => {
        el.textContent = count;
        el.classList.toggle("show", count > 0);
      });
      document.body.classList.toggle("has-cart", count > 0);
      const bar = document.getElementById("cart-bar-text");
      if (bar && count) bar.innerHTML = `<span>${brl(this.total())}</span><b>Ver carrinho (${count})</b>`;
      const obsEl = document.getElementById("cart-obs");
      if (obsEl && document.activeElement !== obsEl) obsEl.value = obs;
      const body = document.getElementById("cart-body");
      const foot = document.getElementById("cart-foot");
      if (!body) return;

      if (!items.length) {
        body.innerHTML = `<div class="cart-empty"><strong>Seu carrinho está vazio</strong>
          <p>Adicione produtos para começar o pedido.</p>
          <button class="btn btn-ghost" data-cart-close>Explorar produtos</button></div>`;
        if (foot) foot.style.display = "none";
        return;
      }
      if (foot) foot.style.display = "block";

      body.innerHTML = items
        .map((it) => {
          const p = byId[it.id];
          const img = (p.imagens && p.imagens[0]) || "";
          return `<div class="cart-item" data-id="${p.id}">
            <img src="${img}" alt="${esc(p.nome)}" loading="lazy">
            <div class="ci-info">
              <h3>${esc(p.nome)}</h3>
              <div class="ci-unit">${brl(priceOf(p))} / un.${p.precoPromo ? ` <s>${brl(p.valor)}</s>` : ""}</div>
              <div class="ci-bottom">
                <div class="qty">
                  <button data-act="dec" aria-label="Diminuir">${ICON("minus")}</button>
                  <span>${it.qty}</span>
                  <button data-act="inc" aria-label="Aumentar">${ICON("plus")}</button>
                </div>
                <div class="ci-line">${brl(priceOf(p) * it.qty)}</div>
              </div>
              <button class="ci-remove" data-act="remove">Remover</button>
            </div>
          </div>`;
        })
        .join("");

      const total = this.total();
      const tv = document.getElementById("cart-total-value");
      const tc = document.getElementById("cart-total-count");
      if (tv) tv.textContent = brl(total);
      if (tc) tc.textContent = `Produtos (${count} ${count === 1 ? "item" : "itens"}), sem entrega`;
    },

    /* ---------- Checkout ---------- */
    // Uma etapa só: o botão do carrinho já abre o WhatsApp com o pedido escrito
    checkout() {
      if (!items.length) return;
      const a = document.createElement("a");
      a.href = this.whatsappURL();
      a.target = "_blank";
      a.rel = "noopener";
      a.click();
      this.close();
    },

    buildMessage() {
      const nome = cliente.nome.trim();
      const lines = [`Olá! ${nome ? `Sou ${nome} e quero` : "Quero"} fazer este pedido pelo site:`, ""];
      items.forEach((it) => {
        const p = byId[it.id];
        lines.push(`• ${it.qty} x ${p.nome}${p.precoPromo ? " (promoção)" : ""}: ${brl(priceOf(p) * it.qty)}`);
      });
      lines.push("", `Total dos produtos: ${brl(this.total())}`);
      lines.push(`Recebimento: ${cliente.receber === "entrega" ? "combinar entrega" : "retirar na loja"}`);
      if (obs.trim()) lines.push(`Observação: ${obs.trim()}`);
      lines.push("", "Podem confirmar a disponibilidade e as formas de pagamento?");
      return lines.join("\n");
    },
    whatsappURL() {
      return `https://wa.me/${this.phone}?text=${encodeURIComponent(this.buildMessage())}`;
    },
  };

  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // Sincroniza entre abas
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) { items = load(); Cart.render(); }
  });

  window.Cart = Cart;
})();
