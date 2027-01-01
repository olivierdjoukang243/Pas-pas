// Prix et moyens de paiement des pages de livres et d'examens, dans la devise du pays du visiteur
// (Olivier, 17/12/2026), avec un choix de devise dans l'en-tête.
// Mêmes règles et mêmes réglages enregistrés que la boutique (js/app.js : CURRENCIES, currencyFor,
// pap_currencyChoice, pap_countryChoice, pap_rates) : une devise choisie ici vaut aussi dans la boutique.
// Les prix fixes sont ceux du catalogue (USD et FCFA) ; les autres devises sont des estimations (≈),
// le montant exact s'affiche au paiement. Sans JavaScript, la page garde ses prix écrits ($ et FCFA).
(function () {
  "use strict";
  const ICI = document.currentScript && document.currentScript.src;
  const FR = (document.documentElement.lang || "").slice(0, 2) === "fr";
  const tr = (en, fr) => (FR ? fr : en);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("pap_" + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("pap_" + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  };

  // Comme js/app.js (à garder identique).
  const XAF_PER_EUR = 655.957;
  const CURRENCIES = {
    USD: { label: "$ USD" }, XAF: { label: "FCFA (XAF)" }, XOF: { label: "FCFA (XOF)" }, EUR: { label: "€ EUR" },
    GBP: { label: "£ GBP", perUSD: 0.79 }, CAD: { label: "$ CAD", perUSD: 1.37 }, AUD: { label: "$ AUD", perUSD: 1.52 },
    NZD: { label: "$ NZD", perUSD: 1.68 }, INR: { label: "₹ INR", perUSD: 84, whole: true }, ZAR: { label: "R ZAR", perUSD: 18 },
    NGN: { label: "₦ NGN", perUSD: 1550, whole: true }, GHS: { label: "₵ GHS", perUSD: 15.5 },
    KES: { label: "KSh KES", perUSD: 129, whole: true }, PHP: { label: "₱ PHP", perUSD: 57, whole: true },
    SGD: { label: "$ SGD", perUSD: 1.33 },
    BRL: { label: "R$ BRL", perUSD: 5.5 }, ARS: { label: "$ ARS", perUSD: 1200, whole: true }, MXN: { label: "$ MXN", perUSD: 18 },
    COP: { label: "$ COP", perUSD: 4100, whole: true }, PEN: { label: "S/ PEN", perUSD: 3.7 }, MYR: { label: "RM MYR", perUSD: 4.4 },
    HKD: { label: "HK$ HKD", perUSD: 7.8 }, CNY: { label: "¥ CNY", perUSD: 7.2 }, DKK: { label: "kr DKK", perUSD: 6.9 },
  };
  const EURO = ["AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"];
  function currencyFor(code) {
    if (["CM", "GA", "GQ", "CG", "CF", "TD"].includes(code)) return "XAF";
    if (["CI", "SN", "BJ", "BF", "ML", "NE", "TG", "GW"].includes(code)) return "XOF";
    const own = { NG: "NGN", GH: "GHS", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", IN: "INR", ZA: "ZAR", KE: "KES", PH: "PHP", SG: "SGD",
      BR: "BRL", AR: "ARS", MX: "MXN", CO: "COP", PE: "PEN", MY: "MYR", HK: "HKD", CN: "CNY", DK: "DKK" }[code];
    if (own) return own;
    if (EURO.includes(code)) return "EUR";
    return "USD";
  }
  function guess() {
    try {
      for (const lang of navigator.languages || [navigator.language]) {
        const r = (lang.split("-")[1] || "").toUpperCase();
        if (/^[A-Z]{2}$/.test(r) && r !== "US" && r !== "GB" && r !== "FR") return { code: r, currency: currencyFor(r) };
      }
    } catch { /* rien */ }
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* rien */ }
    const zone = { "Africa/Douala": "CM", "Africa/Libreville": "GA", "Africa/Malabo": "GQ", "Africa/Brazzaville": "CG", "Africa/Bangui": "CF", "Africa/Ndjamena": "TD",
      "Africa/Abidjan": "CI", "Africa/Dakar": "SN", "Africa/Lome": "TG", "Africa/Porto-Novo": "BJ", "Africa/Bamako": "ML", "Africa/Ouagadougou": "BF", "Africa/Niamey": "NE",
      "Africa/Accra": "GH", "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR", "Africa/Johannesburg": "ZA", "Africa/Nairobi": "KE",
      "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Manila": "PH", "Asia/Singapore": "SG", "Pacific/Auckland": "NZ",
      "America/Sao_Paulo": "BR", "America/Argentina/Buenos_Aires": "AR", "America/Buenos_Aires": "AR", "America/Mexico_City": "MX", "America/Bogota": "CO",
      "America/Lima": "PE", "Asia/Kuala_Lumpur": "MY", "Asia/Hong_Kong": "HK", "Asia/Shanghai": "CN", "Europe/Copenhagen": "DK" }[tz];
    if (zone) return { code: zone, currency: currencyFor(zone) };
    if (tz.startsWith("Africa/")) return { code: "", currency: "XAF" };
    if (tz.startsWith("Europe/")) return { code: "", currency: "EUR" };
    if (/^America\/(Toronto|Vancouver|Montreal|Edmonton|Winnipeg|Halifax|Regina|St_Johns)/.test(tz)) return { code: "CA", currency: "CAD" };
    if (tz.startsWith("America/")) return { code: "US", currency: "USD" };
    if (tz.startsWith("Australia/")) return { code: "AU", currency: "AUD" };
    return { code: "", currency: "USD" };
  }

  // Le pays choisi dans la boutique (nom anglais) donne son code ; sinon la détection.
  const NOM_CODE = (() => {
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" }), m = {};
      "CM GA GQ CG CF TD CI SN BJ BF ML NE TG GW NG GH GB CA AU NZ IN ZA KE PH SG BR AR MX CO PE MY HK CN DK US IE FR BE DE IT ES PT NL AT LU CH".split(" ").forEach((c) => { m[dn.of(c)] = c; });
      return m;
    } catch { return {}; }
  })();
  const g = guess();
  const choixPays = store.get("countryChoice", null);
  const st = { code: (choixPays && NOM_CODE[choixPays]) || g.code, currency: store.get("currencyChoice", null) };
  if (!CURRENCIES[st.currency]) st.currency = choixPays && NOM_CODE[choixPays] ? currencyFor(NOM_CODE[choixPays]) : g.currency;
  { const c = new URLSearchParams(location.search).get("cur"); if (CURRENCIES[c]) { st.currency = c; store.set("currencyChoice", c); } }

  const local = () => st.code === "CM";      // MTN MoMo et Orange Money : Cameroun (js/app.js, PAY_METHODS)
  const fmtUSD = (n) => "$" + (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2));
  const fmtXAF = (n) => n.toLocaleString("en-US").replace(/,/g, " ") + " FCFA";
  const fmtMoney = (v, c) => { const d = CURRENCIES[c] && CURRENCIES[c].whole ? 0 : 2;
    return v.toLocaleString(FR ? "fr-FR" : "en-US", { style: "currency", currency: c, currencyDisplay: ["CAD", "AUD", "NZD", "SGD", "HKD", "MXN", "ARS", "COP"].includes(c) ? "symbol" : "narrowSymbol", minimumFractionDigits: d, maximumFractionDigits: d }); };
  const exact = () => st.currency === "USD" || st.currency === "XAF" || (st.currency === "XOF" && local());
  function montant(usd, xaf) {
    const c = st.currency;
    if (c === "USD") return fmtUSD(usd);
    if (c === "XAF") return fmtXAF(xaf);
    if (c === "XOF") return (local() ? "" : "≈ ") + fmtXAF(xaf);
    if (c === "EUR") return "≈ " + fmtMoney(xaf / XAF_PER_EUR, "EUR");
    return "≈ " + fmtMoney(usd * CURRENCIES[c].perUSD, c);
  }
  function moyens() {
    return local() ? tr("MTN MoMo, Orange Money or card", "MTN MoMo, Orange Money ou carte bancaire")
      : tr("card, Apple Pay or Google Pay", "carte bancaire, Apple Pay ou Google Pay");
  }

  function rendre() {
    document.querySelectorAll("[data-usd][data-xaf]").forEach((el) => {
      const u = +el.dataset.usd, x = +el.dataset.xaf;
      if (u && x) el.textContent = montant(u, x);
    });
    document.querySelectorAll("[data-prix-double]").forEach((el) => { el.hidden = true; });
    document.querySelectorAll("[data-paiement]").forEach((el) => {
      el.textContent = tr("Secure payment by ", "Paiement sécurisé par ") + moyens()
        + (exact() ? "" : tr(" · prices in " + CURRENCIES[st.currency].label + " at the live rate, the exact amount is shown at checkout",
          " · prix en " + CURRENCIES[st.currency].label + " au taux du moment, le montant exact s'affiche au paiement"))
        + (el.dataset.paiement ? " · " + el.dataset.paiement : "");
    });
    const s = document.getElementById("devise");
    if (s) s.value = st.currency;
  }

  // Le choix de devise, dans l'en-tête (avant le lien de langue).
  function selecteur() {
    const h = document.querySelector(".header-inner");
    if (!h || document.getElementById("devise")) return;
    const l = document.createElement("label");
    l.className = "devise-pick";
    l.title = tr("Currency", "Devise");
    const s = document.createElement("select");
    s.id = "devise";
    s.setAttribute("aria-label", tr("Currency", "Devise"));
    Object.entries(CURRENCIES).forEach(([k, c]) => { const o = document.createElement("option"); o.value = k; o.textContent = c.label; s.appendChild(o); });
    s.addEventListener("change", () => { st.currency = s.value; store.set("currencyChoice", s.value); rendre(); });
    l.appendChild(s);
    const apres = h.querySelector(".lang-link") || h.querySelector("a.btn-ghost");   // pages anglaises seules : avant « Back to the shop »
    h.insertBefore(l, apres || null);
  }
  const css = document.createElement("style");
  css.textContent = ".devise-pick{margin-left:auto;margin-right:.5rem}.devise-pick select{font:inherit;font-size:.85rem;font-weight:600;color:#1d2f6f;"
    + "background:#fff;border:1px solid #c9cfdc;border-radius:99px;padding:.3em .6em;cursor:pointer}"
    + ".devise-pick+.lang-link,.devise-pick+a.btn-ghost{margin-left:0}"
    // petit écran : le logo mène déjà à la boutique, le bouton « Retour » laisse la place au choix de devise
    + "@media (max-width:560px){.header-inner>a.btn-ghost{display:none}.header-inner .logo{white-space:nowrap}"
    + ".devise-pick select{font-size:.8rem;padding:.25em .4em}}";
  document.head.appendChild(css);

  // Taux du moment : ceux du serveur de la boutique (/taux, relus toutes les 5 minutes), sinon open.er-api.com.
  const API = typeof PAY_API !== "undefined" ? PAY_API
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  const FRAIS = 3e5;
  async function taux() {
    const saved = store.get("rates", null);
    const apply = (r) => Object.keys(CURRENCIES).forEach((k) => { if (CURRENCIES[k].perUSD && +r[k] > 0) CURRENCIES[k].perUSD = +r[k]; });
    if (saved && Date.now() - saved.at < FRAIS) return apply(saved.rates);
    for (const url of [API && API + "/taux", "https://open.er-api.com/v6/latest/USD"]) {
      if (!url) continue;
      try {
        const d = await (await fetch(url)).json();
        if (!d.rates || (d.result && d.result !== "success")) continue;
        store.set("rates", { at: Date.now(), rates: d.rates });
        return apply(d.rates);
      } catch { /* source suivante */ }
    }
    if (saved) apply(saved.rates);
  }
  async function pays() {
    const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), 3500);
    try {
      const d = await (await fetch("https://get.geojs.io/v1/ip/country.json", { signal: ctrl.signal })).json();
      return /^[A-Z]{2}$/.test(d.country) ? d.country : "";
    } catch { return ""; } finally { clearTimeout(tm); }
  }

  selecteur();
  rendre();
  taux().then(rendre);
  setInterval(() => taux().then(rendre), FRAIS);
  // the products on sale right now (js/promo.js, next to this script): old price struck through, new price, countdown
  if (ICI) {
    const s = document.createElement("script");
    s.src = ICI.replace(/devise\.js(\?.*)?$/, "promo.js$1");
    s.onload = () => window.PAP_PROMO && window.PAP_PROMO.ready.then((items) => {
      if (Object.keys(items).length) { window.PAP_PROMO.applyStatic(); rendre(); }
    });
    document.head.appendChild(s);
  }
  if (!choixPays) pays().then((c) => {
    if (!c) return;
    st.code = c;
    if (!store.get("currencyChoice", null)) st.currency = currencyFor(c);
    rendre();
  });
})();
