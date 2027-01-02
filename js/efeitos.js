/* Caieiras Pesca: movimento da interface. Nada aqui roda durante a rolagem:
   só transições do próprio navegador, disparadas ao entrar na tela ou pelo ponteiro. */
(function () {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover)").matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  /* ---------- Seções abaixo dos produtos se montam ao entrar na tela ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.add("in");
  }), { threshold: 0.15 });
  $$("[data-m]").forEach((el) => {
    el.style.setProperty("--i", Array.from(el.parentElement.children).indexOf(el));
    io.observe(el);
  });

  /* ---------- Skeleton: só enquanto a foto não chegou, sem espera artificial ---------- */
  $$(".card-pic").forEach((el) => {
    const img = $("img", el);
    if (!img || img.complete) return;
    el.classList.add("sk");
    img.addEventListener("load", () => el.classList.remove("sk"), { once: true });
    img.addEventListener("error", () => el.classList.remove("sk"), { once: true });
  });

  /* ---------- Ponteiro: inclinação das fotos e brilho dos botões ---------- */
  if (hover && !still) {
    let foto = null, ev = null;
    const solta = () => { if (foto) { foto.classList.remove("toque"); foto.style.rotate = ""; foto = null; } };
    const move = () => {
      const e = ev; ev = null;
      const el = e.target.closest?.(".card-pic") || e.target.closest?.(".card")?.querySelector(".card-pic"), b = e.target.closest?.(".btn, .tecla");
      if (foto !== el) solta();
      if (el && !document.body.classList.contains("locked")) {
        const r = el.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width) - .5, v = clamp((e.clientY - r.top) / r.height) - .5;
        foto = el;
        el.classList.add("toque");
        el.style.rotate = `${(-v).toFixed(3)} ${x.toFixed(3)} 0 ${(Math.hypot(x, v) * 13).toFixed(2)}deg`;
      }
      if (b) {
        const r = b.getBoundingClientRect();
        b.style.setProperty("--px", (e.clientX - r.left).toFixed(0) + "px");
        b.style.setProperty("--py", (e.clientY - r.top).toFixed(0) + "px");
      }
    };
    document.addEventListener("pointermove", (e) => { if (!ev) requestAnimationFrame(move); ev = e; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", solta);
  }

  /* ---------- Pílula que desliza: itens da barra (ponteiro) e filtros (seleção) ---------- */
  const leva = (box, el) => {
    const p = $(".pilula", box);
    if (!el) { p.style.opacity = 0; return; }
    if (getComputedStyle(p).opacity === "0" || !p.style.width) { p.style.transition = "opacity .25s"; requestAnimationFrame(() => requestAnimationFrame(() => { p.style.transition = ""; })); }
    p.style.width = el.offsetWidth + "px";
    p.style.transform = `translate3d(${el.offsetLeft}px,0,0)`;
    p.style.opacity = 1;
  };
  const barra = $(".top-links"), filtros = $$(".filters");
  if (barra && hover) {
    barra.addEventListener("pointerover", (e) => { const a = e.target.closest("a"); if (a) leva(barra, a); });
    barra.addEventListener("pointerleave", () => leva(barra));
    barra.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) leva(barra, e.target); });
  }
  filtros.forEach((f) => {
    const marca = () => leva(f, $('[aria-pressed="true"]', f));
    new MutationObserver(marca).observe(f, { subtree: true, attributeFilter: ["aria-pressed"] });
    new ResizeObserver(marca).observe(f);
  });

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
      { transform: `translate3d(${dx * .5}px,${dy * .62}px,0) scale(.34)`, borderRadius: "28%", opacity: 1, offset: .5 },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(.05)`, borderRadius: "50%", opacity: .5 },
    ], { duration: 620, easing: "cubic-bezier(.45,.05,.3,1)" }).onfinish = () => {
      g.remove();
      alvo.classList.remove("onda"); void alvo.offsetWidth; alvo.classList.add("onda");
    };
  };

})();
