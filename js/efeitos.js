/* Caieiras Pesca: movimento da página. Um único laço lê a rolagem e escreve
   variáveis CSS; só transform, opacity e clip-path mudam por quadro. */
(function () {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover)").matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  /* ---------- Títulos montados letra a letra ---------- */
  $$("[data-split]").forEach((el) => {
    const text = el.textContent.trim();
    let n = 0;
    el.setAttribute("aria-label", text);
    if (!/^H[1-6]$/.test(el.tagName)) el.setAttribute("role", "text");
    el.innerHTML = text.split(" ")
      .map((w) => `<span class="w" aria-hidden="true">${[...w].map((ch) => `<i style="--i:${n++}">${ch}</i>`).join("")}</span>`)
      .join(" ");
  });

  /* ---------- Seções que se montam ao entrar na tela ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.add("in");
  }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  const watch = (root = document) => {
    $$("[data-split], [data-m]", root).forEach((el) => {
      if (el.classList.contains("in")) return;
      if (el.hasAttribute("data-m")) el.style.setProperty("--i", Array.from(el.parentElement.children).indexOf(el));
      io.observe(el);
    });
    /* Skeleton: o card só troca o esqueleto pelo conteúdo com a foto decodificada */
    $$(".sk", root).forEach((el) => sk.observe(el));
  };
  const sk = new IntersectionObserver((es) => es.forEach(async (e) => {
    if (!e.isIntersecting) return;
    sk.unobserve(e.target);
    const img = $("img", e.target), i = Array.from(e.target.parentElement.children).indexOf(e.target);
    const wait = new Promise((r) => setTimeout(r, still ? 0 : 420 + Math.min(i, 5) * 140));
    if (img) {
      img.loading = "eager";
      const ok = img.complete ? img.decode().catch(() => {}) : new Promise((r) => { img.onload = img.onerror = r; });
      await Promise.race([ok, new Promise((r) => setTimeout(r, 8000))]);
    }
    await wait;
    e.target.classList.remove("sk");
  }), { threshold: 0.1 });

  /* ---------- Laço de rolagem ---------- */
  const beats = $$("[data-beat]").map((el) => ({ el, r: el.dataset.beat.split(" ").map(Number) }));
  const hero = $(".hero"), deck = $(".deck"), track = $(".deck-track"), port = $(".port"), stack = $$(".stack figure");
  let gauge, len = 0, lastY = -1, vel = 0, dirty = true;

  if (!still) {
    gauge = document.createElement("div");
    gauge.className = "gauge";
    gauge.setAttribute("aria-hidden", "true");
    gauge.innerHTML = "<i></i><b></b>";
    document.body.appendChild(gauge);
  }

  function size() {
    if (deck) {
      len = still ? 0 : Math.max(0, track.scrollWidth - innerWidth);
      deck.style.setProperty("--len", len + "px");
    }
    dirty = true;
  }
  const pinned = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(r.height - innerHeight, 1)); };
  const near = (r) => r.bottom > -200 && r.top < innerHeight + 200;

  function update() {
    const vh = innerHeight;
    if (hero) {
      const p = pinned(hero);
      for (const { el, r: [a, b] } of beats) {
        const i = clamp((p - a) / .07), o = clamp((b - p) / .07);
        el.style.opacity = Math.min(i, o);
        el.style.visibility = Math.min(i, o) ? "visible" : "hidden";
        el.style.transform = `translate3d(0,${((1 - i) * 46 - (1 - o) * 70).toFixed(1)}px,0)`;
      }
    }
    if (deck && near(deck.getBoundingClientRect())) {
      const p = pinned(deck);
      track.style.transform = `translate3d(${(-p * len).toFixed(1)}px,0,0)`;
      $$(".panel", track).forEach((el) => {
        const r = el.getBoundingClientRect(), t = clamp((r.left + r.width / 2 - innerWidth / 2) / innerWidth, -1.2, 1.2);
        el.style.setProperty("--t", t.toFixed(3));
      });
    }
    if (port && near(port.getBoundingClientRect())) {
      const p = pinned(port), k = clamp(p / .55), e = k * k * (3 - 2 * k);
      const r = port.getBoundingClientRect();
      if (window.CENA) CENA.coberta = e > .98 && r.top <= 0 && r.bottom >= vh;
      port.style.setProperty("--k", e.toFixed(4));
      port.style.setProperty("--c", clamp((p - .48) / .22).toFixed(3));
    }
    else if (window.CENA) CENA.coberta = false;
    stack.forEach((el, i) => {
      const nx = stack[i + 1];
      if (!nx) return;
      const a = el.getBoundingClientRect(), k = clamp(1 - (nx.getBoundingClientRect().top - a.top) / a.height);
      el.style.setProperty("--k", k.toFixed(3));
    });
    $$(".card, .offer-pic").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!near(r)) return;
      el.style.setProperty("--t", clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1).toFixed(3));
    });
    if (gauge && window.CENA) {
      const max = Math.max(document.documentElement.scrollHeight - vh, 1);
      gauge.firstChild.style.transform = `translate3d(0,${(clamp(scrollY / max) * 100).toFixed(2)}px,0)`;
      const d = Math.max(0, Math.round(-CENA.profundidade()));
      gauge.lastChild.textContent = d ? d + " m" : "";
    }
  }
  function loop() {
    const y = scrollY, d = y - lastY;
    vel += (clamp(d, -90, 90) - vel) * .14;
    if (d || dirty || Math.abs(vel) > .15) {
      update();
      /* A velocidade inclina de leve as prateleiras, como corrente d'água */
      $$(".rail-track").forEach((el) => { el.style.transform = Math.abs(vel) > .3 ? `skewY(${(vel * .035).toFixed(2)}deg)` : ""; });
      dirty = false;
    }
    lastY = y;
    requestAnimationFrame(loop);
  }

  /* ---------- Ponteiro: inclinação, botão magnético ---------- */
  if (hover && !still) {
    let cur = null;
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest?.(".card-pic, .offer-pic, .panel-pic");
      if (cur && cur !== el) { cur.style.removeProperty("--rx"); cur.style.removeProperty("--ry"); }
      cur = el;
      if (el) {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.setProperty("--ry", (x * 13).toFixed(1) + "deg");
        el.style.setProperty("--rx", (-y * 11).toFixed(1) + "deg");
      }
      const b = e.target.closest?.(".btn, .top-menu");
      $$(".puxa").forEach((x) => { if (x !== b) { x.classList.remove("puxa"); x.style.translate = ""; } });
      if (b) {
        const r = b.getBoundingClientRect();
        b.classList.add("puxa");
        b.style.translate = `${((e.clientX - r.left - r.width / 2) * .14).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * .22).toFixed(1)}px`;
      }
    }, { passive: true });
  }

  /* ---------- Produto voa até o carrinho ---------- */
  window.voar = function (img) {
    const alvo = $(".top-acts [data-cart-open]");
    if (still || !img || !alvo || !img.animate) return;
    const a = img.getBoundingClientRect(), b = alvo.getBoundingClientRect(), g = document.createElement("img");
    if (!a.width) return;
    g.src = img.currentSrc || img.src;
    g.className = "voo";
    Object.assign(g.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(g);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    g.animate([
      { transform: "none", borderRadius: "22px", opacity: 1 },
      { transform: `translate(${dx * .45}px,${dy * .45 + 60}px) scale(.42) rotate(-9deg)`, borderRadius: "40%", opacity: 1, offset: .45 },
      { transform: `translate(${dx}px,${dy}px) scale(.06) rotate(14deg)`, borderRadius: "50%", opacity: .6 },
    ], { duration: 820, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => {
      g.remove();
      alvo.classList.remove("onda"); void alvo.offsetWidth; alvo.classList.add("onda");
    };
  };

  window.EFEITOS = { watch: (r) => { watch(r); dirty = true; } };
  watch();
  size();
  addEventListener("resize", size);
  new ResizeObserver(size).observe(document.body);
  document.fonts?.ready.then(size);
  if (still) { document.documentElement.classList.add("parado"); update(); addEventListener("scroll", update, { passive: true }); }
  else requestAnimationFrame(loop);
})();
