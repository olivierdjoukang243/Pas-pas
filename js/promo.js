// Promotions: the shop server says which products are on sale right now (GET /promotions: original price, sale price,
// end). The server applies the sale price at checkout; this script only shows it: the old price struck through, the new
// price, the discount and a countdown to the end. Loaded by js/app.js and js/devise.js.
//  · shop pages (js/app.js): window.PAP_PROMO.ready gives the sale prices, app.js renders them;
//  · other pages (js/devise.js): each price [data-usd][data-xaf] whose product is clear from the nearest buy link
//    (?buy=, ?next=, data-buy, data-product, or a link to the product page) and whose price is that product's
//    catalogue price takes the sale price; devise.js then formats every price in the visitor's currency.
(function () {
  "use strict";
  if (window.PAP_PROMO) return;
  const FR = (document.documentElement.lang || "").slice(0, 2) === "fr";
  const tr = (en, fr) => (FR ? fr : en);
  const API = typeof PAY_API !== "undefined" ? PAY_API
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  const P = { items: {}, offset: 0 };
  window.PAP_PROMO = P;

  // "Ends in 1 mo 3 d 04 h 12 min 09 s": months of 30 days, shown from the first month.
  P.left = function (end) {
    let s = Math.max(0, Math.floor(end - (Date.now() / 1000 + P.offset)));
    const mo = Math.floor(s / 2592000); s -= mo * 2592000;
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const z = (n) => String(n).padStart(2, "0");
    return (mo ? mo + tr(" mo ", " mois ") : "") + d + tr(" d ", " j ") + z(h) + " h " + z(m) + " min " + z(s) + " s";
  };
  P.countdown = (end) => `<span class="promo-count" data-promo-end="${end}"><span class="promo-count-label">${tr("Ends in", "Fin dans")}</span> `
    + `<span class="promo-count-time">${P.left(end)}</span></span>`;
  function tick() {
    document.querySelectorAll("[data-promo-end]").forEach((el) => {
      const end = +el.dataset.promoEnd, t = el.querySelector(".promo-count-time");
      if (end <= Date.now() / 1000 + P.offset) {        // over: the catalogue price comes back with the next page
        el.textContent = tr("This offer has ended", "Cette offre est terminée");
        el.removeAttribute("data-promo-end");
        el.classList.add("over");
      } else if (t) t.textContent = P.left(end);
    });
  }

  const css = document.createElement("style");
  css.textContent = ".promo-was{color:#8a8f9c;font-weight:500;text-decoration:line-through;text-decoration-thickness:2px;"
    + "text-decoration-color:#d6283b;margin-right:.35em;font-size:.85em}.promo-now{color:#d6283b}"
    + ".promo-pct{display:inline-block;margin-left:.4em;padding:.1em .5em;border-radius:99px;background:#d6283b;color:#fff;"
    + "font-size:.72rem;font-weight:800;letter-spacing:.02em;vertical-align:.15em}"
    + ".promo-count{display:block;margin-top:.3em;font-size:.78rem;font-weight:700;color:#b3122a;letter-spacing:.01em;"
    + "font-variant-numeric:tabular-nums;white-space:nowrap}.promo-count-label{font-weight:600;color:#6b2030}"
    + ".promo-count.over{color:#8a8f9c}"
    // inside a button or a dark band: the button's own colours
    + ".btn .promo-now,.btn .promo-was{color:inherit}.btn .promo-was{opacity:.7;text-decoration-color:currentColor}"
    + ".btn .promo-pct{background:#fff;color:#d6283b}.promo-count.after-btn{margin:.5em 0 0;font-size:.85rem}"
    + ".hero .promo-count,.book-hero .promo-count,[class*=hero] .promo-count{color:#ffd9de}"
    + "[class*=hero] .promo-count-label{color:#fff}";
  document.head.appendChild(css);

  // the products named near a price: the buy links of its nearest ancestor that has any
  function idsNear(el) {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ids = new Set();
      a.querySelectorAll("a[href], [data-buy], [data-product]").forEach((x) => {
        if (x.dataset.buy) ids.add(x.dataset.buy);
        if (x.dataset.product) ids.add(x.dataset.product);
        const h = x.getAttribute("href") || "";
        const q = h.match(/[?&](?:buy|next)=([a-z0-9-]+)/);
        if (q) ids.add(q[1]);
        const f = h.split(/[?#]/)[0].match(/([a-z0-9-]+)\.html$/);
        if (f && f[1] !== "index") { ids.add(f[1]); ids.add("book-" + f[1] + (FR ? "-fr" : "")); }
      });
      if (ids.size) return [...ids];
    }
    return [];
  }
  P.applyStatic = function () {
    document.querySelectorAll("[data-usd][data-xaf]:not([data-promo-done])").forEach((el) => {
      el.dataset.promoDone = "1";
      if (el.closest(".promo-was, form, select")) return;
      const u = +el.dataset.usd, x = +el.dataset.xaf;
      const hits = idsNear(el).map((id) => P.items[id]).filter((p) => p && p.was_usd === u && p.was_xaf === x);
      if (hits.length !== 1) return;
      const p = hits[0];
      const was = document.createElement("s");
      was.className = "promo-was";
      was.dataset.usd = p.was_usd; was.dataset.xaf = p.was_xaf; was.dataset.promoDone = "1";
      was.textContent = el.textContent;
      el.dataset.usd = p.usd; el.dataset.xaf = p.xaf;
      el.classList.add("promo-now");
      el.before(was);
      const pct = document.createElement("span");
      pct.className = "promo-pct";
      pct.textContent = "−" + p.pct + "%";
      el.after(pct);
      const btn = el.closest("a, button");             // in a button: the countdown goes under it
      (btn || pct).insertAdjacentHTML("afterend", P.countdown(p.end));
      if (btn) btn.nextElementSibling.classList.add("after-btn");
    });
  };

  P.ready = fetch(API + "/promotions").then((r) => r.json()).then((d) => {
    P.items = d.items || {};
    P.offset = (d.now || Date.now() / 1000) - Date.now() / 1000;
    if (Object.keys(P.items).length) setInterval(tick, 1000);
    return P.items;
  }).catch(() => ({}));
})();
