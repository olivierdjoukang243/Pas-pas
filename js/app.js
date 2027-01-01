// ?demo in the address: try purchases and live lessons without paying (this browser only)
const DEMO = /(^|[?&])demo(&|$)/.test(location.search);

// ====== State ======
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem("pap_" + key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem("pap_" + key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
};

// ====== Views: the home page stays short; each menu entry opens its own part of the page ======
// Every section stays in the page (search engines and no-JS visitors see it all); the script only
// shows one view at a time: home, levels, textbooks, inside, exams, live, author, faq (data-view in index.html).
function viewOf(el) {
  const s = el && el.closest && el.closest("main > section[data-view]");
  return s ? s.dataset.view : null;
}
function showView(v) {
  const sections = [...document.querySelectorAll("main > section[data-view]")];
  if (!sections.length) return;
  let first = true;
  sections.forEach((s) => {
    const on = s.dataset.view === v;
    s.classList.toggle("view-off", !on);
    s.classList.toggle("view-first", on && first && !s.hidden);
    if (on && !s.hidden) first = false;
  });
  document.body.dataset.view = v;
  if (v === "levels" || v === "inside" || v === "textbooks") typeof loadModules === "function" && setTimeout(loadModules, 0);
  document.querySelectorAll("nav.nav a[href^='#']").forEach((a) => {
    const t = document.getElementById(a.getAttribute("href").slice(1));
    a.classList.toggle("on", v !== "home" && viewOf(t) === v);
  });
  requestAnimationFrame(() => typeof clampAll === "function" && clampAll());
}
// Anything brought into view (a link, a button, ?next=) opens its view first.
const nativeScroll = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = function (...args) {
  const v = viewOf(this);
  if (v && document.body.dataset.view !== v) showView(v);
  return nativeScroll.apply(this, args);
};
function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id ? document.getElementById(id) : null;
  const v = viewOf(el) || "home";
  showView(v);
  if (!el || el.classList.contains("view-first")) window.scrollTo(0, 0);
  else nativeScroll.call(el, { block: "start" });
}
window.addEventListener("hashchange", route);
route();

// ====== Currencies ======
// USD and FCFA prices are fixed in the catalogue. XOF has the same parity as XAF.
// EUR is derived from FCFA (fixed parity 655.957). The others are converted from USD at
// live rates: the shop server's /taux (read from the market every 5 minutes), refreshed here every
// 5 minutes while the page is open, open.er-api.com if the server does not answer; the values
// below are the fallback. Mobile money is charged at the FCFA price (Notch Pay); card at
// the USD price when Whop charges them, otherwise at the FCFA price.
const XAF_PER_EUR = 655.957;
const CURRENCIES = {
  USD: { label: "$ USD" },
  XAF: { label: "FCFA (XAF)" },
  XOF: { label: "FCFA (XOF)" },
  EUR: { label: "€ EUR" },
  GBP: { label: "£ GBP", perUSD: 0.79 },
  CAD: { label: "$ CAD", perUSD: 1.37 },
  AUD: { label: "$ AUD", perUSD: 1.52 },
  NZD: { label: "$ NZD", perUSD: 1.68 },
  INR: { label: "₹ INR", perUSD: 84, whole: true },
  ZAR: { label: "R ZAR", perUSD: 18 },
  NGN: { label: "₦ NGN", perUSD: 1550, whole: true },
  GHS: { label: "₵ GHS", perUSD: 15.5 },
  KES: { label: "KSh KES", perUSD: 129, whole: true },
  PHP: { label: "₱ PHP", perUSD: 57, whole: true },
  SGD: { label: "$ SGD", perUSD: 1.33 },
  // the currencies of the local payment methods offered at checkout (Pix, Mercado Pago, Nequi, Yape, DuitNow, AlipayHK…)
  BRL: { label: "R$ BRL", perUSD: 5.5 },
  ARS: { label: "$ ARS", perUSD: 1200, whole: true },
  MXN: { label: "$ MXN", perUSD: 18 },
  COP: { label: "$ COP", perUSD: 4100, whole: true },
  PEN: { label: "S/ PEN", perUSD: 3.7 },
  MYR: { label: "RM MYR", perUSD: 4.4 },
  HKD: { label: "HK$ HKD", perUSD: 7.8 },
  CNY: { label: "¥ CNY", perUSD: 7.2 },
  DKK: { label: "kr DKK", perUSD: 6.9 },
};
const RATES_FRESH = 3e5;
async function refreshRates() {
  const saved = store.get("rates", null);
  const apply = (r) => Object.keys(CURRENCIES).forEach((k) => { if (CURRENCIES[k].perUSD && +r[k] > 0) CURRENCIES[k].perUSD = +r[k]; });
  if (saved && Date.now() - saved.at < RATES_FRESH) return apply(saved.rates);
  for (const url of [PAY_API && `${PAY_API}/taux`, "https://open.er-api.com/v6/latest/USD"]) {
    if (!url) continue;
    try {
      const d = await (await fetch(url)).json();
      if (!d.rates || (d.result && d.result !== "success")) continue;
      store.set("rates", { at: Date.now(), rates: d.rates });
      return apply(d.rates);
    } catch { /* next source */ }
  }
  if (saved) apply(saved.rates);
}

// Every country of residence, by its English name. The shop serves English speakers worldwide.
const ISO = "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(" ");
const regionName = (() => { try { const dn = new Intl.DisplayNames(["en"], { type: "region" }); return (c) => dn.of(c); } catch { return (c) => c; } })();
// French site: countries shown in French; the value (sent to the server) stays the English name.
const regionNameFr = (() => { try { const dn = new Intl.DisplayNames(["fr"], { type: "region" }); return (c) => dn.of(c); } catch { return (c) => c; } })();
const COUNTRY_NAMES = Object.fromEntries(ISO.map((c) => [c, regionName(c)]));
const COUNTRIES = [...Object.values(COUNTRY_NAMES).sort((a, b) => a.localeCompare(b, "en")), "Other country"];
// Each method lists the countries of residence where it is available; no list = every country.
// The checkout only shows the methods of the buyer's country of residence.
const PAY_METHODS = {
  momo: { label: "MTN MoMo", phone: true, countries: ["Cameroon"] },
  om: { label: "Orange Money", phone: true, countries: ["Cameroon"] },
  card: { label: t("Credit or debit card, Google Pay or Apple Pay", "Carte bancaire, Google Pay ou Apple Pay") },
};
const CM_MOBILE = /^(?:\+?237)?6\d{8}$/;

// ====== Visitor's country ======
// Country code → currency and checkout country. Euro-zone countries use EUR.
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
const localeFor = (code) => ({ code, currency: currencyFor(code), country: COUNTRY_NAMES[code] || "Other country" });

// First guess, available instantly: the browser's region (en-CM, fr-CA…), then its time zone.
// Time zones are a weak signal: Windows often sets Cameroon to "West Central Africa" (Africa/Lagos).
function guessLocale() {
  try {
    for (const lang of navigator.languages || [navigator.language]) {
      const region = (lang.split("-")[1] || "").toUpperCase();
      if (/^[A-Z]{2}$/.test(region) && region !== "US" && region !== "GB" && region !== "FR") return localeFor(region);
    }
  } catch { /* ignore */ }
  let tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* ignore */ }
  const byZone = { "Africa/Douala": "CM", "Africa/Libreville": "GA", "Africa/Malabo": "GQ", "Africa/Brazzaville": "CG", "Africa/Bangui": "CF", "Africa/Ndjamena": "TD",
    "Africa/Abidjan": "CI", "Africa/Dakar": "SN", "Africa/Lome": "TG", "Africa/Porto-Novo": "BJ", "Africa/Bamako": "ML", "Africa/Ouagadougou": "BF", "Africa/Niamey": "NE",
    "Africa/Accra": "GH", "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR", "Africa/Johannesburg": "ZA", "Africa/Nairobi": "KE",
    "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Manila": "PH", "Asia/Singapore": "SG", "Pacific/Auckland": "NZ",
    "America/Sao_Paulo": "BR", "America/Argentina/Buenos_Aires": "AR", "America/Buenos_Aires": "AR", "America/Mexico_City": "MX", "America/Bogota": "CO",
    "America/Lima": "PE", "Asia/Kuala_Lumpur": "MY", "Asia/Hong_Kong": "HK", "Asia/Shanghai": "CN", "Europe/Copenhagen": "DK" };
  if (byZone[tz]) return localeFor(byZone[tz]);
  if (tz === "Africa/Lagos") return { code: "", currency: "XAF", country: "Other country" }; // Nigeria or Central Africa: settled by the IP lookup
  if (tz.startsWith("Africa/")) return { code: "", currency: "XAF", country: "Other country" };
  if (tz.startsWith("Europe/")) return { code: "", currency: "EUR", country: "Other country" };
  if (/^America\/(Toronto|Vancouver|Montreal|Edmonton|Winnipeg|Halifax|Regina|St_Johns)/.test(tz)) return localeFor("CA");
  if (tz.startsWith("America/")) return localeFor("US");
  if (tz.startsWith("Australia/")) return localeFor("AU");
  return { code: "", currency: "USD", country: "Other country" };
}

// Then the reliable answer: the country of the visitor's connection (free lookup, no key).
async function lookupCountry() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch("https://get.geojs.io/v1/ip/country.json", { signal: ctrl.signal });
    const data = await res.json();
    return /^[A-Z]{2}$/.test(data.country) ? data.country : "";
  } catch { return ""; } finally { clearTimeout(timer); }
}
const guess = guessLocale();

// A currency the visitor picks by hand wins over detection, and is remembered.
const state = {
  currency: store.get("currencyChoice", null) || guess.currency,
  country: store.get("countryChoice", null) || guess.country,   // detected, unless the visitor chose another
  countryDetected: guess.country,
  level: store.get("level", "A0"),
};
if (!CURRENCIES[state.currency]) state.currency = guess.currency;
// ?cur=XAF : a payment logo clicked on the policies page brings its currency with it
{ const c = new URLSearchParams(location.search).get("cur");
  if (CURRENCIES[c]) { state.currency = c; store.set("currencyChoice", c); } }
if (!COUNTRIES.includes(state.country)) state.country = guess.country;
const NAME_TO_CODE = Object.fromEntries(Object.entries(COUNTRY_NAMES).map(([c, n]) => [n, c]));
// A country chosen by the visitor brings its currency, unless a currency was also picked by hand.
if (store.get("countryChoice", null) && !store.get("currencyChoice", null)) state.currency = currencyFor(NAME_TO_CODE[state.country] || "");
const countryChosen = () => !!store.get("countryChoice", null);

// The country of residence is detected; the visitor can choose another one anywhere it is shown.
// It decides the payment methods and, unless a currency was picked by hand, the currency.
function setCountry(name, manual) {
  if (!COUNTRIES.includes(name)) return;
  const before = state.currency;
  state.country = name;
  if (manual) {
    store.set("countryChoice", name === state.countryDetected ? null : name);
    store.set("currencyChoice", null);          // a country chosen by hand brings its own currency
  }
  if (!store.get("currencyChoice", null)) {
    const cur = currencyFor(NAME_TO_CODE[name] || "");
    if (CURRENCIES[cur]) state.currency = cur;
  }
  renderCurrencyPicker();
  renderPrices();
  renderResidence();
  if ($("#checkoutForm")) { renderResidenceCheckout(); renderPayOptions(); }
  if (manual) {
    const methods = methodsFor(name).map(([, m]) => m.label).join(", ");
    announce(t(`Your country is now set to ${name}. Prices are shown in ${CURRENCIES[state.currency].label}${before !== state.currency ? " (updated)" : ""}, and you can pay with ${methods}.`,
      `Votre pays est maintenant ${countryLabel(name)}. Les prix sont affichés en ${CURRENCIES[state.currency].label}${before !== state.currency ? " (mis à jour)" : ""}, et vous pouvez payer par ${methods}.`));
    flashUpdated();
  }
}

// ====== Feedback: every choice shows on the whole page ======
// What needs the visitor's action next comes into view by itself (smoothly, unless reduced motion is asked).
function bringIntoView(el, focusEl) {
  if (!el) return;
  const smooth = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center" });
  if (focusEl) focusEl.focus({ preventScroll: true });
}
// Any error message that appears in a form is brought into view.
new MutationObserver((changes) => {
  for (const c of changes) if (c.target.classList?.contains("form-error") && !c.target.hidden) bringIntoView(c.target);
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden"] });

function announce(text) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); }
  // an open dialog sits above the page: the message goes inside it to stay visible
  const host = modal.open ? modal : document.body;
  if (t.parentElement !== host) host.appendChild(t);
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => t.classList.remove("show"), 10000);   // a confirmation stays 10 seconds
}
// An action in progress: the button turns a wheel and can't be pressed twice.
function busy(btn, on) {
  if (!btn) return;
  btn.disabled = on;
  btn.classList.toggle("is-busy", on);
  if (on) btn.setAttribute("aria-busy", "true"); else btn.removeAttribute("aria-busy");
}
function flashUpdated() {
  document.querySelectorAll("#levelPanel, #methodBand, #compareTable, #examSoon, #liveGrid, #residenceLine, #payLocal, #payCurrency, #currencyPicker, .checkout .totals, #payMethods")
    .forEach((el) => { el.classList.remove("just-updated"); void el.offsetWidth; el.classList.add("just-updated"); });
}

// ====== Searchable picker (long lists: countries, currencies) ======
const PICKERS = {};
const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function pickerHTML(id, { label, options, value, name, onChange }) {
  PICKERS[id] = { options, onChange };
  const cur = options.find((o) => o.value === value) || { label: value };
  return `<div class="picker" data-picker="${id}">
    <input type="hidden" id="${id}" ${name ? `name="${name}"` : ""} value="${esc(value)}">
    <button type="button" class="picker-btn" id="${id}-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(label)}: ${esc(cur.label)}">
      <span>${esc(cur.label)}</span><span aria-hidden="true">▾</span></button>
    <div class="picker-pop" hidden>
      <input type="search" class="picker-search" placeholder="${t("Search…", "Rechercher…")}" aria-label="${t("Search", "Rechercher")} ${esc(label)}" autocomplete="off">
      <ul class="picker-list" role="listbox" aria-label="${esc(label)}"></ul>
    </div>
  </div>`;
}
function pickerFill(box, q = "") {
  const { options } = PICKERS[box.dataset.picker];
  const v = box.querySelector('input[type="hidden"]').value, f = fold(q.trim());
  const list = options.filter((o) => !f || fold(o.label + " " + (o.keys || "")).includes(f));
  box.querySelector(".picker-list").innerHTML = list.length
    ? list.map((o, i) => `<li role="option" data-value="${esc(o.value)}" aria-selected="${o.value === v}" class="${i === 0 && f ? "active" : ""}">${esc(o.label)}${o.hint ? ` <small>${esc(o.hint)}</small>` : ""}</li>`).join("")
    : `<li class="none">${t("No matches", "Aucun résultat")}</li>`;
}
function pickerOpen(box, open) {
  document.querySelectorAll(".picker-pop:not([hidden])").forEach((p) => { if (p.parentElement !== box) { p.hidden = true; p.parentElement.querySelector(".picker-btn").setAttribute("aria-expanded", "false"); } });
  const pop = box.querySelector(".picker-pop");
  pop.hidden = !open;
  box.querySelector(".picker-btn").setAttribute("aria-expanded", String(open));
  if (open) {
    const s = box.querySelector(".picker-search"); s.value = ""; pickerFill(box);
    s.focus();
    box.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "center" });
  }
}
function pickerChoose(box, value) {
  pickerOpen(box, false);
  box.querySelector('input[type="hidden"]').value = value;
  box.querySelector(".picker-btn").focus();
  PICKERS[box.dataset.picker].onChange?.(value);
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".picker-btn");
  if (btn) { const box = btn.closest(".picker"); pickerOpen(box, box.querySelector(".picker-pop").hidden); return; }
  const li = e.target.closest(".picker-list li[data-value]");
  if (li) { pickerChoose(li.closest(".picker"), li.dataset.value); return; }
  if (!e.target.closest(".picker")) document.querySelectorAll(".picker").forEach((b) => { if (!b.querySelector(".picker-pop").hidden) pickerOpen(b, false); });
});
document.addEventListener("input", (e) => { if (e.target.classList.contains("picker-search")) pickerFill(e.target.closest(".picker"), e.target.value); });
document.addEventListener("keydown", (e) => {
  const box = e.target.closest?.(".picker");
  if (!box || box.querySelector(".picker-pop").hidden) return;
  const items = [...box.querySelectorAll(".picker-list li[data-value]")];
  let i = items.findIndex((x) => x.classList.contains("active"));
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    i = e.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
    items.forEach((x, k) => x.classList.toggle("active", k === i));
    items[i]?.scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    e.preventDefault();
    const pick = items[i] || (items.length === 1 ? items[0] : null);
    if (pick) pickerChoose(box, pick.dataset.value);
  } else if (e.key === "Escape") { e.preventDefault(); pickerOpen(box, false); box.querySelector(".picker-btn").focus(); }
});

const countryLabel = (c) => !FR ? c : c === "Other country" ? "Autre pays" : NAME_TO_CODE[c] ? regionNameFr(NAME_TO_CODE[c]) : c;
const COUNTRY_OPTIONS = () => COUNTRIES.map((c) => ({ value: c, label: countryLabel(c), keys: (NAME_TO_CODE[c] || "") + (FR ? " " + c : "") }))
  .sort((a, b) => (a.value === "Other country") - (b.value === "Other country") || a.label.localeCompare(b.label, LANG));
const currencyName = (() => { try { const dn = new Intl.DisplayNames(["en"], { type: "currency" }); return (c) => dn.of(c); } catch { return (c) => c; } })();
function renderCurrencyPicker() {
  const box = $("#currencyPicker");
  if (!box) return;
  box.innerHTML = pickerHTML("currency", { label: t("Currency", "Devise"), value: state.currency,
    options: Object.entries(CURRENCIES).map(([k, c]) => ({ value: k, label: c.label, keys: currencyName(k) })),
    onChange: (v) => {
      state.currency = v; store.set("currencyChoice", v);
      renderCurrencyPicker(); renderPrices(); if ($("#checkoutForm")) renderPayDetails();
      const exactHere = cardUSD() ? ["USD", "XAF", "XOF"].includes(v) : ["XAF", "XOF"].includes(v);
      announce(t(`Prices are now shown in ${CURRENCIES[v].label}.${exactHere ? "" : cardUSD() ? " Converted at the live rate. Card payments are charged in US dollars." : " Converted at the live rate. Every payment is charged in FCFA."}`,
        `Les prix sont maintenant affichés en ${CURRENCIES[v].label}.${exactHere ? "" : cardUSD() ? " Convertis au taux du moment : la carte se paie en dollars US." : " Convertis au taux du moment : tout paiement se fait en FCFA."}`));
      flashUpdated();
    } });
}

// The payment logos of the footer lead to the courses, priced in the currency of that method
// (US dollars for card, Apple Pay and Google Pay; FCFA for MTN MoMo and Orange Money).
document.addEventListener("click", (e) => {
  const a = e.target.closest(".pay-link");
  if (!a || !CURRENCIES[a.dataset.cur] || a.dataset.cur === state.currency) return;
  state.currency = a.dataset.cur; store.set("currencyChoice", a.dataset.cur);
  try { renderCurrencyPicker(); renderPrices(); } catch { /* a page without prices: the choice is kept */ }
});

const residenceNote = () => countryChosen() ? t("your choice", "votre choix") : t("detected automatically", "détecté automatiquement");

function renderResidence() {
  const box = $("#residenceLine");
  if (!box) return;
  box.innerHTML = `<div class="res-field"><span class="res-label" id="resCountryLabel">${t("Your country of residence", "Votre pays de résidence")} <small>(${residenceNote()})</small></span>
    ${pickerHTML("resCountry", { label: t("Country of residence", "Pays de résidence"), options: COUNTRY_OPTIONS(), value: state.country, onChange: (v) => setCountry(v, true) })}</div>
    <span>${t("Ways to pay:", "Moyens de paiement :")} ${methodsFor(state.country).map(([, m]) => m.label).join(", ")}.</span>`;
  renderPayLocal();
}

const localFCFA = () => methodsFor(state.country).some(([, m]) => m.phone);
// Who charges card payments, as the shop server says (/stock): "whop", in US dollars at the
// catalogue's USD price (seller Nuvalex LLC), or "notchpay", in FCFA. The demo shows Whop.
let CARD = PAY_API ? "" : "whop";
const cardUSD = () => CARD === "whop";

// What the visitor's currency means for them: exact price, or an estimate of a US dollar charge.
function renderPayCurrency() {
  const box = $("#payCurrency");
  if (!box) return;
  const c = state.currency, label = CURRENCIES[c].label;
  if (cardUSD()) {
    // card: US dollars at the catalogue's USD price; mobile money (Cameroon): FCFA
    const local = localFCFA(), fcfa = c === "XAF" || (c === "XOF" && local);
    box.innerHTML = FR ? `<h3>Votre devise : ${esc(label)}</h3><p>${c === "USD"
      ? `Les prix sont affichés en ${esc(label)} : c'est le montant exact que vous paierez par carte${local ? " (le mobile money se paie en FCFA)" : ""}.`
      : fcfa && local ? `Les prix sont affichés en ${esc(label)} : c'est le montant exact que vous paierez par mobile money. La carte se paie en dollars US.`
      : `Les prix en ${esc(label)} sont indicatifs. La carte se paie en dollars US, au prix indiqué au paiement${local ? ", le mobile money en FCFA" : ""}, et votre banque fait la conversion.`}
      Vous pouvez changer de devise en haut de la page.</p>`
      : `<h3>Your currency: ${esc(label)}</h3><p>${c === "USD"
      ? `Prices are shown in ${esc(label)}. This is the exact amount you'll pay by card${local ? " (mobile money is paid in FCFA)" : ""}.`
      : fcfa && local ? `Prices are shown in ${esc(label)}. This is the exact amount you'll pay by mobile money. Card payments are charged in US dollars.`
      : `Prices in ${esc(label)} are indicative. Card payments are charged in US dollars, at the price shown at checkout${local ? ", and mobile money in FCFA" : ""}. Your bank handles the conversion.`}
      You can change the currency at the top of the page.</p>`;
    return;
  }
  // every payment (mobile money, card) is charged in FCFA, at the catalogue's FCFA price
  const exact = c === "XAF" || (c === "XOF" && localFCFA());
  box.innerHTML = FR ? `<h3>Votre devise : ${esc(label)}</h3><p>${exact
    ? `Les prix sont affichés en ${esc(label)} : c'est le montant exact que vous paierez, par mobile money ou par carte.`
    : `Les prix en ${esc(label)} sont indicatifs. Tous les paiements (mobile money, carte) se font en francs CFA (FCFA), au prix fixe indiqué au paiement, et votre banque fait la conversion.`}
    Vous pouvez changer de devise en haut de la page.</p>`
    : `<h3>Your currency: ${esc(label)}</h3><p>${exact
    ? `Prices are shown in ${esc(label)}. This is the exact amount you'll pay, by mobile money or card.`
    : `Prices in ${esc(label)} are indicative. Every payment (mobile money, card) is charged in CFA francs (FCFA), at the fixed price shown at checkout, and your bank handles the conversion.`}
    You can change the currency at the top of the page.</p>`;
}

// The local methods of the visitor's country of residence, and only that country.
function renderPayLocal() {
  const box = $("#payLocal");
  if (!box) return;
  const local = methodsFor(state.country).filter(([, m]) => m.countries);
  box.hidden = !local.length;
  if (!local.length) return;
  box.innerHTML = `<h3>${esc(countryLabel(state.country))}</h3>
    <p>${t(`Pay with ${local.map(([, m]) => m.label).join(" or ")} in ${local.some(([, m]) => m.phone) ? "FCFA" : "local currency"}, then confirm the payment on your phone.`,
      `Payez par ${local.map(([, m]) => m.label).join(" ou ")} en ${local.some(([, m]) => m.phone) ? "FCFA" : "monnaie locale"}, puis confirmez le paiement sur votre téléphone.`)}</p>
    <div class="chips">${local.map(([k, m]) => `<span class="chip chip-${k}">${m.label}</span>`).join("")}</div>`;
}

function renderResidenceCheckout() {
  const box = $("#coResidence");
  if (!box) return;
  box.innerHTML = `<div class="res-field"><span class="res-label">${t("Country of residence", "Pays de résidence")} <small>(${residenceNote()})</small></span>
    ${pickerHTML("coCountry", { label: t("Country of residence", "Pays de résidence"), name: "country", options: COUNTRY_OPTIONS(), value: state.country, onChange: (v) => setCountry(v, true) })}</div>`;
}
if (!LEVELS.some((l) => l.code === state.level)) state.level = "A0";

const $ = (sel) => document.querySelector(sel);
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const levelOf = (code) => LEVELS.find((l) => l.code === code);

const fmtUSD = (n) => "$" + n.toLocaleString("en-US");
const fmtXAF = (n) => n.toLocaleString("en-US").replace(/,/g, " ") + " FCFA";
const fmtMoney = (value, code) => { const d = CURRENCIES[code]?.whole ? 0 : 2;
  return value.toLocaleString("en-US", { style: "currency", currency: code, currencyDisplay: ["CAD", "AUD", "NZD", "SGD", "HKD", "MXN", "ARS", "COP"].includes(code) ? "symbol" : "narrowSymbol", minimumFractionDigits: d, maximumFractionDigits: d }); };

// Price shown in the selected currency. "≈" marks a conversion; USD and FCFA are exact.
function amount(usd, xaf, currency = state.currency) {
  if (currency === "USD") return fmtUSD(usd);
  // FCFA: the price charged by mobile money (Notch Pay, in XAF); USD: by card (Whop)
  if (currency === "XAF") return fmtXAF(xaf);
  if (currency === "XOF") return (localFCFA() ? "" : "≈ ") + fmtXAF(xaf);
  if (currency === "EUR") return "≈ " + fmtMoney(xaf / XAF_PER_EUR, "EUR");
  return "≈ " + fmtMoney(usd * CURRENCIES[currency].perUSD, currency);
}
const price = (p) => amount(p.usd, p.xaf);
// A product on sale (js/promo.js, prices from the shop server): old price struck through, new price, discount, countdown.
const priceTag = (p) => p.promo && window.PAP_PROMO
  ? `<s class="promo-was">${amount(p.was_usd, p.was_xaf)}</s><span class="promo-now">${price(p)}</span><span class="promo-pct">−${p.promo.pct}%</span>${window.PAP_PROMO.countdown(p.promo.end)}`
  : price(p);
// Half price for owners of the course, from the catalogue price as the server does; none when the sale price is lower.
function halfOf(p) {
  const usd = Math.ceil((p.was_usd ?? p.usd) / 2), xaf = Math.ceil((p.was_xaf ?? p.xaf) / 200) * 100;
  return p.promo && p.xaf <= xaf ? null : { usd, xaf };
}
// Short product name for notes: "A1 Part 1", "A0".
const shortName = (x) => (x.kind === "part" ? `${x.level} Part ${x.part}` : x.level);

// Pre-order: not deliverable yet, paid now and sent as soon as it is ready (policies, 2-3).
const isPre = (p) => p.ready === false && !!p.preorder;
// Ready on the site but not yet in the shop's stock (server /stock): shown "Coming soon", not sold.
const SOON = new Set();
const buyable = (p) => (p.ready !== false && !SOON.has(p.id)) || isPre(p);
const waitTag = (p) => SOON.has(p.id) ? t("Coming soon", "Bientôt disponible") : t("In preparation", "En préparation");
const buyLabel = (p) => isPre(p) ? t("Pre-order", "Précommander") : t("Buy", "Acheter");
// The parts of a pack already deliverable: sent at once with a pre-order of the pack.
const readyParts = (p) => p.kind === "level" ? PRODUCTS.filter((x) => x.level === p.level && x.kind === "part" && x.ready !== false && !SOON.has(x.id))
  : p.kind === "method" ? PRODUCTS.filter((x) => ["part", "level"].includes(x.kind) && inMethod(x) && x.ready !== false && !SOON.has(x.id) && !(x.kind === "part" && PRODUCTS.some((l) => l.kind === "level" && l.level === x.level && l.ready !== false))) : [];
const PRE_NOTE = t("We'll email your files as soon as they're ready, and you can cancel for a full refund until then.",
  "Nous vous envoyons les fichiers par e-mail dès qu'ils sont prêts, et vous pouvez annuler jusque-là pour un remboursement intégral.");

// Savings are computed from the catalogue, never typed by hand.
function levelSaving(code) {
  const parts = PRODUCTS.filter((p) => p.level === code && p.kind === "part");
  const full = PRODUCTS.find((p) => p.level === code && p.kind === "level");
  if (parts.length < 2 || !full) return null;
  return { usd: parts.reduce((s, p) => s + p.usd, 0) - full.usd, xaf: parts.reduce((s, p) => s + p.xaf, 0) - full.xaf };
}
// The method holds the levels it lists (A0 to B1), not every level on sale.
const inMethod = (x) => byId("complete-method").includes.some((id) => id.slice(0, 2).toUpperCase() === x.level);
function methodSaving() {
  const levels = PRODUCTS.filter((p) => p.kind === "level" && inMethod(p));
  const m = byId("complete-method");
  return { usd: levels.reduce((s, p) => s + p.usd, 0) - m.usd, xaf: levels.reduce((s, p) => s + p.xaf, 0) - m.xaf };
}

// ====== Covers ======
// One illustration per product, with no text in it (atelier: couvertures.py); the page lays the level
// on it in English or French. COVERS lists the covers already in img/covers/: any other product shows
// the graphic cover in its level colours, so a missing image never leaves a hole.
const COVERS = new Set([]);
const COVER_HUE = { DELF: 168, DALF: 286, TCF: 227, TEF: 7, Live: 38 };
// A textbook (kind manual) shows page 1 of the book itself (p.cover, atelier:
// manuels_boutique.py --couvertures); without it, the cover of its course (owners[0]).
// Its level is the first part of its volume (A1-P2 -> A1).
const manualLevel = (p) => p.vol.split("-")[0];
// the level tab that holds a product (a textbook's level field is "Textbook · A1")
const tabLevel = (p) => p.kind === "manual" ? manualLevel(p) : p.level;
function coverHTML(p, cls = "") {
  if (p.kind === "manual" && p.cover) return `<div class="cover cover-book${p.books ? " cover-lot" : ""}${cls ? " " + cls : ""}" aria-hidden="true"><img src="${FR ? "../" : ""}${p.cover}" alt="" loading="lazy" width="600" height="849"></div>`;
  const id = p.kind === "live" ? "live" : p.kind === "manual" ? p.owners[0] : p.id, img = COVERS.has(id);
  const l = levelOf(p.kind === "manual" ? manualLevel(p) : p.level);
  const hue = l ? l.hue : COVER_HUE[p.level] ?? 227;
  const [big, ...rest] = p.kind === "exam" ? p.exam.split(" ") : [p.kind === "live" ? t("Live", "Direct") : p.kind === "manual" ? manualLevel(p) : p.level];
  const small = p.kind === "exam" ? rest.join(" ") : p.kind === "part" ? t(`Part ${p.part}`, `Partie ${p.part}`)
    : p.kind === "level" ? t("Full level", "Niveau entier") : p.kind === "method" ? t("Complete method", "Méthode complète")
    : p.kind === "live" ? t("With Olivier", "Avec Olivier")
    : p.kind === "manual" ? (p.books ? t("Textbooks 1 + 2", "Manuels 1 + 2") : t("Textbook", "Manuel") + (p.vol.includes("-P") ? " " + p.vol.slice(-1) : "")) : "";
  return `<div class="cover${img ? " has-img" : ""}${cls ? " " + cls : ""}" style="--h:${hue}" aria-hidden="true">${img ? `<img src="${FR ? "../" : ""}img/covers/${id}.webp" alt="" loading="lazy" width="1200" height="800">` : ""}<b>${big}</b>${small ? `<span>${small}</span>` : ""}</div>`;
}

// ====== Levels ======
function renderLevelTabs() {
  if (!$("#levelTabs")) return;
  $("#levelTabs").innerHTML = LEVELS.map((l) => `<button role="tab" aria-selected="${l.code === state.level}" data-level="${l.code}" class="${l.status === "prep" ? "prep" : ""}" style="--h:${l.hue}">
    <b>${l.name.replace(/ (\d)$/, "\u00a0$1")}</b><span>${l.code}${l.status === "prep" ? " · In preparation" : ""}</span></button>`).join("");
}

// Module titles come from the workshop export (js/modules.js), never typed here.
function modulesOf(p) {
  if (typeof MODULES === "undefined") return null;
  if (MODULES[p.id]) return [{ offset: p.part === 2 ? 8 : 0, data: MODULES[p.id] }];
  // a textbook holds the modules of its course, numbered 1 to 8 as the book prints them
  if (p.kind === "manual" && MODULES[p.owners[0]]) return [{ offset: 0, data: MODULES[p.owners[0]] }];
  if (p.kind === "level" || (p.kind === "manual" && p.books)) {
    const base = p.kind === "manual" ? manualLevel(p).toLowerCase() : p.id.replace("-complete", "");
    const parts = [1, 2].map((n) => MODULES[`${base}-part${n}`]);
    if (parts.every(Boolean)) return parts.map((data, i) => ({ offset: i * 8, data }));
  }
  return null;
}

function modulesHTML(p) {
  const groups = modulesOf(p);
  if (!groups) return "";
  const count = groups.reduce((s, g) => s + g.data.modules.length, 0);
  const lists = groups.map((g) => `<ol class="mod-list" start="${g.offset + 1}">
      ${g.data.modules.map((m) => `<li>${m.titre}</li>`).join("")}
    </ol>${g.data.bilan ? `<p class="mod-bilan">${/^level check/i.test(g.data.bilan.titre) ? g.data.bilan.titre.replace(/^level check/i, "Progress test") : `Progress test · ${g.data.bilan.titre}`}</p>` : ""}`).join("");
  return `<details class="mods"><summary>See all ${count} modules</summary>${lists}</details>`;
}

function productRow(p) {
  const saving = p.kind === "level" ? levelSaving(p.level) : null;
  return `<li class="prod">
    ${coverHTML(p, "cover-prod")}
    <div class="prod-body">
      <strong>${p.name}</strong>
      <small>${["part", "level"].includes(p.kind) ? t("Self-study course · ", "Cours en autonomie · ") : ""}${p.contents}${saving ? ` · <span class="ok">save ${amount(saving.usd, saving.xaf)} vs. buying both parts</span>` : ""}</small>
      <p>${p.desc}</p>
      ${modulesHTML(p)}
    </div>
    <div class="prod-buy">
      <span class="price">${priceTag(p)}</span>
      ${!buyable(p) ? `<span class="tag soon">${waitTag(p)}</span>` : `<button class="btn ${p.kind === "level" ? "btn-primary" : "btn-ghost"} mini" data-buy="${p.id}">${buyLabel(p)}</button>`}
      ${isPre(p) ? `<span class="pre-note">${readyParts(p).length ? `${readyParts(p).map((x) => shortName(x)).join(", ")} can already be bought on its own. This pre-order sends the whole level as soon as the last part is illustrated, and you can cancel for a full refund until then.` : `Illustrations are in progress. ${PRE_NOTE}`}</span>` : ""}
    </div>
  </li>`;
}

function renderLevelPanel() {
  if (!$("#levelPanel")) return;
  const l = levelOf(state.level);
  // only the courses (Olivier, 20/12/2026: a textbook listed like a course could be bought by
  // someone who wanted the course); the level's textbooks get a note that leads to their menu
  const products = PRODUCTS.filter((p) => p.level === l.code && p.kind !== "manual")
    .sort((a, b) => (b.kind === "level") - (a.kind === "level") || (a.part || 0) - (b.part || 0));
  const books = PRODUCTS.filter((p) => p.kind === "manual" && !p.books && manualLevel(p) === l.code);
  const bookNote = books.length ? `<a href="#textbooks" class="lp-book">
      <span class="lp-book-covers">${books.map((p) => coverHTML(p, "cover-mini")).join("")}</span>
      <span><b>Prefer a book?</b> ${l.code} also exists as ${books.length > 1 ? books.length + " textbooks" : "a textbook"}: a separate product, the course in one printable book (PDF + MP3), without the online lessons. From ${price(books[0])}, half price if you have the ${l.code} Self-Study Course.</span>
      <span class="lp-book-go">See the ${l.code} textbook${books.length > 1 ? "s" : ""} &rarr;</span>
    </a>` : "";
  const head = `<div class="lp-head" style="--h:${l.hue}">
      <div class="lp-title"><span class="lp-code">${l.code}</span><div><h3>${l.name}</h3><p>${l.status === "prep" ? l.note : LEVEL_INTRO[l.code]}</p></div></div>
    </div>`;
  if (l.status === "prep") {
    $("#levelPanel").innerHTML = head + `<div class="lp-empty"><p>${l.code} isn't on sale yet. Levels from Introduction to Advanced 2 are available now.</p>
      <button class="btn btn-ghost mini" data-level="C2">See C2</button></div>`;
  } else {
    const g = bundleOf(l.code), gs = g && bundleSaving(g);
    // the level's group, at the top of the tab: what it saves, the price struck through, one click to see it
    const codes = g ? g.includes.map((id) => id.slice(0, 2).toUpperCase()).join(", ").replace(/, ([^,]*)$/, " and $1") : "";
    const saves = gs && gs.usd > 0;
    const groupNote = g ? `<button type="button" class="lp-group" data-group="${g.id}" style="--h:${g.hue}">
      <span class="lp-group-badge">Best value</span>
      <span class="group-letter">${g.group}</span>
      <span class="lp-group-text"><b>${saves ? `Save ${amount(gs.usd, gs.xaf)}: get ${codes} together` : `Get ${codes} together`}</b>
        <span>Group ${g.group} · ${g.includes.length} full levels in one order · ${saves ? `<s>${amount(g.usd + gs.usd, g.xaf + gs.xaf)}</s> ` : ""}<strong>${price(g)}</strong></span></span>
      <span class="lp-group-cta">See group ${g.group} &rarr;</span>
    </button>` : "";
    $("#levelPanel").innerHTML = head + groupNote + `<ol class="prods">${products.map(productRow).join("")}</ol>` + bookNote;
  }
  document.querySelectorAll("#levelTabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.level === l.code));
}

// ====== Textbooks (Olivier, 19/12/2026: « presque invisible » at the bottom of a level tab) ======
// Their own menu entry and view, with the real covers; a strip on the home page and above the
// level tabs leads there. Everything comes from MANUALS in js/products.js.
function halfPriceNote(p) {
  const h = halfOf(p);
  const m = p.vol.match(/^(\w\d)-P(\d)$/), scope = m ? `${m[1]} Part ${m[2]}` : p.vol;
  const what = p.books ? `an ${p.vol} Self-Study Course (Part 1, Part 2 or the full level, ` : `the ${scope} Self-Study Course (`;
  return h ? `Half price with ${what}bought alone, in a group or in a method): you pay ${amount(h.usd, h.xaf)}. Order with the email address of your course order.` : "";
}
const TB_STRIP_END = "2027-02-01T00:00:00";   // last day shown: 31 January 2027 (visitor's time)
// Textbooks by level: one tab per level that has textbooks, the whole level (books: 2) first, then its books in order.
const tbLevels = () => [...new Set(PRODUCTS.filter((p) => p.kind === "manual").map(manualLevel))]
  .sort((a, b) => LEVELS.findIndex((l) => l.code === a) - LEVELS.findIndex((l) => l.code === b));
function tbVolume(p) {
  return p.books ? "Both books" : p.vol.includes("-P") ? `Book ${p.vol.slice(-1)} of 2` : "Complete level";
}
function tbSaving(p) {
  const singles = PRODUCTS.filter((x) => x.kind === "manual" && !x.books && manualLevel(x) === manualLevel(p));
  const usd = singles.reduce((n, x) => n + x.usd, 0) - p.usd, xaf = singles.reduce((n, x) => n + x.xaf, 0) - p.xaf;
  return singles.length > 1 && usd > 0 ? amount(usd, xaf) : "";
}
function renderTextbooks() {
  const books = PRODUCTS.filter((p) => p.kind === "manual");
  const levels = tbLevels();
  if (!levels.includes(state.tbLevel)) state.tbLevel = levels.includes(state.level) ? state.level : levels[0];
  const tabs = $("#textbookTabs");
  if (tabs) tabs.innerHTML = levels.length > 1 ? levels.map((c) => {
    const l = levelOf(c), n = books.filter((p) => !p.books && manualLevel(p) === c).length;
    return `<button role="tab" aria-selected="${c === state.tbLevel}" data-tb-level="${c}" style="--h:${l ? l.hue : 227}">
      <b>${l ? l.name.replace(/ (\d)$/, "\u00a0$1") : c}</b><span>${c} · ${n > 1 ? n + " books" : "1 book"}</span></button>`;
  }).join("") : "";
  const shown = books.filter((p) => manualLevel(p) === state.tbLevel)
    .sort((a, b) => (b.books || 0) - (a.books || 0) || a.vol.localeCompare(b.vol));
  const box = $("#textbooksList");
  if (box) box.innerHTML = shown.map((p) => {
    const l = levelOf(manualLevel(p));
    const save = p.books ? tbSaving(p) : "";
    return `<article class="tb-card${p.books ? " tb-card-lot" : ""}" style="--h:${l ? l.hue : 227}">
      ${p.books ? `<span class="tb-best">Best value${save ? ` · save ${save}` : ""}</span>` : ""}
      ${coverHTML(p, "cover-tb")}
      <div class="tb-body">
        <p class="tb-level"><b>${manualLevel(p)}</b> ${l ? l.name : ""} · ${tbVolume(p)}</p>
        <h3>${p.name.replace("Pas à Pas French ", "")}</h3>
        <small>${p.contents}</small>
        <p>${p.desc.replace(/ Half price if you already have [^.]*\.$/, "")}</p>
        ${modulesHTML(p).replace(/See all (\d+) modules/, "See the $1 units")}
        <div class="tb-buy">
          <span class="price">${priceTag(p)}</span>
          ${buyable(p) ? `<button class="btn btn-primary mini" data-buy="${p.id}">${p.books ? "Buy both textbooks" : "Buy the textbook"}</button>` : `<span class="tag soon">${waitTag(p)}</span>`}
        </div>
        ${p.owners ? `<p class="tb-half">${halfPriceNote(p)}</p>` : ""}
      </div>
    </article>`;
  }).join("");
  // the launch strip on the home page ends by itself; the Textbooks menu and the note in the level tabs stay
  if (Date.now() >= Date.parse(TB_STRIP_END)) { document.querySelectorAll(".tb-strip").forEach((el) => { el.innerHTML = ""; }); return; }
  document.querySelectorAll(".tb-strip").forEach((el) => {
    el.innerHTML = `<a href="#textbooks" class="tb-strip-in">
      <span class="tb-strip-covers">${books.filter((p) => !p.books && p.cover).slice(0, 3).map((p) => coverHTML(p, "cover-mini")).join("")}</span>
      <span class="tb-strip-text"><span class="tb-new">New</span> <b>Textbooks</b> every level from A0 to C2 also as printable books to work through alone, with audio and an explained answer key. From ${price(books.filter((p) => !p.books)[0])}.</span>
      <span class="tb-strip-go">See the textbooks &rarr;</span>
    </a>`;
  });
}

// Levels by group (kind bundle): A, B and C, each a few levels in one order. The saving comes
// from the levels it includes, never typed by hand.
const bundles = () => PRODUCTS.filter((p) => p.kind === "bundle");
const bundleOf = (code) => bundles().find((b) => b.includes.some((id) => id.slice(0, 2).toUpperCase() === code));
function bundleSaving(b) {
  const levels = b.includes.map(byId);
  if (!levels.every(Boolean)) return null;
  return { usd: levels.reduce((s, p) => s + p.usd, 0) - b.usd, xaf: levels.reduce((s, p) => s + p.xaf, 0) - b.xaf };
}
function renderGroups() {
  const box = $("#groupBand");
  if (!box) return;
  const list = bundles();
  if (!list.length) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="groups-head"><p class="eyebrow">Save by level group</p><h2>Take a whole group of levels</h2>
      <p>Each group is several levels in one order: every module, recording, progress test and answer key, to keep. Cheaper than level by level.</p></div>
    <div class="groups-list">${list.map((b) => {
      const s = bundleSaving(b);
      return `<article class="group-card" style="--h:${b.hue}">
        <div class="group-top"><span class="group-letter">${b.group}</span><span class="group-levels">${b.includes.map((id) => `<b>${id.slice(0, 2).toUpperCase()}</b>`).join("")}</span></div>
        <h3>${b.name.replace(/^Pas à Pas French [ABC] — /, "")}</h3>
        <p class="group-contents">${b.contents}</p>
        <p class="group-desc">${b.desc}</p>
        <div class="group-buy"><span class="price">${priceTag(b)}</span>${s && s.usd > 0 ? `<span class="group-save">save ${amount(s.usd, s.xaf)}</span>` : ""}</div>
        ${!buyable(b) ? `<span class="tag soon">${waitTag(b)}</span>` : `<button class="btn btn-primary" data-buy="${b.id}">Buy group ${b.group}</button>`}
      </article>`;
    }).join("")}</div>`;
}

// ====== Doors on the home page: one card per section of the site, for visitors who miss the menu ======
const DOOR_ICONS = {
  courses: '<path d="M12 3 2 8l10 5 10-5-10-5Zm-7.5 8.3L2 12.5l10 5 10-5-2.5-1.2L12 15l-7.5-3.7Zm0 4.5L2 17l10 5 10-5-2.5-1.2L12 19.5l-7.5-3.7Z"/>',
  textbooks: '<path d="M6 2h11a2 2 0 0 1 2 2v14H7a1 1 0 0 0 0 2h12v2H7a3 3 0 0 1-3-3V4a2 2 0 0 1 2-2Zm2 4v2h8V6H8Zm0 4v2h6v-2H8Z"/>',
  exams: '<path d="M9 2h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V3a1 1 0 0 1 1-1Zm1 2v2h4V4h-4Zm5.3 6.3-4.3 4.3-2.3-2.3-1.4 1.4 3.7 3.7 5.7-5.7-1.4-1.4Z"/>',
  books: '<path d="M2 4h6a4 4 0 0 1 4 3 4 4 0 0 1 4-3h6v15h-6a3 3 0 0 0-3 2h-2a3 3 0 0 0-3-2H2V4Zm2 2v11h4a5 5 0 0 1 3 1V8a2 2 0 0 0-2-2H4Zm16 0h-5a2 2 0 0 0-2 2v10a5 5 0 0 1 3-1h4V6Z"/>',
  speaking: '<path d="M12 2a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4Zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h3v2H8v-2h3v-3.1A7 7 0 0 1 5 11Z"/>',
  live: '<path d="M4 5h11a2 2 0 0 1 2 2v2.5l5-3v11l-5-3V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/>',
  test: '<path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/>',
  teacher: '<path d="M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 12c5 0 9 2.5 9 6v2H3v-2c0-3.5 4-6 9-6Z"/>',
};
// from: the products whose lowest price the door shows; href or attr: where it leads
const DOORS = FR ? [
  { main: true, k: "exams", hue: 168, href: "#exams", t: "Examens", d: "DELF, DALF, TCF et TEF : des sujets d'entraînement au format officiel actuel, chronométrés comme le jour J.", free: "Une épreuve gratuite", from: (p) => p.kind === "exam" },
  { k: "books", hue: 32, href: "livres/index.html", t: "Livres", d: "Des histoires entièrement en français, de A0 à B2. La première histoire de chaque livre est offerte.", free: "Histoire 1 offerte", from: (p) => p.kind === "book" && p.lang === "fr" },
  { main: true, k: "live", hue: 38, href: "#live", t: "Cours en direct", d: "En tête-à-tête avec Olivier, en vidéo : préparer l'oral et l'écrit, ou progresser à votre rythme.", from: (p) => p.kind === "live" },
  { main: true, k: "speaking", hue: 350, href: "prendre-la-parole/", t: "Prendre la parole", d: "Leçons, discours modèles et outils gratuits, puis des guides et une formation complète pour parler en public.", free: "Leçons gratuites", from: (p) => p.kind === "guide" || p.kind === "review" },
  { k: "test", hue: 228, attr: "data-test", t: "Test de niveau", d: "Grammaire, puis écoute et lecture jusqu'au C2 : votre niveau en quelques minutes, sans compte.", free: "Gratuit" },
  { k: "teacher", hue: 272, href: "#author", t: "Votre professeur", d: "Qui est Olivier, depuis quand il enseigne et comment il prépare ses élèves aux examens." },
] : [
  { main: true, k: "courses", hue: 210, href: "#levels", t: "Self-Study Courses", d: "From your first word to C2: step-by-step modules, grammar in plain English and audio in every module.", free: "Module 1 free", from: (p) => p.kind === "part" },
  { k: "textbooks", hue: 248, href: "#textbooks", t: "Textbooks", d: "Every course from A0 to C2 as a printable book: PDF + MP3, with an answer key that explains every answer.", from: (p) => p.kind === "manual" },
  { main: true, k: "exams", hue: 168, href: "#exams", t: "Exams", d: "DELF, DALF, TCF and TEF practice tests in the current official format, timed like the real exam.", free: "Free listening paper", from: (p) => p.kind === "exam" },
  { k: "books", hue: 32, href: "books/index.html", t: "Storybooks", d: "Stories to read in French, from A0 to B2. The first story of every book is free.", free: "Story 1 free", from: (p) => p.kind === "book" && p.lang !== "fr" },
  { k: "speaking", hue: 350, href: "public-speaking/", t: "Public speaking", d: "Guides and a complete course to speak in French at work, in your studies and at life's big moments.", from: (p) => p.kind === "guide" || p.kind === "review" },
  { main: true, k: "live", hue: 38, href: "#live", t: "Live lessons", d: "One-to-one with Olivier, on video: for an exam, an interview, or steady progress at your pace.", from: (p) => p.kind === "live" },
];
function renderDoors() {
  const box = $("#doors");
  if (!box) return;
  box.innerHTML = `<div class="block-head"><div><p class="eyebrow">${t("Everything on Pas à Pas", "Tout Pas à Pas")}</p>
      <h2 class="section-title">${t("Where would you like to start?", "Par où voulez-vous commencer ?")}</h2>
      <p class="sub">${t("Three ways to learn French, and more to go further. Each card opens its section of the site.", "Trois grandes portes, et de quoi aller plus loin. Chaque carte ouvre sa rubrique du site.")}</p></div></div>
    <div class="doors">${DOORS.filter((d) => d.main).map(door).join("")}</div>
    <p class="doors-more-head">${t("Also on Pas à Pas", "Aussi sur Pas à Pas")}</p>
    <div class="doors doors-more">${DOORS.filter((d) => !d.main).map(door).join("")}</div>`;
  function door(d) {
      const list = d.from ? PRODUCTS.filter((p) => d.from(p) && p.usd > 0) : [];
      const low = list.length ? list.reduce((a, b) => (b.usd < a.usd ? b : a)) : null;
      const go = d.attr ? `button type="button" ${d.attr}` : `a href="${d.href}"`;
      return `<${go} class="door${d.main ? "" : " door-mini"}" style="--h:${d.hue}">
        <span class="door-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${DOOR_ICONS[d.k]}</svg></span>
        ${d.free ? `<span class="door-free">${d.free}</span>` : ""}
        <b class="door-title">${d.t}</b>
        <span class="door-text">${d.d}</span>
        <span class="door-foot">${low ? `<span>${t("From", "À partir de")} <strong>${price(low)}</strong></span>` : "<span></span>"}<span class="door-go">${t("Open", "Ouvrir")} &rarr;</span></span>
      </${d.attr ? "button" : "a"}>`;
  }
}

function renderMethod() {
  renderGroups();
  if (!$("#methodBand")) return;
  const m = byId("complete-method");
  const s = methodSaving();
  $("#methodBand").innerHTML = `${coverHTML(m, "cover-method")}<div>
      <p class="eyebrow">Best value · A0 to B1 · files to keep</p>
      <h2>The Foundations Method</h2>
      <p>${m.desc}</p>
      <p class="method-meta">${m.contents} · <span>${amount(s.usd, s.xaf)} less than buying the four levels separately</span></p>
    </div>
    <div class="method-buy">
      <span class="price">${priceTag(m)}</span>
      ${!buyable(m) ? `<span class="tag soon">${SOON.has(m.id) ? "Coming soon" : "In preparation: on sale once every level is illustrated"}</span>` : `<button class="btn btn-light" data-buy="${m.id}">${isPre(m) ? "Pre-order the Foundations Method" : "Buy the Foundations Method"}</button>`}
      <span class="pre-note light">Finished B1? Carry on with <button class="link-btn" data-level="B2" data-scroll="levels">B2</button>, <button class="link-btn" data-level="C1" data-scroll="levels">C1</button> and <button class="link-btn" data-level="C2" data-scroll="levels">C2</button>, sold level by level.</span>
      ${isPre(m) ? `<span class="pre-note light">${readyParts(m).map((x) => shortName(x)).join(", ")} can already be bought level by level. This pre-order sends the whole method as soon as the last level is illustrated, and you can cancel for a full refund until then.</span>` : ""}
    </div>`;
  renderMethodOnline();
}

// The Complete Method Online: A0 to C2, read online for life. Its saving is counted only when
// every level it holds is in the catalogue.
function renderMethodOnline() {
  const o = byId("complete-online"), box = $("#methodOnline");
  if (!box || !o) return;
  const levels = o.includes.map(byId);
  const s = levels.every(Boolean) ? { usd: levels.reduce((a, p) => a + p.usd, 0) - o.usd, xaf: levels.reduce((a, p) => a + p.xaf, 0) - o.xaf } : null;
  box.innerHTML = `${coverHTML(o, "cover-method")}<div>
      <p class="eyebrow">Introduction to Advanced · lifetime access</p>
      <h2>The Complete Method Online</h2>
      <p>${o.desc}</p>
      <p class="method-meta">${o.contents}${s && s.usd > 0 ? ` · <span>${amount(s.usd, s.xaf)} less than buying the seven levels separately</span>` : ""}</p>
    </div>
    <div class="method-buy">
      <span class="price">${priceTag(o)}</span>
      ${!buyable(o) ? `<span class="tag soon">${waitTag(o)}</span>` : `<button class="btn btn-light" data-buy="${o.id}">Buy the Complete Method Online</button>`}
      <span class="pre-note light">Online only, never expires. Prefer files to keep and print? Choose a level, or the Foundations Method above.</span>
    </div>`;
}

// Categories, not brands: what each kind of tool usually offers.
function renderCompare() {
  if (!$("#compareTable")) return;
  const rows = [
    ["How you pay", `One payment, from ${price(byId("a0-complete"))}, and the files are yours to keep`, "Monthly or yearly subscription", "Pay by the hour, every lesson"],
    ["Grammar explained in English", "Yes, in every module", "Short tips, mostly practice", "Depends on the tutor"],
    ["Step-by-step course with progress tests", "104 modules, 13 progress tests, Introduction to Advanced 2", "Yes, in the app", "Depends on the tutor"],
    ["Works offline", "PDFs and MP3s on any device", "Partly, in the app", "No"],
    ["Answer keys to keep", "For every exercise", "Instant grading, nothing to keep", "Depends on the tutor"],
    ["Talk with a teacher", `Optional live lessons, from ${price(byId("live-30"))}`, "Rarely", "Yes"],
    ["Exam practice tests", "DELF A1 to B2, DALF C1 and C2, all five TCF versions and three TEF, timed like the real exam", "Rarely", "Depends on the tutor"],
    ["Try before you buy", "All of Module 1, free", "Free version or trial, then a subscription", "Sometimes a trial lesson"],
    ["Pay the way you're used to", "Card worldwide, plus local payment methods where you live", "Card or app store", "Varies"],
  ];
  $("#compareTable").innerHTML = `<table class="compare">
    <thead><tr><th scope="col"><span class="sr-only">Feature</span></th><th scope="col" class="us">Pas à Pas FRENCH</th><th scope="col">Language apps</th><th scope="col">Hourly tutors</th></tr></thead>
    <tbody>${rows.map(([k, a, b, c]) => `<tr><th scope="row">${k}</th><td class="us">${a}</td><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody>
  </table>`;
}

function examFormat(f) {
  const formats = FR && typeof EXAM_FORMATS_FR !== "undefined" ? EXAM_FORMATS_FR : typeof EXAM_FORMATS !== "undefined" ? EXAM_FORMATS : null;
  if (!formats || !f) return null;
  const x = (formats[f[0]] || {})[f[1]];
  return x || null;
}

function formatHTML(x) {
  if (!x) return "";
  return `<details class="exam-format"><summary>${t("Test format", "Format de l'examen")}</summary>
    <table>${x.papers.map((p) => `<tr><th>${p.name}<span>${p.time}${p.marks ? ` · /${p.marks}` : ""}${p.prep ? `<br>${t("preparation time", "préparation")}: ${p.prep}` : ""}</span></th><td>${p.detail}</td></tr>`).join("")}</table>
    <p>${x.written ? t(`Written sections: ${x.written} in one sitting. `, `Épreuves collectives : ${x.written} d'affilée. `) : ""}${x.pass}.</p>
    ${x.nclc ? `<p class="nclc-target"><strong>${x.nclc.target}</strong></p>
    <div class="nclc-wrap"><table class="nclc"><tr><th>NCLC</th>${x.nclc.rows.map((r) => `<th>${r.name}</th>`).join("")}</tr>
    ${x.nclc.levels.map((l, i) => `<tr${l === "7" ? ' class="t7"' : ""}><th>${l}</th>${x.nclc.rows.map((r) => `<td>${r.scores[i]}</td>`).join("")}</tr>`).slice().reverse().join("")}</table></div>
    <p>${x.nclc.note} ${t("Source:", "Source :")} ${x.nclc.source}.</p>` : ""}</details>`;
}

function renderExams() {
  $("#examSoon").innerHTML = EXAM_PACKS.map((p) => `<div class="pay-card exam-card" data-group="${p.level === "TCF" ? "tcf" : p.level === "TEF" ? "tef" : "delf"}">
    ${coverHTML(p, "cover-exam")}
    <span class="tag${isPre(p) ? " pre" : buyable(p) ? "" : " soon"}">${isPre(p) ? t("Pre-order", "Précommande") : buyable(p) ? p.level : waitTag(p)}</span>
    <h3>${p.exam}</h3>
    ${(examFormat(p.format) || {}).official ? `<p class="exam-official" lang="fr">${examFormat(p.format).official}</p>` : ""}
    <p class="exam-levels">${L(p, "contents")}</p>
    <p class="exam-packs">${p.packs ? t(`<b>${p.packs} packs available</b> (${6 * p.packs} complete tests), all different: each purchase sends your next one.`, `<b>${p.packs} packs disponibles</b> (${6 * p.packs} sujets complets), tous différents : chaque achat vous envoie le suivant.`) : t("At least 5 packs, all different: each purchase sends your next one.", "Au moins 5 packs, tous différents : chaque achat vous envoie le suivant.")}</p>
    ${formatHTML(examFormat(p.format))}
    <div class="exam-try"><button type="button" class="btn btn-rouge mini" data-essai="${p.id}" data-essai-nom="${p.exam}">${t("Try the listening paper free", "Essai gratuit : compréhension orale")}</button><a class="exam-more" href="${t("exams/", "examens/")}${p.id}.html">${t("Full format and details →", "Format complet et détails →")}</a></div>
    <div class="exam-buy"><span class="price">${priceTag(p)}<small class="per-test">${t("6 complete tests · ", "6 sujets complets · ")}${amount(Math.round(p.usd / 6 * 100) / 100, Math.round(p.xaf / 6 / 25) * 25)} ${t("per test", "le sujet")}</small></span>${buyable(p) ? `<button class="btn btn-primary mini" data-buy="${p.id}">${buyLabel(p)}</button>` : `<span class="exam-wait">${t("Not on sale yet", "Pas encore en vente")}</span>`}</div>
    ${isPre(p) ? `<p class="pre-note">${t("Emailed as soon as they're written. Cancel anytime for a full refund.", "Envoyés dès qu'ils sont rédigés. Annulable à tout moment, remboursement intégral.")}</p>` : ""}
  </div>`).join("") + EXAMS_SOON.map((e) => `<div class="pay-card exam-card" data-group="delf">
    <span class="tag soon">${t("Coming soon", "Bientôt")}</span>
    <h3>${e.name}</h3>
    <p class="exam-levels">${L(e, "levels")}</p>
    <p>${L(e, "note")}</p>
    ${formatHTML(examFormat(e.format))}
  </div>`).join("");
}

// « Prendre la parole » (guides, formation, correction de discours ; atelier : pages_parole_vente.py) : the cards of
// the home section #paroleGrid, both sites, from js/products.js (kind guide and review).
function renderParole() {
  const g = $("#paroleGrid");
  if (!g) return;
  g.innerHTML = PRODUCTS.filter((p) => p.kind === "guide" || p.kind === "review").map((p) => `<div class="pay-card parole-card${p.id === "parole-formation" ? " best" : ""}">
    ${p.id === "parole-formation" ? `<span class="tag best">${t("The most complete", "La plus complète")}</span>` : ""}
    <h3>${esc(L(p, "name"))}</h3>
    <p class="exam-levels">${esc(L(p, "contents"))}</p>
    <div class="exam-buy"><span class="price">${priceTag(p)}</span>${buyable(p) ? `<button class="btn btn-primary mini" data-buy="${p.id}">${buyLabel(p)}</button>` : `<span class="exam-wait">${waitTag(p)}</span>`}</div>
  </div>`).join("");
}

// A few exams on the home page (fr site), with their price and the free listening paper (ids in data-ids).
function renderHomeExams() {
  const g = $("#homeExams");
  if (!g) return;
  g.innerHTML = g.dataset.ids.split(",").map(byId).filter(Boolean).map((p) => `<div class="pay-card exam-card home-exam">
    <span class="tag">${p.level}</span>
    <h3><a href="${t("exams/", "examens/")}${p.id}.html">${p.exam}</a></h3>
    <p class="exam-levels">${L(p, "contents")}</p>
    ${p.packs ? `<p class="exam-packs">${t(`<b>${p.packs} packs available</b>`, `<b>${p.packs} packs disponibles</b>`)}</p>` : ""}
    <button type="button" class="exam-free" data-essai="${p.id}" data-essai-nom="${p.exam}">${t("▶ Try the listening paper free", "▶ Essayer la compréhension orale gratuitement")}</button>
    <div class="exam-buy"><span class="price">${priceTag(p)}</span>${buyable(p) ? `<button class="btn btn-rouge mini" data-buy="${p.id}">${buyLabel(p)}</button>` : `<span class="exam-wait">${waitTag(p)}</span>`}</div>
  </div>`).join("");
}

// Reassurance under the offers of the home pages (Olivier, 26/12/2026: trust next to the buy buttons);
// the same facts as the product pages and the footer, nothing new.
function renderReassure() {
  const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const html = `<ul class="reassure">
    <li>${ico("M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z")}${t("Secure payment: card, Apple Pay, Google Pay, MoMo, Orange Money", "Paiement sécurisé : carte, Apple Pay, Google Pay, MoMo, Orange Money")}</li>
    <li>${ico("M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z")}${t("Sent by email right away", "Envoyé par e-mail aussitôt")}</li>
    <li>${ico("M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z")}${t("A real teacher behind every page", "Un vrai professeur derrière chaque page")}</li>
  </ul>`;
  ["#homeExams", "#paroleGrid", "#examSoon", "#liveGrid"].forEach((sel) => {
    const g = $(sel);
    if (!g || (g.nextElementSibling && g.nextElementSibling.classList.contains("reassure"))) return;
    g.insertAdjacentHTML("afterend", html);
  });
}

function renderLive() {
  const one = byId("live-60");
  // the whole card opens the booking, with this formula already chosen
  $("#liveGrid").innerHTML = LIVE.filter((p) => !p.plan).map((p) => `<div class="pay-card live-card" data-book="${p.id}" role="button" tabindex="0" aria-label="${t("Book", "Réserver")} : ${esc(L(p, "name"))}">
    <h3>${L(p, "name")}</h3>
    <p>${L(p, "desc")}</p>
    <div class="live-buy"><span class="price">${priceTag(p)}</span><button class="btn btn-primary mini" data-book="${p.id}">${t("Book", "Réserver")}</button></div>
  </div>`).join("");
  const plans = LIVE.filter((p) => p.plan), box = $("#livePlans");
  if (!box || !plans.length) return;
  box.innerHTML = `<div class="plans-head"><p class="eyebrow">${t("Plans", "Formules")}</p><h3>${t("Learn every week and pay less per lesson", "Un cours chaque semaine, moins cher à l'unité")}</h3>
    <p>${t("Book your lessons yourself, whenever it suits you over each 2-month period. Your plan renews only with your approval, and you can stop it at any time.",
      "Vous réservez vous-même vos cours, quand cela vous arrange, sur chaque période de 2 mois. La formule ne se renouvelle qu'avec votre accord, et vous l'arrêtez quand vous voulez.")}</p></div>
    <div class="plans">${plans.map((p) => { const save = Math.round(100 * (1 - p.usd / p.lessons / one.usd));
      return `<div class="pay-card plan-card${p.best ? " best" : ""}">${p.best ? `<span class="tag best">${t("Most popular", "La plus choisie")}</span>` : ""}
      <h4>${L(p, "name").split(" · ")[0]}</h4><p class="plan-n">${t(`<b>${p.lessons} lessons</b> of 60 minutes every 2 months`, `<b>${p.lessons} cours</b> de 60 minutes tous les 2 mois`)} · ${L(p, "contents").toLowerCase()}</p>
      <p class="plan-price"><span class="price">${priceTag(p)}</span> <small>${t("every 2 months", "tous les 2 mois")}</small></p>
      <p class="plan-per">${amount(p.usd / p.lessons, p.xaf / p.lessons)} ${t("per lesson", "le cours")} · <span class="ok">${t(`save ${save}%`, `${save} % d'économie`)}</span></p>
      <p>${L(p, "desc")}</p>
      <button class="btn ${p.best ? "btn-primary" : "btn-ghost"} mini" data-book="${p.id}">${t("Choose this plan", "Choisir cette formule")}</button></div>`; }).join("")}</div>
    <p class="note">${t("Unused lessons don't carry over to the next 2-month period, so book them as you go. You can stop the renewal at any time in one click from “My Journey”.",
      "Les cours non réservés ne sont pas reportés sur la période suivante : réservez-les au fil de l'eau. Vous pouvez arrêter le renouvellement à tout moment, en un clic, depuis « Mon parcours ».")}</p>`;
}

// Amounts written in the page text follow the chosen currency too, computed from the catalogue.
function renderSavings() {
  document.querySelectorAll("[data-saving]").forEach((el) => {
    const s = el.dataset.saving === "method" ? methodSaving() : levelSaving("A1");
    if (s) el.textContent = amount(s.usd, s.xaf);
  });
}
function renderPrices() { renderDoors(); renderLevelPanel(); renderTextbooks(); renderMethod(); renderCompare(); renderExams(); renderHomeExams(); renderLive(); renderParole(); renderReassure(); renderSavings(); renderPayCurrency(); }

// ====== Dialogs ======
const modal = $("#modal");
function openModal(html) {
  $("#modalBody").innerHTML = `<button class="icon-btn modal-close" data-modal-close aria-label="${t("Close", "Fermer")}">✕</button>${html}`;
  if (!modal.open) modal.showModal();
}

const whatsappLink = (text) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(text)}`;

function contactHTML() {
  const bits = [];
  if (SHOP.email) bits.push(t(`by email at <a href="mailto:${SHOP.email}">${SHOP.email}</a>`, `par e-mail à <a href="mailto:${SHOP.email}">${SHOP.email}</a>`));
  if (SHOP.whatsapp) bits.push(t(`on WhatsApp at`, `sur WhatsApp au`) + ` <a href="https://wa.me/${SHOP.whatsapp}" target="_blank" rel="noopener">+${SHOP.whatsapp}</a>`);
  return bits.length ? t(`Until online payment opens, you can order ${bits.join(" or ")}.`, `En attendant le paiement en ligne, vous pouvez commander ${bits.join(" ou ")}.`) : "";
}

// Cameroon: MTN MoMo, Orange Money and card. Elsewhere: card.
const methodsFor = (country) => Object.entries(PAY_METHODS).filter(([, m]) => !m.countries || m.countries.includes(country));

let checkoutDraft = null;   // a live lesson being booked, set by live.js

// Exam packs: several at once (Olivier, 23/11/2026). Each purchase sends the buyer's next packs; the
// server refuses more than the packs they don't have yet, and charges the number chosen × the price.
function qtyMax(p) { return p.kind === "exam" && !isPre(p) && p.packs > 1 ? p.packs : 1; }
function qtyOf() { const q = parseInt(($("#coQty") || {}).value, 10); return q > 0 ? q : 1; }
function withQty(p, q) { return q > 1 ? { ...p, usd: p.usd * q, xaf: p.xaf * q, ...(p.promo ? { was_usd: p.was_usd * q, was_xaf: p.was_xaf * q } : {}) } : p; }

let buyFrom = "";       // where the Buy click came from: a page of the site, or "(test)" for the level test result
function openBuy(id, draft = null) {
  const p = byId(id);
  if (!p || !buyable(p)) return;      // a product that can be neither delivered nor pre-ordered is never sold
  if (!draft) track("achat", p.id, buyFrom);
  buyFrom = "";
  const pre = isPre(p);
  checkoutDraft = draft;
  openModal(`<form class="checkout" id="checkoutForm" data-product="${p.id}" novalidate>
    <p class="eyebrow">${pre ? t("Pre-order · ", "Précommande · ") : ""}${p.level === "A0–B1" ? "Introduction to Intermediate" : p.online ? "Introduction to Advanced · online" : p.kind === "live" ? t("Live", "Cours en direct") : L(p, "level")}${DEMO ? " · demo" : ""}</p>
    <h2>${L(p, "name")}</h2>
    <p>${draft ? `${localDay(draft.start)}, ${localTime(draft.start)} ${t("your time", "à votre heure")} · ${draft.minutes} min${draft.need ? ` · ${draft.need}` : ""}` : L(p, "contents")}</p>
    ${p.kind === "review" && PAY_API ? speechBox() : ""}
    <div class="form-grid">
      ${qtyMax(p) > 1 ? `<label for="coQty">${t("Number of packs (each one: 6 new tests, none of them in another pack)", "Nombre de packs (chacun : 6 nouveaux sujets, absents des autres packs)")}
        <select id="coQty" name="qty">${Array.from({ length: qtyMax(p) }, (_, i) => `<option value="${i + 1}">${i + 1} pack${i ? "s" : ""} · ${price(withQty(p, i + 1))}</option>`).join("")}</select></label>` : ""}
      ${p.kind === "live" ? "" : `<label for="coName">${p.online ? t("Your name (printed on every page of your course)", "Votre nom (imprimé sur chaque page de votre cours)") : t("Your name (printed on your files)", "Votre nom (imprimé sur vos fichiers)")}<input id="coName" name="name" type="text" maxlength="80" autocomplete="name"></label>`}
      <label for="coEmail">${p.kind === "live" ? t("Email (your booking confirmation will be sent here)", "E-mail (la confirmation de réservation y sera envoyée)") : p.online ? t("Email (you sign in to your course with it)", "E-mail (il vous sert à vous connecter à votre cours)") : t("Email (your files will be sent here)", "E-mail (vos fichiers y seront envoyés)")}<input id="coEmail" name="email" type="email" required autocomplete="email" value="${draft ? draft.email : ""}"></label>
      <div id="coResidence"></div>
    </div>
    <p class="eyebrow pm-title">${t("Payment method", "Moyen de paiement")}</p>
    <div class="pay-methods" id="payMethods" role="radiogroup" aria-label="${t("Payment method", "Moyen de paiement")}"></div>
    <div id="payDetails"></div>
    ${p.plan ? `<div id="renewBox"></div>` : ""}
    <div class="totals" id="coTotals"></div>
    ${p.owners && halfOf(p) ? `<p class="note">${t(`Already have the Self-Study Course of this book? You pay half (${amount(halfOf(p).usd, halfOf(p).xaf)}): use the email address of your course order, and the payment page will show your price.`, `Vous avez déjà le cours en autonomie de ce livre ? Vous payez moitié prix (${amount(halfOf(p).usd, halfOf(p).xaf)}) : donnez l'adresse e-mail de votre commande du cours, la page de paiement affichera votre prix.`)}</p>` : ""}
    <label class="check"><input type="checkbox" name="terms" id="coTerms"> ${FR ? (p.kind === "live"
      ? (p.plan ? `J'accepte les <a href="${POLICIES}#terms" target="_blank">conditions de vente</a> et les <a href="${POLICIES}#live" target="_blank">règles des cours en direct</a>. Je comprends que ma formule dure 2 mois, que les cours non réservés ne sont pas reportés, et qu'elle se renouvelle selon le mode choisi ci-dessus, que je peux changer ou arrêter à tout moment dans « Mon parcours ».`
        : `J'accepte les <a href="${POLICIES}#terms" target="_blank">conditions de vente</a> et les <a href="${POLICIES}#live" target="_blank">règles des cours en direct</a> (report gratuit jusqu'à 24 heures avant le cours).`)
      : pre ? `J'accepte les <a href="${POLICIES}#terms" target="_blank">conditions de vente</a> et la <a href="${POLICIES}#licence" target="_blank">licence</a>. Je comprends qu'il s'agit d'une précommande : les fichiers seront envoyés dès qu'ils seront prêts, et je peux annuler jusque-là pour un remboursement intégral.`
      : `J'accepte les <a href="${POLICIES}#terms" target="_blank">conditions de vente</a> et la <a href="${POLICIES}#licence" target="_blank">licence</a>. Je veux ${p.online ? "accéder au cours" : "recevoir les fichiers"} immédiatement et je comprends que je renonce ainsi à mon droit de rétractation.`)
      : p.kind === "live"
      ? (p.plan ? `I accept the <a href="policies.html#terms" target="_blank">terms of sale</a> and the <a href="policies.html#live" target="_blank">live lesson rules</a>. I understand that my plan lasts 2 months, that unused lessons don't carry over, and that it renews in the way I chose above, which I can change or stop at any time in “My Journey”.`
        : `I accept the <a href="policies.html#terms" target="_blank">terms of sale</a> and the <a href="policies.html#live" target="_blank">live lesson rules</a> (free rescheduling up to 24 hours before the lesson).`)
      : pre ? `I accept the <a href="policies.html#terms" target="_blank">terms of sale</a> and the <a href="policies.html#licence" target="_blank">license</a>. I understand that this is a pre-order. The files will be sent as soon as they're ready, and I can cancel for a full refund until then.`
      : `I accept the <a href="policies.html#terms" target="_blank">terms of sale</a> and the <a href="policies.html#licence" target="_blank">license</a>. I want ${p.online ? "access to the course" : "the files delivered"} immediately, and I understand that this means I lose my right of withdrawal.`}</label>
    <p class="form-error" id="formError" hidden></p>
    <button class="btn btn-primary btn-block" id="payBtn"></button>
    <p class="note">${FR ? (p.plan ? `Le paiement confirme votre premier cours et ouvre votre formule pour 2 mois. Vous réservez les autres cours vous-même dans « Mon parcours ».` : p.kind === "live" ? "Le paiement confirme votre cours et vous garde l'heure choisie." : pre ? `C'est une précommande. ${PRE_NOTE} Si elle n'est pas livrée sous 90 jours, vous êtes remboursé, sauf si vous choisissez d'attendre.` : "Les fichiers étant livrés immédiatement, la vente est définitive. Si un fichier est défectueux, nous le remplaçons.")
      : p.plan ? `Payment confirms your first lesson and starts your plan for 2 months. You book the other lessons yourself in “My Journey”.` : p.kind === "live" ? "Payment confirms your lesson and holds the time for you." : pre ? `This is a pre-order. ${PRE_NOTE} If it isn't delivered within 90 days, you'll be refunded unless you choose to wait.` : "Because the files are delivered instantly, all sales are final. If a file is faulty, we'll replace it."}</p>
  </form>`);
  renderResidenceCheckout();
  renderPayOptions();
  if ($("#speechBox")) speechInit();
}

// ====== The speech to correct, sent with the order (Olivier, 26/12/2026) ======
// Recorded in the page (sound or video, 5 minutes at most) or chosen on the device, before paying. It waits on the
// server, seen by nobody, and only the payment sends it to Olivier (email and private messages); unpaid, it is
// deleted. Optional: it can also be sent after payment from "My Journey".
const SPEECH_MAX = 60 * 1024 * 1024, SPEECH_SECONDS = 300;
let speech = { blob: null, type: "", rec: null, stream: null, timer: 0, sent: null };
function speechBox() {
  return `<fieldset class="speech-box" id="speechBox">
    <legend>${t("Your speech", "Votre discours")}</legend>
    <p class="note">${t("Record it here or choose a recording, then pay: your speech goes to Olivier only once the payment has gone through. You can also send it later from “My Journey”.",
      "Enregistrez-le ici ou choisissez un enregistrement, puis payez : votre discours ne part chez Olivier qu'une fois le paiement passé. Vous pouvez aussi l'envoyer plus tard depuis « Mon parcours ».")}</p>
    <label for="spSituation">${t("The situation: who will you speak to, on what occasion, for how long?", "La situation : devant qui parlerez-vous, à quelle occasion, combien de temps ?")}<textarea id="spSituation" rows="2" maxlength="1500"></textarea></label>
    <label for="spPriority">${t("What would you like feedback on first? (optional)", "Sur quoi voulez-vous un retour en priorité ? (facultatif)")}<textarea id="spPriority" rows="2" maxlength="600"></textarea></label>
    <label for="spText">${t("The text or notes of your speech", "Le texte ou les notes de votre discours")}<textarea id="spText" rows="5" maxlength="12000"></textarea></label>
    <p class="sp-label">${t("Your recording (5 minutes maximum)", "Votre enregistrement (5 minutes au plus)")}</p>
    <div class="sp-rec">
      <button type="button" class="btn btn-ghost mini" id="spSound">${t("Record sound", "Enregistrer le son")}</button>
      <button type="button" class="btn btn-ghost mini" id="spVideo">${t("Record video", "Enregistrer en vidéo")}</button>
      <button type="button" class="btn btn-primary mini" id="spStop" hidden>${t("Stop", "Arrêter")}</button>
      <span class="sp-clock" id="spClock"></span>
      <label class="btn btn-ghost mini sp-file">${t("Choose a file", "Choisir un fichier")}<input type="file" id="spFile" accept="audio/*,video/*" hidden></label>
    </div>
    <div id="spPreview"></div>
    <p class="note" id="spState"></p>
  </fieldset>`;
}
const spSize = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1)} ${t("MB", "Mo")}` : `${Math.max(1, Math.round(n / 1024))} ${t("KB", "Ko")}`;
function spPreview(blob, video) {
  const el = document.createElement(video ? "video" : "audio");
  el.controls = true; el.src = URL.createObjectURL(blob); if (video) el.playsInline = true;
  $("#spPreview").replaceChildren(el);
}
function spStop() {
  if (speech.rec && speech.rec.state !== "inactive") speech.rec.stop();
  else if (speech.stream) speech.stream.getTracks().forEach((x) => x.stop());
  clearInterval(speech.timer);
}
function spError(msg) { const err = $("#formError"); err.textContent = msg; err.hidden = !msg; }
function spRecord(video) {
  spError("");
  const fail = () => spError(t("The microphone or camera could not be opened. Check your browser's permissions, or choose a file.",
    "Le micro ou la caméra n'a pas pu s'ouvrir. Vérifiez les autorisations de votre navigateur, ou choisissez un fichier."));
  if (!navigator.mediaDevices || !window.MediaRecorder) return fail();
  navigator.mediaDevices.getUserMedia(video ? { audio: true, video: { width: { ideal: 640 }, height: { ideal: 480 } } } : { audio: true }).then((s) => {
    speech.stream = s;
    const mt = [video ? "video/webm;codecs=vp8,opus" : "audio/webm;codecs=opus", video ? "video/webm" : "audio/webm", video ? "video/mp4" : "audio/mp4"]
      .find((c) => MediaRecorder.isTypeSupported(c)) || "";
    const parts = [], rec = new MediaRecorder(s, mt ? { mimeType: mt, audioBitsPerSecond: 64000, videoBitsPerSecond: 500000 } : {});
    speech.rec = rec;
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) parts.push(ev.data); };
    rec.onstop = () => {
      s.getTracks().forEach((x) => x.stop()); speech.stream = null;
      speech.type = (rec.mimeType || mt || (video ? "video/webm" : "audio/webm")).split(";")[0];
      speech.blob = new Blob(parts, { type: speech.type }); speech.sent = null;
      if (!$("#spPreview")) return;
      spPreview(speech.blob, video);
      $("#spState").textContent = t(`Recording ready (${spSize(speech.blob.size)}). Listen to it before paying.`, `Enregistrement prêt (${spSize(speech.blob.size)}). Écoutez-le avant de payer.`);
      $("#spStop").hidden = true; $("#spSound").hidden = $("#spVideo").hidden = false; $("#spClock").textContent = "";
    };
    if (video) { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = s; $("#spPreview").replaceChildren(v); }
    else $("#spPreview").replaceChildren();
    rec.start(1000);
    const t0 = Date.now();
    $("#spStop").hidden = false; $("#spSound").hidden = $("#spVideo").hidden = true; $("#spState").textContent = "";
    speech.timer = setInterval(() => {
      const n = Math.floor((Date.now() - t0) / 1000);
      if ($("#spClock")) $("#spClock").textContent = `● ${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")} / 5:00`;
      if (n >= SPEECH_SECONDS) spStop();
    }, 250);
  }).catch(fail);
}
function speechInit() {
  spStop();
  speech = { blob: null, type: "", rec: null, stream: null, timer: 0, sent: null };
  $("#spSound").onclick = () => spRecord(false);
  $("#spVideo").onclick = () => spRecord(true);
  $("#spStop").onclick = spStop;
  const EXT = { "3gp": "video/3gpp", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", webm: "video/webm", mp4: "video/mp4", mov: "video/quicktime" };
  $("#spFile").onchange = function () {
    spError("");
    const f = this.files[0];
    if (!f) return;
    let ty = f.type || EXT[(f.name.split(".").pop() || "").toLowerCase()] || "";
    if (ty === "audio/x-m4a") ty = "audio/mp4";
    if (!/^(audio|video)\//.test(ty)) return spError(t("Please choose a sound or video file.", "Choisissez un fichier son ou vidéo."));
    if (f.size > SPEECH_MAX) return spError(t("This file is too large (60 MB maximum). Record in the page instead: it makes lighter files.", "Ce fichier est trop lourd (60 Mo au plus). Enregistrez plutôt dans la page : les fichiers sont plus légers."));
    speech.blob = f; speech.type = ty; speech.sent = null;
    spPreview(f, ty.startsWith("video/"));
    $("#spState").textContent = `${f.name} (${spSize(f.size)})`;
  };
}
modal.addEventListener("close", spStop);
// Nothing filled in: no speech (it will be sent from "My Journey"). Something filled in: all of it is needed.
function speechCheck() {
  if (!$("#speechBox")) return "";
  const any = speech.blob || $("#spSituation").value.trim() || $("#spText").value.trim() || $("#spPriority").value.trim();
  if (!any) return "";
  if (speech.rec && speech.rec.state === "recording") return t("Stop the recording before paying.", "Arrêtez l'enregistrement avant de payer.");
  if (!$("#spSituation").value.trim() || !$("#spText").value.trim() || !speech.blob)
    return t("To send your speech now, add the situation, the text or notes, and a recording. Or leave these fields empty and send it later from “My Journey”.",
      "Pour envoyer votre discours maintenant, ajoutez la situation, le texte ou les notes, et un enregistrement. Ou laissez ces champs vides et envoyez-le plus tard depuis « Mon parcours ».");
  return "";
}
// Before the payment page: the form, then the recording, with the progress on the button. Sent once per recording.
async function speechUpload(email) {
  if (!$("#speechBox") || !speech.blob) return null;
  const key = `${email}|${$("#spSituation").value}|${$("#spPriority").value}|${$("#spText").value}`;
  if (speech.sent && speech.sent.key === key) return speech.sent.ref;
  const btn = $("#payBtn");
  const r = await fetch(`${PAY_API}/speech/draft`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, situation: $("#spSituation").value, priorite: $("#spPriority").value, texte: $("#spText").value, lang: LANG }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "");
  await new Promise((ok, ko) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${PAY_API}/speech/draft/${d.id}/file?k=${encodeURIComponent(d.key)}`);
    x.setRequestHeader("Content-Type", speech.type);
    x.upload.onprogress = (ev) => { if (ev.lengthComputable) btn.textContent = t(`Sending your speech… ${Math.round(ev.loaded * 100 / ev.total)}%`, `Envoi de votre discours… ${Math.round(ev.loaded * 100 / ev.total)} %`); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} if (x.status === 200 && j.ok) ok(); else ko(new Error(j.error || "")); };
    x.onerror = () => ko(new Error(""));
    x.send(speech.blob);
  });
  speech.sent = { key, ref: { id: d.id, key: d.key } };
  return speech.sent.ref;
}

function renderPayOptions() {
  const country = $("#coCountry").value;
  $("#payMethods").innerHTML = methodsFor(country).map(([k, m], i) => `<label class="pm pm-${k}"><input type="radio" name="pay" value="${k}" ${i === 0 ? "checked" : ""}> ${m.label}</label>`).join("");
  renderPayDetails();
}

function renderPayDetails() {
  const p = withQty(byId($("#checkoutForm").dataset.product), qtyOf());
  const country = $("#coCountry").value;
  const m = PAY_METHODS[document.querySelector('input[name="pay"]:checked').value];
  $("#payDetails").innerHTML = m.phone ? `<label for="coMomo">${t(`${m.label} phone number`, `Numéro ${m.label}`)}
      <input id="coMomo" name="momo" type="tel" required inputmode="tel" placeholder="6XX XX XX XX" autocomplete="tel"></label>` : "";
  // Card by Whop: the exact USD price, sold by Nuvalex LLC. Otherwise (mobile money,
  // or card by Notch Pay): FCFA. The visitor's currency is shown as an indication.
  const usd = !m.phone && cardUSD();
  const charged = usd ? fmtUSD(p.usd) : fmtXAF(p.xaf);
  const shown = usd ? amount(p.usd, p.xaf) : price(p);
  const preByCard = usd && isPre(p);
  $("#coTotals").innerHTML = `<div class="grand"><span>${t("Total (taxes included)", "Total (taxes comprises)")}</span><span>${charged}</span></div>
    ${p.promo && window.PAP_PROMO ? `<div class="note promo-note"><span>${t("Sale price", "Prix promotionnel")} <span class="promo-pct">−${p.promo.pct}%</span> · ${t("instead of", "au lieu de")} <s class="promo-was">${usd ? fmtUSD(p.was_usd) : fmtXAF(p.was_xaf)}</s></span><span>${window.PAP_PROMO.countdown(p.promo.end)}</span></div>` : ""}
    ${shown !== charged && !(usd && state.currency === "USD") ? `<div class="note"><span>${t("About", "Environ")} ${CURRENCIES[state.currency].label}</span><span>${shown.replace(/^≈ /, "≈ ")}</span></div>` : ""}
    ${m.phone ? "" : usd ? `<div class="note"><span>${t("Sold by Nuvalex LLC (Pas à Pas FRENCH) · payment processed by Whop, in US dollars.", "Vendu par Nuvalex LLC (Pas à Pas FRENCH) · paiement traité par Whop, en dollars US.")}</span><span></span></div>`
      : `<div class="note"><span>${t("Your bank converts FCFA into your currency.", "Votre banque convertit les FCFA dans votre devise.")}</span><span></span></div>`}
    ${preByCard ? `<div class="note"><span>${t("Pre-orders can't be paid by card yet.", "Les précommandes ne se paient pas encore par carte.")}</span><span></span></div>` : ""}`;
  $("#payBtn").textContent = m.phone ? t(`Pay with ${m.label}`, `Payer par ${m.label}`) : t(`Pay ${charged}`, `Payer ${charged}`);
  $("#payBtn").disabled = preByCard;
  renderRenew(p, m);
}

// A plan: how it renews, chosen before paying. Automatic: on the renewal date the server sends a
// payment request to the phone, approved with the PIN (nothing is taken without it). By link: an
// email 7 days before. Card: by link only (no automatic charge without the phone prompt).
let renewChoice = "auto";
function renderRenew(p, m) {
  const box = $("#renewBox");
  if (!box) return;
  const auto = !!m.phone, v = auto ? renewChoice : "lien";
  box.innerHTML = `<p class="eyebrow pm-title">${t("Renewal every 2 months", "Renouvellement tous les 2 mois")}</p>
    <div class="pay-methods renew-choice" role="radiogroup" aria-label="${t("Renewal", "Renouvellement")}">
      <label class="pm${auto ? "" : " off"}"><input type="radio" name="renew" value="auto" ${v === "auto" ? "checked" : ""} ${auto ? "" : "disabled"}>
        <span class="pm-t">${t("Automatic", "Automatique")}<small>${auto
          ? t(`On the renewal date, a payment request for ${price(p)} arrives on your ${m.label} phone: just approve it with your PIN. Nothing is taken without your approval.`,
              `Le jour de l'échéance, une demande de paiement de ${price(p)} arrive sur votre téléphone ${m.label} : validez-la avec votre code. Rien n'est débité sans votre accord.`)
          : t("Available with MTN MoMo and Orange Money.", "Disponible avec MTN MoMo et Orange Money.")}</small></span></label>
      <label class="pm"><input type="radio" name="renew" value="lien" ${v === "lien" ? "checked" : ""}>
        <span class="pm-t">${t("By link", "Par lien")}<small>${t("7 days before the end, we email you a link: you pay if you want to continue, otherwise the plan simply stops.",
          "7 jours avant la fin, vous recevez un lien par e-mail : vous payez si vous voulez continuer, sinon la formule s'arrête simplement.")}</small></span></label>
    </div>
    <p class="note">${t("You can switch between the two, or stop the renewal, at any time in “My Journey” → Settings.", "Vous pouvez passer de l'un à l'autre, ou arrêter le renouvellement, à tout moment dans « Mon parcours » → Paramètres.")}</p>`;
}

function submitCheckout(form) {
  const q = qtyOf(), p = withQty(byId(form.dataset.product), q);
  const data = new FormData(form);
  const m = PAY_METHODS[data.get("pay")];
  const err = $("#formError");
  let msg = "";
  if (!form.coEmail.value || !form.coEmail.checkValidity()) msg = t("Please enter a valid email address so we can send you your order.", "Entrez une adresse e-mail valide pour recevoir votre commande.");
  else if (!form.coTerms.checked) msg = t("Please accept the terms of sale to continue.", "Acceptez les conditions de vente pour continuer.");
  else if (speechCheck()) msg = speechCheck();
  else if (m.phone && !CM_MOBILE.test(String(data.get("momo")).replace(/[\s.-]/g, ""))) msg = t(`Please enter a Cameroonian mobile number for ${m.label}. It should have 9 digits and start with 6 (for example, 677 12 34 56).`,
    `Entrez un numéro mobile camerounais pour ${m.label} : 9 chiffres commençant par 6 (par exemple 677 12 34 56).`);
  if (msg) { err.textContent = msg; err.hidden = false; return; }

  if (data.get("country") !== state.country) setCountry(data.get("country"), true);
  const usd = !m.phone && cardUSD();
  const charged = usd ? fmtUSD(p.usd) : fmtXAF(p.xaf);
  const order = { product: p.id, email: data.get("email"), name: String(data.get("name") || (checkoutDraft && checkoutDraft.name) || "").trim(),
    country: state.country, method: data.get("pay"),
    phone: m.phone ? String(data.get("momo")).replace(/[\s.-]/g, "") : "",
    currency: usd ? "USD" : "XAF", amount: usd ? p.usd : p.xaf, quantity: q, preorder: isPre(p), booking: checkoutDraft, lang: LANG,
    renew: p.plan ? (m.phone ? (data.get("renew") || "auto") : "lien") : undefined,
    tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })() }; // payment reminders go out in the buyer's daytime

  // Live payment: the server creates the Notch Pay transaction and sends back its page.
  if (PAY_API) return payOnline(order);
  // Demo: nothing is charged; a live lesson is booked in this browser only.
  if (DEMO) {
    if (checkoutDraft) return bookedScreen(confirmBooking(checkoutDraft, "demo"));
    return openModal(FR ? `<div class="checkout"><p class="eyebrow">Démo · rien n'a été payé</p><h2>Paiement accepté</h2>
      <p>Dans la vraie boutique, ${L(p, "name")} serait maintenant ${order.preorder ? "réservé pour" : "envoyé à"} ${esc(order.email)}.</p><button class="btn btn-primary" data-modal-close>Terminé</button></div>`
      : `<div class="checkout"><p class="eyebrow">Demo · nothing was charged</p><h2>Payment accepted</h2>
      <p>In the real shop, ${p.name} would now be ${order.preorder ? "reserved for" : "sent to"} ${order.email}${order.preorder ? ", and sent as soon as it's ready" : ""}.</p><button class="btn btn-primary" data-modal-close>Done</button></div>`);
  }
  const contact = contactHTML();
  const wa = SHOP.whatsapp ? whatsappLink(`Hello, I'd like to ${order.preorder ? "pre-order" : "buy"} "${p.name}" (${charged}), paying with ${m.label}. My email: ${data.get("email")}`) : "";
  openModal(`<div class="checkout">
    <h2>${t("Online payment is coming soon", "Le paiement en ligne arrive bientôt")}</h2>
    <p>${t(`Payment by ${m.label} isn't available on the site yet, so you haven't been charged.`, `Le paiement par ${m.label} n'est pas encore ouvert sur le site : rien n'a été débité.`)}</p>
    ${wa ? `<a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${t("Send this order via WhatsApp", "Envoyer cette commande par WhatsApp")}</a>` : ""}
    ${contact ? `<p>${contact}</p>` : ""}
    <button class="btn btn-ghost" data-modal-close>${t("Close", "Fermer")}</button>
  </div>`);
}

async function payOnline(order) {
  const btn = $("#payBtn"), err = $("#formError");
  busy(btn, true);
  try {
    order.speech = await speechUpload(order.email);
  } catch (e) {
    err.textContent = e.message || t("Your speech couldn't be sent. Check your connection and try again. You haven't been charged.", "Votre discours n'a pas pu être envoyé. Vérifiez votre connexion et réessayez. Rien n'a été débité.");
    err.hidden = false; busy(btn, false); renderPayDetails(); return;
  }
  btn.textContent = t("Opening the secure payment page…", "Ouverture de la page de paiement sécurisée…");
  try {
    const r = await fetch(`${PAY_API}/checkout`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...order, return_url: location.href.split(/[?#]/)[0] }) });
    const d = await r.json().catch(() => ({}));
    // A refusal explained by the server (method not open yet, wrong number…) is shown as is.
    if (!r.ok && d.error) { err.textContent = d.error; err.hidden = false; busy(btn, false); renderPayDetails(); return; }
    if (!d.authorization_url) throw new Error("no payment page");
    location.href = d.authorization_url;
  } catch (e) {
    err.textContent = t("We couldn't open the payment page. You haven't been charged. Please try again in a moment.", "La page de paiement n'a pas pu s'ouvrir. Rien n'a été débité. Réessayez dans un instant.");
    err.hidden = false; busy(btn, false); renderPayDetails();
  }
}

// Gmail often files our emails under Promotions (Olivier, 05/12/2026): said wherever an email is announced.
const MAIL_TIP = () => t(" If you can't find our email, look in the Promotions tab or your spam folder.",
  " Si vous ne trouvez pas notre e-mail, regardez dans l'onglet Promotions ou dans les courriers indésirables.");
// Back from the payment page: the server tells whether the payment is complete. The files take a
// few seconds to prepare (watermarked for the buyer): the page waits for them, then offers the course.
async function checkReturn() {
  const ref = new URLSearchParams(location.search).get("paid");
  if (!ref || !PAY_API) return;
  history.replaceState(null, "", location.pathname + location.hash);
  try {
    let d;
    // The payment provider may tell the server a few seconds after the buyer is back: while the payment is
    // still being confirmed, keep checking (about 30 seconds) rather than saying it did not go through.
    for (let i = 0, attente = 0; i < 15; i++) {
      d = await (await fetch(`${PAY_API}/payments/${encodeURIComponent(ref)}`)).json();
      if (d.status === "pending" && attente < 15) {
        if (attente === 0) openModal(`<div class="checkout"><h2><span class="spin" aria-hidden="true"></span>${t("Confirming your payment", "Confirmation du paiement")}</h2><p>${t("This only takes a few seconds…", "Cela ne prend que quelques secondes…")}</p></div>`);
        attente++; i--;
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      if (d.status !== "complete" || d.booking || d.preorder || d.delivery !== "preparing") break;
      if (i === 0) openModal(`<div class="checkout"><h2><span class="spin" aria-hidden="true"></span>${t("Payment received", "Paiement reçu")}</h2><p>${d.live ? t("We're writing your lesson in Olivier's calendar.", "Nous inscrivons votre cours dans l'agenda d'Olivier.") : t("We're adding your name to your files.", "Nous ajoutons votre nom à vos fichiers.")} ${t("This only takes a few seconds…", "Cela ne prend que quelques secondes…")}</p></div>`);
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (d.status === "pending") {
      return openModal(`<div class="checkout"><h2>${t("Checking your payment…", "Vérification du paiement…")}</h2><p>${t("Your payment is still being confirmed. As soon as it is, your files are sent to you by email and appear in “My Journey”. If you didn't finish paying, you haven't been charged.", "Votre paiement est en cours de confirmation. Dès qu'il l'est, vos fichiers vous sont envoyés par e-mail et apparaissent dans « Mon parcours ». Si vous n'avez pas terminé le paiement, rien n'a été débité.")}${MAIL_TIP()}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
    }
    if (d.status !== "complete") {
      return openModal(`<div class="checkout"><h2>${t("Payment not completed", "Paiement non abouti")}</h2><p>${t("You haven't been charged, and you can try again whenever you're ready.", "Rien n'a été débité. Vous pouvez réessayer quand vous voulez.")}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
    }
    if (d.booking) return paidBooking(d);
    if (d.review) return openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${d.speech_sent
      ? t(`Your payment went through and your speech has been sent to Olivier. He will send you his correction within 72 hours, by email to ${esc(d.email)} and in “My Journey”.`,
        `Votre paiement est passé et votre discours est envoyé à Olivier. Il vous enverra sa correction sous 72 heures, par e-mail à ${esc(d.email)} et dans « Mon parcours ».`)
      : t(`Your payment went through. Send your speech from “My Journey” when you are ready: Olivier replies within 72 hours. We've also emailed the link to ${esc(d.email)}.`,
        `Votre paiement est passé. Envoyez votre discours depuis « Mon parcours » quand vous êtes prêt : Olivier vous répond sous 72 heures. Le lien vous a aussi été envoyé à ${esc(d.email)}.`)}${MAIL_TIP()}</p>
      ${d.account_url ? `<a class="btn btn-primary" href="${esc(d.account_url)}">${d.speech_sent ? t("See my speech", "Voir mon discours") : t("Send my speech", "Envoyer mon discours")}</a> ` : ""}<button class="btn btn-ghost" data-modal-close>${t("Later", "Plus tard")}</button></div>`);
    if (d.preorder) return openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${t(`Your payment went through and your pre-order is confirmed. We'll send the files to ${esc(d.email)} as soon as they're ready, and you can cancel for a full refund until then.`,
      `Votre paiement est passé et votre précommande est confirmée. Nous enverrons les fichiers à ${esc(d.email)} dès qu'ils seront prêts, et vous pouvez annuler jusque-là pour un remboursement intégral.`)}${MAIL_TIP()}</p><button class="btn btn-primary" data-modal-close>${t("Done", "Terminé")}</button></div>`);
    if (d.account_url) return openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${d.online ? t(`Your payment went through and your course is ready: all seven levels, from A0 to C2. Start reading online now, and pick up where you left off at any time: your access never expires. We've also emailed the link to ${esc(d.email)}.`,
      `Votre paiement est passé et votre cours est prêt : les sept niveaux, de A0 à C2. Ouvrez-le en ligne dès maintenant et reprenez où vous en étiez à tout moment : votre accès n'expire jamais. Le lien vous a aussi été envoyé à ${esc(d.email)}.`) : t(`Your payment went through and your course is ready. Start reading online now, and pick up where you left off at any time over the next 12 months. We've also emailed the link and the download to ${esc(d.email)}.`,
      `Votre paiement est passé et vos fichiers sont prêts. Ouvrez-les en ligne dès maintenant, pendant 12 mois. Le lien et le téléchargement vous ont aussi été envoyés à ${esc(d.email)}.`)}${MAIL_TIP()}</p>
      <a class="btn btn-primary" href="${esc(d.account_url)}">${t("Open my course", "Ouvrir mes cours")}</a> <button class="btn btn-ghost" data-modal-close>${t("Later", "Plus tard")}</button></div>`);
    openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${t(`Your payment went through. Your files will be emailed to ${esc(d.email)} shortly.`, `Votre paiement est passé. Vos fichiers seront envoyés à ${esc(d.email)} dans quelques instants.`)}${MAIL_TIP()}</p><button class="btn btn-primary" data-modal-close>${t("Done", "Terminé")}</button></div>`);
  } catch {
    openModal(`<div class="checkout"><h2>${t("Checking your payment…", "Vérification du paiement…")}</h2><p>${t("We can't confirm it just yet. You'll get an email as soon as it goes through.", "Nous ne pouvons pas encore le confirmer. Vous recevrez un e-mail dès qu'il sera passé.")}${MAIL_TIP()}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
  }
}

// Buyers come back to their courses ("My Journey", top right), once the payment server exists:
// they sign in with the email used at checkout and receive a sign-in link (no password).
if (PAY_API && $("#accountLink")) {
  $("#accountLink").href = `${PAY_API}/account?lang=${LANG}`;
  $("#accountLink").hidden = false;
}

// ====== Placement test ======
// The questions come from the level checks of the method (js/leveltest.js, exported by the atelier).
// The test climbs step by step, from A0 to the last level check exported (B1 Part 2 today, up to C2
// as their level checks are written), and stops at the first step that is too hard.
const TEST_PER_STEP = 4;
// Time counts too: a step answered right but very slowly is known, not yet fluent. Target seconds per
// answer, by level, as in the timed self-assessments of the course (atelier: bilan_web.py, RYTHME);
// a step passed in more than SLOW times the target is a step to consolidate, where we suggest starting.
const TEST_SECONDS = { A0: 40, A1: 45, A2: 50, B1: 55, B2: 60, C1: 65, C2: 70 };
const TEST_SLOW = 2;
let testStep = 0, testDraw = [], testDone = [], testActive = 0, testSince = 0;
const stepLevel = (step) => (step.product || step.name || "").slice(0, 2).toUpperCase();
// time only counts while the test is on screen (a tab left open doesn't make anyone slow)
const testClock = () => testActive + (testSince && !document.hidden ? Date.now() - testSince : 0);
document.addEventListener("visibilitychange", () => {
  if (!testSince && !testActive) return;
  if (document.hidden) { testActive = testClock(); testSince = 0; } else if (document.getElementById("testForm")) testSince = Date.now();
});
const pick = (arr, n) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
const normalise = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[\u2019\u02bc]/g, "'").toLowerCase().replace(/[.!?;:,]/g, "").replace(/\s+/g, " ").trim();

function drawStep(step) {
  // site français : jamais une compétence écrite en anglais (marquée « en » à l'import)
  return pick(FR ? step.skills.filter((s) => !s.en) : step.skills, TEST_PER_STEP).map((s) => {
    const [ex, q] = pick(s.items, 2);
    return { skill: s.skill, instruction: s.instruction, example: ex, q: q[0], answer: q[1] };
  });
}

// Heavy data loaded only when needed (08/12/2026): the level test (js/leveltest.js) at the first
// click, the module titles (js/modules.js) when the courses are shown or the page is idle.
const loaded = {};
function loadScript(name) {
  if (loaded[name]) return loaded[name];
  const app = document.querySelector('script[src*="js/app.js"]');
  return (loaded[name] = new Promise((ok, ko) => {
    if (!app) return ko(new Error("no app.js"));
    const s = document.createElement("script");
    s.src = app.getAttribute("src").replace("app.js", name);
    s.onload = ok; s.onerror = () => { delete loaded[name]; ko(new Error(name)); };
    document.head.appendChild(s);
  }));
}
function loadModules() {
  if (typeof MODULES !== "undefined" || !(document.getElementById("levelPanel") || document.getElementById("textbooksList"))) return;
  loadScript("modules.js").then(() => { renderLevelPanel(); renderTextbooks(); }).catch(() => {});
}

function openTest() {
  if (typeof LEVEL_TEST === "undefined") { loadScript("leveltest.js").then(openTest).catch(() => {}); return; }
  testStep = 0; testDone = []; compDone = [];
  const comp = LEVEL_TEST.comprehension && LEVEL_TEST.comprehension.length;
  openModal(`<div class="quiz quiz-intro">
    <p class="eyebrow">${t("Free level test", "Test de niveau gratuit")}</p>
    <h2>${t("Find your level in about 15 minutes", "Votre niveau en 15 minutes environ")}</h2>
    <ol class="intro-steps">
      <li>${t("<b>Grammar.</b> Short questions taken from the course, from beginner to B1.", "<b>Grammaire.</b> De courtes questions tirées du cours, du A1 au B1.")}</li>
      ${comp ? `<li>${t("<b>Listening and reading.</b> Real French, from A1 up to C2.", "<b>Compréhension orale et écrite.</b> Du vrai français, du A1 au C2.")}</li>` : ""}
    </ol>
    <p>${t("The questions get harder step by step, and the test stops once it has found your level.", "Les questions deviennent plus difficiles pas à pas, et le test s'arrête dès qu'il a trouvé votre niveau.")}</p>
    <p class="quiz-note">${t("Take your time, but don't look anything up: how fast you answer counts too. No account needed.", "Prenez votre temps, sans rien chercher : la rapidité de vos réponses compte aussi. Aucun compte n'est nécessaire.")}</p>
    <button class="btn btn-primary btn-block" data-test-start>${t("Start the test", "Commencer le test")}</button>
  </div>`);
}
// Site français : l'étape A0, écrite pour des anglophones (consignes en anglais), est sautée ;
// le test commence au A1, dont les consignes sont en français.
const testFirst = () => (FR && LEVEL_TEST.steps[0].skills.filter((s) => !s.en).length < TEST_PER_STEP ? 1 : 0);
const stepName = (n) => (FR ? n.replace(" Part ", " partie ") : n);
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-test-start]")) return;
  testStep = testFirst();
  testDraw = drawStep(LEVEL_TEST.steps[testStep]);
  track("test");
  renderTestStep();
});

function renderTestStep() {
  const steps = LEVEL_TEST.steps, step = steps[testStep];
  testActive = 0; testSince = Date.now();
  openModal(`<form class="quiz" id="testForm" autocomplete="off">
    <div class="quiz-head"><span class="eyebrow">${t("Part 1 · Grammar · step", "Partie 1 · Grammaire · étape")} ${testStep - testFirst() + 1} ${t("of", "sur")} ${steps.length - testFirst()}</span><span class="chip">${stepName(step.name)}</span></div>
    <div class="bar"><span style="width:${((testStep - testFirst()) / (steps.length - testFirst())) * 100}%"></span></div>
    ${testStep === testFirst() ? `<p class="quiz-note">${t("Write only the missing word or words. Accents and capital letters don't matter. Not sure? Leave it blank: a guess would give you the wrong level.", "Écrivez seulement le ou les mots qui manquent. Les accents et les majuscules ne comptent pas. Pas sûr ? Laissez vide : une réponse au hasard fausserait votre niveau.")}</p>` : ""}
    ${testStep === 1 && !FR ? `<p class="quiz-note">${t("From now on, the instructions are in French, as in the course. Don't worry: the example under each one shows exactly what to write.", "Désormais, les consignes sont en français, comme dans le cours. L'exemple sous chacune montre exactement quoi écrire.")}</p>` : ""}
    ${testDraw.map((t, i) => `<div class="quiz-q" lang="fr">
      <p class="quiz-inst">${esc(t.instruction)}</p>
      <p class="quiz-ex"><b>${FR ? "Exemple" : "Example"}</b> ${esc(t.example[0])} → <strong>${esc(t.example[1])}</strong></p>
      <label for="tq${i}">${esc(t.q)}</label>
      <input id="tq${i}" name="tq${i}" spellcheck="false" autocapitalize="off">
    </div>`).join("")}
    <button class="btn btn-primary btn-block" type="submit">${testStep + 1 < steps.length ? t("Next", "Suivant") : (LEVEL_TEST.comprehension && LEVEL_TEST.comprehension.length ? t("Go to part 2", "Passer à la partie 2") : t("See my result", "Voir mon résultat"))}</button>
  </form>`);
  document.getElementById("tq0")?.focus();
}

function submitTestStep(form) {
  const data = new FormData(form);
  const wrong = testDraw.filter((t, i) => normalise(data.get("tq" + i)) !== normalise(t.answer));
  const right = testDraw.length - wrong.length;
  const seconds = Math.round(testClock() / 1000); testSince = 0;
  const target = TEST_SECONDS[stepLevel(LEVEL_TEST.steps[testStep])] || 55;
  const passed = (100 * right) / testDraw.length >= LEVEL_TEST.pass;
  const slow = passed && seconds > TEST_SLOW * target * testDraw.length;
  testDone.push({ step: LEVEL_TEST.steps[testStep], right, total: testDraw.length, wrong, seconds, target, slow });
  if (passed && testStep + 1 < LEVEL_TEST.steps.length) {
    testStep++;
    testDraw = drawStep(LEVEL_TEST.steps[testStep]);
    renderTestStep();
  } else if (LEVEL_TEST.comprehension && LEVEL_TEST.comprehension.length) { testGrammarAll = passed; compLevel = 0; compDone = []; renderComp(); }
  else testResult(passed);
}

// ====== Part 2: listening and reading, A1 to C2 ======
// Questions written for the test (atelier: test-niveau/, positionnement.py), audio by ElevenLabs.
// Each level: two recordings (two plays each, as in the exams) and two texts, one answer each.
// 3 out of 4 right, in less than TEST_SLOW times the comfortable time, opens the next level.
const COMP_PASS = 3, COMP_PLAYS = 2;
let compLevel = 0, compDone = [], testGrammarAll = false;
function renderComp() {
  const levels = LEVEL_TEST.comprehension, lv = levels[compLevel];
  openModal(`<form class="quiz" id="compForm" autocomplete="off">
    <div class="quiz-head"><span class="eyebrow">${t("Part 2 · Listening and reading · step", "Partie 2 · Compréhension orale et écrite · étape")} ${compLevel + 1} ${t("of", "sur")} ${levels.length}</span><span class="chip">${lv.level}</span></div>
    <div class="bar"><span style="width:${(compLevel / levels.length) * 100}%"></span></div>
    ${compLevel === 0 ? `<p class="quiz-note">${t("Now let's see how well you understand real French. Press play and listen to each recording: you can hear it twice, as in the exams. Read each text. Then choose the right answer.", "Voyons maintenant ce que vous comprenez du vrai français. Écoutez chaque enregistrement : vous pouvez l'entendre deux fois, comme aux examens. Lisez chaque texte. Puis choisissez la bonne réponse.")}</p>` : ""}
    ${lv.items.map((it, i) => `<div class="quiz-q comp-q">
      <p class="quiz-inst">${it.type === "listen" ? `🎧 ${t("Listening", "Écoute")} ${lv.items.slice(0, i + 1).filter((x) => x.type === "listen").length}` : `📄 ${t("Reading", "Lecture")} ${lv.items.slice(0, i + 1).filter((x) => x.type === "read").length}`}</p>
      ${it.type === "listen" ? `<audio class="comp-audio" controls controlsList="nodownload noplaybackrate" preload="none" src="${esc((FR ? "../" : "") + it.audio)}" data-plays="0"></audio><small class="comp-plays">${t("You can listen twice", "Deux écoutes possibles")}</small>`
        : `<div class="comp-text" lang="fr">${esc(it.text).replace(/\n/g, "<br>")}</div>`}
      <p class="comp-question" ${compLevel >= 2 ? 'lang="fr"' : ""}><b>${esc(FR && it.question_fr ? it.question_fr : it.question)}</b></p>
      <div class="comp-options">${(FR && it.options_fr ? it.options_fr : it.options).map((o, k) => `<label><input type="radio" name="c${i}" value="${k}"> <span ${compLevel >= 2 ? 'lang="fr"' : ""}>${esc(o)}</span></label>`).join("")}</div>
    </div>`).join("")}
    <button class="btn btn-primary btn-block" type="submit">${compLevel + 1 < levels.length ? t("Next", "Suivant") : t("See my result", "Voir mon résultat")}</button>
  </form>`);
  testActive = 0; testSince = Date.now();
}
// two plays per recording, then the player locks
document.addEventListener("play", (e) => {
  const a = e.target;
  if (!a.classList || !a.classList.contains("comp-audio")) return;
  document.querySelectorAll(".comp-audio").forEach((x) => { if (x !== a) x.pause(); });
  if (a.currentTime < 0.3) a.dataset.plays = +a.dataset.plays + 1;
  const left = COMP_PLAYS - +a.dataset.plays;
  const note = a.nextElementSibling; if (note) note.textContent = left > 0 ? t("You can listen once more", "Encore une écoute") : t("Last listen", "Dernière écoute");
}, true);
document.addEventListener("ended", (e) => {
  const a = e.target;
  if (a.classList && a.classList.contains("comp-audio") && +a.dataset.plays >= COMP_PLAYS) {
    a.controls = false; a.style.display = "none"; const n = a.nextElementSibling; if (n) n.textContent = t("You've listened twice.", "Vous avez écouté deux fois.");
  }
}, true);
function submitComp(form) {
  const data = new FormData(form), lv = LEVEL_TEST.comprehension[compLevel];
  const right = lv.items.filter((it, i) => data.get("c" + i) !== null && +data.get("c" + i) === it.answer).length;
  const seconds = Math.round(testClock() / 1000); testSince = 0;
  const target = lv.items.reduce((n, it) => n + it.seconds, 0);
  const passed = right >= COMP_PASS, slow = passed && seconds > TEST_SLOW * target;
  compDone.push({ level: lv.level, right, total: lv.items.length, seconds, target, slow, passed: passed && !slow });
  if (passed && !slow && compLevel + 1 < LEVEL_TEST.comprehension.length) { compLevel++; renderComp(); }
  else testResult(testGrammarAll);
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "compForm") return;
  e.preventDefault();
  submitComp(e.target);
});
function compSummary() {
  if (!compDone.length) return "";
  const ok = compDone.filter((d) => d.passed), last = compDone[compDone.length - 1];
  const reached = ok.length ? ok[ok.length - 1].level : "";
  if (FR) return `<div class="comp-result"><p class="eyebrow">Compréhension orale et écrite</p>
    <p><b>${reached ? `Vous comprenez le français au niveau ${reached}${reached === "C2" ? ", le plus haut de l'échelle" : ""}.` : "En dessous du A1 pour l'instant."}</b>
    ${!last.passed ? (last.slow ? ` Au ${last.level}, vos réponses étaient justes mais lentes : ${Math.round(last.seconds / 60)} min, pour environ ${Math.round(last.target / 60)} min confortables.` : ` Au ${last.level}, ${last.right} bonne(s) réponse(s) sur ${last.total}.`) : ""}</p></div>`;
  return `<div class="comp-result"><p class="eyebrow">Listening and reading</p>
    <p><b>${reached ? `You understand French at ${reached} level${reached === "C2" ? ", the top of the scale" : ""}.` : "Below A1 for now: the course starts exactly there."}</b>
    ${!last.passed ? (last.slow ? ` At ${last.level}, your answers were right but slow: ${Math.round(last.seconds / 60)} min, when about ${Math.round(last.target / 60)} min is comfortable.` : ` At ${last.level}, you got ${last.right} out of ${last.total} right.`) : ""}</p></div>`;
}

// Site français (préparation aux examens) : le résultat mène à l'examen du niveau atteint en
// compréhension (DELF/DALF), aux sujets TCF et aux cours en direct, pas aux cours en autonomie.
const EXAMEN_DU_NIVEAU = { A1: "delf-a1", A2: "delf-a2", B1: "delf-b1", B2: "delf-b2", C1: "dalf-c1", C2: "dalf-c2" };
function testResultFr(finishedAll) {
  const slowStep = testDone.find((d) => d.slow);
  if (slowStep) finishedAll = false;
  const last = slowStep || testDone[testDone.length - 1];
  const topLevel = stepLevel(LEVEL_TEST.steps[LEVEL_TEST.steps.length - 1]);
  const total = testDone.reduce((n, d) => n + d.seconds, 0) + compDone.reduce((n, d) => n + d.seconds, 0);
  const minutes = total >= 60 ? `${Math.floor(total / 60)} min ${total % 60} s` : `${total} s`;
  const ok = compDone.filter((d) => d.passed);
  const reached = ok.length ? ok[ok.length - 1].level : "";
  const examen = byId(EXAMEN_DU_NIVEAU[reached]);
  const live = byId("live-60");
  const offres = [examen, live].filter(Boolean);
  openModal(`<div class="quiz quiz-result">
    <p class="eyebrow">Votre résultat</p>
    <h2>${reached ? `Votre niveau : <em>${reached}</em>` : `À renforcer : <em>${stepName(last.step.name)}</em>`}</h2>
    <p>${finishedAll ? `Vous maîtrisez la grammaire jusqu'au ${topLevel}.` : `En grammaire, les points à revoir commencent au niveau ${stepName(last.step.name)} (${last.right} bonne(s) réponse(s) sur ${last.total}).`}
    ${examen ? ` Le ${examen.exam} est à votre portée : entraînez-vous dans les conditions de l'examen.` : ""}
    Pour le Canada ou le Québec, le TCF donne directement votre niveau, du A1 au C2.</p>
    ${compSummary()}
    <p class="quiz-note">Vous avez passé ${minutes} sur le test. Votre niveau tient compte de vos réponses et de leur rapidité.</p>
    ${offres.length ? `<ul class="pick-list">${offres.map((x) => `<li><span>${L(x, "name")}</span><span><strong>${priceTag(x)}</strong> ${!buyable(x) ? `<span class="tag soon">En préparation</span>` : `<button class="btn btn-primary mini" ${x.kind === "live" ? `data-book="${x.id}"` : `data-buy="${x.id}"`}>${x.kind === "live" ? "Réserver" : buyLabel(x)}</button>`}</span></li>`).join("")}</ul>` : ""}
    <div class="hero-cta tight">
      <a href="#exams" class="btn btn-ghost" data-modal-close>Voir les sujets TCF</a>
      <button class="link-btn" data-test>Refaire le test</button>
    </div>
  </div>`);
}

function testResult(finishedAll) {
  track("test_fini");
  if (FR) return testResultFr(finishedAll);
  // where to start: the first step missed, or an earlier one passed but too slowly
  const slowStep = testDone.find((d) => d.slow);
  if (slowStep) finishedAll = false;
  const last = slowStep || testDone[testDone.length - 1];
  const passedSteps = testDone.slice(0, testDone.indexOf(last) + (finishedAll ? 1 : 0)).map((d) => d.step.name);
  const total = testDone.reduce((n, d) => n + d.seconds, 0) + compDone.reduce((n, d) => n + d.seconds, 0);
  const topLevel = stepLevel(LEVEL_TEST.steps[LEVEL_TEST.steps.length - 1]);
  const minutes = total >= 60 ? `${Math.floor(total / 60)} min ${total % 60} s` : `${total} s`;
  // passed every step: the next level on sale, if any (B1 → B2 Part 1)
  const nextCode = (LEVELS[LEVELS.findIndex((l) => l.code === topLevel) + 1] || {}).code;
  const next = finishedAll ? PRODUCTS.find((x) => x.level === nextCode && x.part === 1 && buyable(x)) : null;
  const p = finishedAll ? next : byId(last.step.product);
  if (p) { state.level = tabLevel(p); store.set("level", state.level); renderLevelTabs(); renderLevelPanel(); }
  const live = byId("live-60");
  openModal(`<div class="quiz quiz-result">
    <p class="eyebrow">Your result</p>
    <h2>${finishedAll ? `You know all the grammar up to <em>${topLevel}</em>` : `Start with <em>${last.step.name}</em>`}</h2>
    <p>${passedSteps.length > 2 ? `You passed every grammar step from ${passedSteps[0]} to ${passedSteps[passedSteps.length - 1]}. ` : passedSteps.length ? `You passed ${passedSteps.join(" and ")}. ` : ""}${finishedAll ? (topLevel === "C2" ? "That's the top of the scale. A live lesson with Olivier keeps it sharp." : next ? `Your next step is ${next.level}: start with ${shortName(next)}.` : "The next levels are in preparation. In the meantime, a live lesson with Olivier is the best next step.") : slowStep ? `You got ${last.right} out of ${last.total} right here, but you needed about ${Math.round(last.seconds / last.total)} seconds per answer, when ${last.target} is comfortable at this level. You know these points: this course will make them automatic.` : `You got ${last.right} out of ${last.total} right at this step.`}</p>
    ${compSummary()}
    <p class="quiz-note">You spent ${minutes} on the test. Your level takes into account both your answers and how quickly you gave them.</p>
    ${!finishedAll && last.wrong.length ? `<p class="quiz-note">This course will help you with:</p><ul class="quiz-skills">${last.wrong.map((w) => `<li>${esc(w.skill)}</li>`).join("")}</ul>` : ""}
    <ul class="pick-list">${(p ? (p.ready === false ? [p, live] : [p]) : [live]).map((x) => `<li><span>${x.name}</span><span><strong>${priceTag(x)}</strong> ${!buyable(x) ? `<span class="tag soon">In preparation</span>` : `<button class="btn btn-primary mini" ${x.kind === "live" ? `data-book="${x.id}"` : `data-buy="${x.id}"`}>${x.kind === "live" ? "Book" : buyLabel(x)}</button>`}</span></li>`).join("")}</ul>
    ${p ? nextSteps(p) : ""}
    ${p && p.ready === false ? `<p class="quiz-note">${isPre(p) ? `This course is still being illustrated. Pre-order it now and we'll send it as soon as it's ready, with a full refund if you cancel before then.` : "This course is still being illustrated and isn't on sale yet."} In the meantime, a live lesson with Olivier can focus on exactly these points.</p>` : ""}
    <div class="hero-cta tight">
      ${p ? `<button class="btn btn-ghost" data-goto-level="${p.level}">See all ${p.level} courses</button>` : ""}
      <button class="link-btn" data-test>Retake the test</button>
    </div>
  </div>`);
}

// After the test: the whole path at the visitor's level, all drawn from the catalogue: the level group
// with its saving, the storybooks of that level (story 1 free) and a short live lesson to check speaking.
function nextSteps(p) {
  const code = String(p.level || "").slice(0, 2).toUpperCase();
  const rows = [];
  const g = bundleOf(code), gs = g && bundleSaving(g);
  if (g && buyable(g)) rows.push(`<li><span><b>Group ${g.group}</b> · ${esc(g.name.replace(/^Pas à Pas French [ABC] — /, ""))}${gs && gs.usd > 0 ? `<br><small class="ok">save ${amount(gs.usd, gs.xaf)} vs. level by level</small>` : ""}</span><span><strong>${priceTag(g)}</strong> <button class="btn btn-ghost mini" data-buy="${g.id}">${buyLabel(g)}</button></span></li>`);
  const books = PRODUCTS.filter((b) => b.kind === "book" && b.lang === "en" && (b.book || "").slice(0, 2).toUpperCase() === code && buyable(b));
  if (books.length) rows.push(`<li><span><b>Storybooks for ${code}</b> · ${books.length === 1 ? "1 book" : books.length + " books"} of 20 stories<br><small>Story 1 of every book is free</small></span><span><a class="btn btn-ghost mini" href="${books.length === 1 && books[0].page ? books[0].page : "books/index.html"}">Read story 1 free</a></span></li>`);
  const live = byId("live-30");
  if (live && buyable(live)) rows.push(`<li><span><b>Check your speaking</b> · ${esc(live.name)}<br><small>One-to-one with Olivier, to practise speaking at your level</small></span><span><strong>${priceTag(live)}</strong> <button class="btn btn-ghost mini" data-book="${live.id}">Book</button></span></li>`);
  return rows.length ? `<p class="quiz-note next-steps-head">To go further at your level:</p><ul class="pick-list next-steps">${rows.join("")}</ul>` : "";
}

document.addEventListener("submit", (e) => {
  if (e.target.id !== "testForm") return;
  e.preventDefault();
  submitTestStep(e.target);
});

// ====== Free module (A0 Module 1) ======
// The server records the address and sends the module at once, with a short presentation
// of the method (emails/module-gratuit.html). Further emails only with the visitor's consent.
function openFree() {
  openModal(`<form class="checkout" id="freeForm" novalidate>
    <p class="eyebrow">Free · A0 Module 1${DEMO ? " · demo" : ""}</p>
    <h2>Letters, Vowels and Introducing Yourself</h2>
    <p>Get the complete first module free: the PDF with MP3 audio, plus a web version you can work through online. It arrives in your inbox within a minute.</p>
    <div class="form-grid">
      <label for="frName">First name<input id="frName" name="name" autocomplete="given-name"></label>
      <label for="frEmail">Email<input id="frEmail" name="email" type="email" required autocomplete="email"></label>
    </div>
    <label class="check"><input type="checkbox" name="marketing"> Also send me French tips and news from Pas à Pas FRENCH. You can unsubscribe at any time in one click.</label>
    <p class="form-error" id="freeError" hidden></p>
    <button class="btn btn-primary btn-block" id="freeBtn">Send me Module 1</button>
    <p class="note">No card needed and nothing to pay. We use your email address as described in our <a href="policies.html#privacy" target="_blank">privacy policy</a>.</p>
  </form>`);
}

async function submitFree(form) {
  const err = $("#freeError"), btn = $("#freeBtn");
  if (!form.frEmail.value || !form.frEmail.checkValidity()) { err.textContent = "Please enter a valid email address so we can send you the module."; err.hidden = false; return; }
  const req = { email: form.frEmail.value.trim(), name: form.frName.value.trim(), marketing: form.marketing.checked,
    country: state.country, currency: state.currency };
  const sent = (note = "") => openModal(`<div class="checkout"><p class="eyebrow">Free · A0 Module 1${note}</p><h2>Check your inbox</h2>
    <p>Module 1 is on its way to ${esc(req.email)}. If it isn't there in a few minutes, check your spam or promotions folder.</p>
    <p>While you wait, why not find your level with the free test?</p>
    <div class="hero-cta tight"><button class="btn btn-primary" data-test>Take the level test</button><button class="btn btn-ghost" data-modal-close>Close</button></div></div>`);
  if (PAY_API) {
    busy(btn, true); btn.textContent = "Sending…";
    try {
      const r = await fetch(`${PAY_API}/free-module`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
      if (!r.ok) throw { said: (await r.json().catch(() => ({}))).error };
      return sent();
    } catch (e) {
      err.textContent = (e && e.said) || "We couldn't send the module just now. Please try again in a moment."; err.hidden = false;
      busy(btn, false); btn.textContent = "Send me Module 1"; return;
    }
  }
  if (DEMO) return sent(" · demo, nothing was sent");
  const contact = contactHTML();
  openModal(`<div class="checkout"><h2>Coming soon</h2><p>The free module will be sent automatically once the shop opens.</p>
    ${contact ? `<p>${contact}</p>` : ""}<button class="btn btn-ghost" data-modal-close>Close</button></div>`);
}

document.addEventListener("submit", (e) => {
  if (e.target.id !== "freeForm") return;
  e.preventDefault();
  submitFree(e.target);
});

// ====== Reviews ======
// Published automatically: the server checks that the link comes from a real order, runs the
// filter in js/review-filter.js, and publishes at once, whatever the rating. js/reviews.js
// can hold reviews collected elsewhere (with the author's agreement); both lists are shown.
// A review of a course followed online keeps the progress measured by the server when it was
// written (parts opened out of the parts of the course), never typed by the student.
let reviewList = typeof REVIEWS !== "undefined" ? [...REVIEWS] : [];
const REVIEW_LEVELS = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

async function loadReviews() {
  if (PAY_API) {
    try { reviewList = [...reviewList, ...((await (await fetch(`${PAY_API}/reviews`)).json()).reviews || [])]; } catch { /* keep the local list */ }
  } else if (DEMO) reviewList = [...reviewList, ...store.get("demoReviews", [])];
  renderReviews();
}

// "Started at A0 · Goal: TCF Canada · 12 of 18 parts opened"
function reviewFacts(r) {
  const out = [];
  if (r.start_level) out.push(t(`Started at ${r.start_level}`, `Niveau de départ : ${r.start_level}`));
  if (r.goal) out.push(t(`Goal: ${r.goal}`, `Objectif : ${r.goal}`));
  if (r.progress && r.progress.total) out.push(t(`${r.progress.done} of ${r.progress.total} parts opened when writing`,
    `${r.progress.done} parties ouvertes sur ${r.progress.total} au moment de l’avis`));
  return out;
}

function renderReviews() {
  // near the offers: the 3 latest reviews of 4 or 5 stars, verified buyers only (no invented review)
  const proof = $("#proofReviews");
  if (proof) {
    const best = [...reviewList].filter((r) => r.rating >= 4).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
    proof.hidden = !best.length;
    proof.innerHTML = best.map((r) => `<figure class="review mini-review"><div class="stars" aria-label="${r.rating} / 5">${"★".repeat(r.rating)}</div>
      <blockquote>${esc(r.text.length > 220 ? r.text.slice(0, 217) + "…" : r.text)}</blockquote><figcaption>${esc(r.name)}${r.country ? `, ${esc(r.country)}` : ""}</figcaption></figure>`).join("");
  }
  if (!$("#reviews")) return;
  if (!reviewList.length) { $("#reviews").hidden = true; return; }
  const list = [...reviewList].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const avg = list.reduce((n, r) => n + r.rating, 0) / list.length;
  const avgTxt = FR ? avg.toFixed(1).replace(".", ",") : avg.toFixed(1);
  $("#reviewSummary").textContent = t(`${avgTxt} out of 5 from ${list.length} review${list.length > 1 ? "s" : ""} by verified buyers. Every review is published, good or bad.`,
    `${avgTxt} sur 5 d’après ${list.length} avis d’acheteurs vérifiés. Chaque avis est publié, bon ou mauvais.`);
  $("#reviewList").innerHTML = list.map((r) => {
    const facts = reviewFacts(r);
    return `<figure class="review">
    <div class="stars" aria-label="${r.rating} ${t("out of 5", "sur 5")}">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>
    <blockquote>${esc(r.text)}</blockquote>
    ${facts.length ? `<p class="review-facts">${facts.map(esc).join(" · ")}</p>` : ""}
    <figcaption>${esc(r.name)}${r.country ? `, ${esc(r.country)}` : ""}${byId(r.product) ? ` · ${esc(L(byId(r.product), "name"))}` : ""} · <span class="verified">${t("Verified purchase", "Achat vérifié")}</span></figcaption>
    ${r.reply ? `<p class="review-reply"><b>Olivier${t(":", " :")}</b> ${esc(r.reply)}</p>` : ""}
  </figure>`;
  }).join("");
  $("#reviews").hidden = false;
  document.getElementById("reviewLd")?.remove();
  const ld = document.createElement("script");
  ld.type = "application/ld+json"; ld.id = "reviewLd";
  ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Course",
    name: t("Pas à Pas FRENCH — French for English speakers, Introduction to Advanced", "Pas à Pas FRENCH — préparation aux examens de français et cours en direct"),
    provider: { "@type": "Person", name: "Olivier Djoukang" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: list.length },
    review: list.map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: r.date,
      reviewRating: { "@type": "Rating", ratingValue: r.rating }, reviewBody: r.text })) });
  document.head.appendChild(ld);
}

// The link in the review email (or in My Journey): ?review=<token>. The token ties the review to one order.
// The server says what the form must ask: the first name only if it wasn't given at purchase, the country
// of the order, and the progress of a course followed online.
async function openReview(token) {
  let info = {};
  if (PAY_API) {
    openModal(`<div class="checkout"><p>${t("Loading…", "Chargement…")}</p></div>`);
    try {
      const res = await fetch(`${PAY_API}/reviews/form?t=${encodeURIComponent(token)}&lang=${LANG}`);
      info = await res.json().catch(() => ({}));
      if (!res.ok) return openModal(`<div class="checkout"><h2>${t("Your review", "Votre avis")}</h2><p>${esc(info.error || t("This review link is not valid.", "Ce lien d’avis n’est pas valable."))}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
    } catch {
      return openModal(`<div class="checkout"><h2>${t("Your review", "Votre avis")}</h2><p>${t("We couldn’t open the form just now. Please try again in a moment.", "Le formulaire ne s’ouvre pas pour le moment. Réessayez dans un instant.")}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
    }
    if (info.done) return openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${t("You have already reviewed this order.", "Vous avez déjà donné votre avis sur cette commande.")}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
  }
  const p = info.progress;
  const country = info.country || (state.country === "Other country" ? "" : state.country) || "";
  openModal(`<form class="checkout" id="reviewForm" data-token="${esc(token)}" data-name-known="${info.name ? 1 : ""}" novalidate>
    <p class="eyebrow">${t("Your review", "Votre avis")}${DEMO ? " · demo" : ""}</p>
    <h2>${t("How is your French going?", "Comment avance votre français ?")}</h2>
    ${info.product_name ? `<p class="muted">${esc(info.product_name)}</p>` : ""}
    ${p ? `<div class="review-progress"><p><b>${t(`You have opened ${p.done} of the ${p.total} parts.`, `Vous avez ouvert ${p.done} des ${p.total} parties.`)}</b></p>
      <div class="rv-bar" aria-hidden="true"><i style="width:${Math.round(100 * p.done / Math.max(1, p.total))}%"></i></div>
      <p class="note">${t("The online edition follows your progress in real time: you find it at any moment in My Journey. It will be shown with your review.", "L’édition en ligne suit votre progression en temps réel : vous la retrouvez à tout moment dans Mon parcours. Elle sera indiquée avec votre avis.")}</p></div>` : ""}
    <div class="star-pick" role="radiogroup" aria-label="${t("Rating", "Note")}">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}"><span aria-hidden="true">★</span><span class="sr-only">${n} ${t(n > 1 ? "stars" : "star", n > 1 ? "étoiles" : "étoile")}</span></label>`).join("")}</div>
    <label for="rvText">${t("Your review", "Votre avis")}<textarea id="rvText" name="text" rows="5" maxlength="1200" placeholder="${t("What did you like? What was hard? What can you do now?", "Qu’est-ce qui vous a plu ? Qu’est-ce qui a été difficile ? Que savez-vous faire maintenant ?")}"></textarea></label>
    <div class="form-grid">
      ${info.name ? "" : `<label for="rvName">${t("First name", "Prénom")}<input id="rvName" name="name" autocomplete="given-name" maxlength="40"></label>`}
      <label for="rvCountry">${t("Country", "Pays")}<input id="rvCountry" name="country" autocomplete="country-name" maxlength="60" value="${esc(country)}"></label>
      <label for="rvLevel">${t("Your level when you started (optional)", "Votre niveau au départ (facultatif)")}<select id="rvLevel" name="start_level"><option value="">${t("Not sure", "Je ne sais pas")}</option>${REVIEW_LEVELS.map((l) => `<option>${l}</option>`).join("")}</select></label>
      <label for="rvGoal">${t("Your goal (optional)", "Votre objectif (facultatif)")}<input id="rvGoal" name="goal" maxlength="80" placeholder="${t("e.g. TCF Canada, work, travel", "ex. : TCF Canada, travail, voyage")}"></label>
    </div>
    <label class="check"><input type="checkbox" name="consent"> ${info.name
      ? t(`I agree to have my review published on this site with my first name (${esc(info.name)}) and country.`, `J’accepte que mon avis soit publié sur ce site avec mon prénom (${esc(info.name)}) et mon pays.`)
      : t("I agree to have my review published on this site with my first name and country.", "J’accepte que mon avis soit publié sur ce site avec mon prénom et mon pays.")}</label>
    <p class="form-error" id="rvError" hidden></p>
    <button class="btn btn-primary btn-block">${t("Publish my review", "Publier mon avis")}</button>
    <p class="note">${t("Every review is published, good or bad. A review is only held back if it contains insults, links or contact details.", "Chaque avis est publié, bon ou mauvais. Un avis n’est retenu que s’il contient des insultes, des liens ou des coordonnées.")} <a href="${POLICIES}#reviews" target="_blank">${t("Review rules", "Règles des avis")}</a></p>
  </form>`);
}

async function submitReview(form) {
  const d = new FormData(form);
  const known = !!form.dataset.nameKnown;
  const r = { token: form.dataset.token, rating: Number(d.get("rating")), text: String(d.get("text") || "").trim(),
    country: String(d.get("country") || "").trim(), start_level: String(d.get("start_level") || ""),
    goal: String(d.get("goal") || "").trim(), consent: !!d.get("consent") };
  if (!known) r.name = String(d.get("name") || "").trim();
  const problems = reviewProblems(r, known);
  const err = $("#rvError");
  if (problems.length) { err.innerHTML = problems.map(esc).join("<br>"); err.hidden = false; return; }
  if (PAY_API) {
    const btn = form.querySelector("[type=submit], button:not([type])");
    busy(btn, true);
    try {
      const res = await fetch(`${PAY_API}/reviews?lang=${LANG}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) { err.innerHTML = esc(out.error || t("We couldn’t publish your review.", "Votre avis n’a pas pu être publié.")).replace(/\n/g, "<br>"); err.hidden = false; busy(btn, false); return; }
    } catch { err.textContent = t("We couldn’t send your review just now. Please try again.", "Votre avis n’a pas pu partir pour le moment. Réessayez."); err.hidden = false; busy(btn, false); return; }
  } else if (DEMO) {
    store.set("demoReviews", [...store.get("demoReviews", []), { ...r, token: undefined, name: r.name || "Demo", date: new Date().toISOString().slice(0, 10) }]);
  }
  history.replaceState(null, "", location.pathname + location.hash);
  openModal(`<div class="checkout"><h2>${t("Thank you", "Merci")}</h2><p>${t("Your review has been published.", "Votre avis est publié.")}</p><button class="btn btn-primary" data-modal-close>${t("Close", "Fermer")}</button></div>`);
  reviewList = typeof REVIEWS !== "undefined" ? [...REVIEWS] : [];
  loadReviews();
}

document.addEventListener("submit", (e) => {
  if (e.target.id !== "reviewForm") return;
  e.preventDefault();
  submitReview(e.target);
});

// ====== Events ======
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-buy],[data-level],[data-tb-level],[data-group],[data-modal-close],[data-test],[data-goto-level],[data-free]");
  if (!el) return;
  const d = el.dataset;
  if (d.buy) { buyFrom = el.closest(".next-steps") ? "(test)" : ""; openBuy(d.buy); }
  else if (d.group) openNext(d.group);
  else if (d.tbLevel) { state.tbLevel = d.tbLevel; renderTextbooks(); }
  else if (d.level) { state.level = d.level; store.set("level", d.level); renderLevelTabs(); renderLevelPanel();
    if (d.scroll) $("#" + d.scroll).scrollIntoView({ behavior: "smooth" }); }
  else if ("modalClose" in d) modal.close();
  else if ("test" in d) { e.preventDefault(); openTest(); }
  else if ("free" in d) { e.preventDefault(); openFree(); }
  else if (d.gotoLevel) {
    modal.close();
    state.level = d.gotoLevel; store.set("level", d.gotoLevel);
    renderLevelTabs(); renderLevelPanel();
    $("#levels").scrollIntoView();
  }
});
modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
modal.addEventListener("change", (e) => {
  if (e.target.name === "renew") renewChoice = e.target.value;
  if (e.target.name === "qty") renderPayDetails();
  if (e.target.name === "pay") {
    renderPayDetails();
    if ($("#coMomo")) bringIntoView($("#coMomo"), $("#coMomo"));   // the number to type comes into view
  }
});
modal.addEventListener("submit", (e) => {
  if (e.target.id === "checkoutForm") { e.preventDefault(); submitCheckout(e.target); }
});


lookupCountry().then((code) => {
  if (!code) return;
  const loc = localeFor(code);
  state.countryDetected = loc.country;
  if (countryChosen()) return renderResidence();
  setCountry(loc.country, false);   // also sets the currency of that country, unless one was picked by hand
});


// ====== Start ======
renderResidence();
loadReviews();
{ const t = new URLSearchParams(location.search).get("review"); if (t) openReview(t); }
// ?next=<product id> or ?next=live: the "Your next step" button at the end of every module,
// level check and self-assessment (workshop: etape_suivante.py) lands on what comes next.
function openNext(id) {
  if (id === "live") return bringIntoView($("#live"));
  const p = byId(id);
  if (!p) return;
  if (p.kind === "exam") {
    const tab = document.querySelector(`[data-exam-tab="${p.level === "TCF" ? "tcf" : p.level === "TEF" ? "tef" : "delf"}"]`);
    if (tab) tab.click();
    return bringIntoView($("#exams"));
  }
  if (p.kind === "method") return bringIntoView($("#method") || $("#levels"));
  if (p.kind === "bundle") return bringIntoView($(`#groupBand [data-buy="${p.id}"]`)?.closest("article") || $("#groupBand"));
  if (p.kind === "manual" && $("#textbooks")) { state.tbLevel = manualLevel(p); renderTextbooks(); }
  if (p.kind === "manual" && $("#textbooks")) return bringIntoView($(`#textbooks [data-buy="${p.id}"]`)?.closest("article") || $("#textbooks"));
  state.level = tabLevel(p); store.set("level", state.level); renderLevelTabs(); renderLevelPanel();
  const row = document.querySelector(`#levelPanel [data-buy="${p.id}"]`);
  bringIntoView(row ? row.closest("li") || row : $("#levels"));
}
const contact = contactHTML();
if (contact && $("#contactLine")) { $("#contactLine").innerHTML = contact; $("#contactLine").hidden = false; }
$("#year").textContent = new Date().getFullYear();
renderCurrencyPicker();
renderLevelTabs();
// The teacher on the home page (Olivier, 26/12/2026: trust): his photo and figures from the #live section,
// his words from the #author section, copied as they are (nothing written twice in the page).
(function homeTeacher() {
  const box = document.querySelector("[data-home-teacher]");
  const visual = document.querySelector("#live .live-visual"), body = document.querySelector("#author .author-body");
  if (!box || !visual || !body) { if (box) box.remove(); return; }
  const wrap = document.createElement("div");
  wrap.className = "author home-author";
  wrap.append(visual.cloneNode(true), body.cloneNode(true));
  wrap.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  box.append(wrap);
})();
renderPrices();
refreshRates().then(renderPrices);
setInterval(() => refreshRates().then(renderPrices), RATES_FRESH);   // live rates while the page stays open
// Products on sale right now (js/promo.js): the shop server's sale prices replace the catalogue's on this page;
// the server charges them at checkout whatever the page shows.
const PROMOS = new Promise((done) => {
  const me = document.querySelector('script[src*="js/app.js"]');
  if (!PAY_API || !me) return done({});
  const sc = document.createElement("script");
  sc.src = me.src.replace(/app\.js(\?.*)?$/, "promo.js$1");
  sc.onload = () => window.PAP_PROMO.ready.then(done);
  sc.onerror = () => done({});
  document.head.appendChild(sc);
}).then((items) => {
  let n = 0;
  Object.entries(items || {}).forEach(([id, x]) => {
    const p = byId(id);
    if (!p || p.promo || p.usd !== x.was_usd || p.xaf !== x.was_xaf) return;
    Object.assign(p, { was_usd: p.usd, was_xaf: p.xaf, usd: x.usd, xaf: x.xaf, promo: { pct: x.pct, end: x.end } });
    n++;
  });
  if (n) renderPrices();
  return n;
});
// The shop server says which ready courses aren't in stock yet: those show "Coming soon".
if (PAY_API) fetch(`${PAY_API}/stock`).then((r) => r.json()).then((d) => {
  (d.soon || []).forEach((id) => SOON.add(id));
  if (SOON.size) { renderLevelPanel(); renderTextbooks(); renderMethod(); renderCompare(); renderParole(); }
  if (d.card !== undefined && d.card !== CARD) { CARD = d.card; renderPayCurrency(); if ($("#checkoutForm")) renderPayDetails(); }
}).catch(() => { /* the server refuses unstocked courses anyway */ });
{ const n = new URLSearchParams(location.search).get("next"); if (n) setTimeout(() => openNext(n), 300); }
// Link from an exam page (exams/<id>.html): ?buy=<id> opens that product's purchase window.
{ const b = new URLSearchParams(location.search).get("buy");
  if (b && byId(b)) {
    if (byId(b).kind === "manual") { state.tbLevel = manualLevel(byId(b)); renderTextbooks(); }   // its level's tab behind the window
    history.replaceState(null, "", location.pathname + location.hash);
    try { const r = new URL(document.referrer); if (r.hostname === location.hostname) buyFrom = r.pathname; } catch (e) {}
    // the window opens with the sale price if there is one (at most 1.5 s of waiting)
    Promise.race([PROMOS, new Promise((ok) => setTimeout(ok, 1500))]).then(() => setTimeout(() => openBuy(b), 100)); } }
// ?test: the level test opens at once (link in the follow-up email of the free module).
if (new URLSearchParams(location.search).has("test")) setTimeout(openTest, 300);
// ?free: the free Module 1 window opens at once (link from the course pages, courses/*.html).
if (new URLSearchParams(location.search).has("free")) setTimeout(openFree, 300);
// the module titles: as soon as the courses are opened, otherwise once the page is idle
if ("requestIdleCallback" in window) requestIdleCallback(loadModules, { timeout: 4000 }); else setTimeout(loadModules, 2500);

// ====== Long texts: first lines shown, "Read more" unfolds the rest (nothing is removed) ======
const CLAMPED = ".prod-body > p, .tb-body > p, .exam-card > p:not(.exam-levels):not(.exam-official):not(.pre-note):not(.exam-packs), .motive > p:not(.motive-tag):not(.motive-path), .clamp-me";
function clampAll() {
  document.querySelectorAll(CLAMPED).forEach((el) => {
    if (el.dataset.clamped || !el.offsetParent) return;
    el.dataset.clamped = "1";
    el.classList.add("clamp");
    if (el.scrollHeight <= el.clientHeight + 2) { el.classList.remove("clamp"); return; }
    const b = document.createElement("button");
    b.type = "button"; b.className = "more-btn"; b.textContent = t("Read more", "Lire la suite"); b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => {
      const open = el.classList.toggle("open");
      b.textContent = open ? t("Show less", "Réduire") : t("Read more", "Lire la suite");
      b.setAttribute("aria-expanded", String(open));
    });
    el.after(b);
  });
}
new MutationObserver(() => requestAnimationFrame(clampAll)).observe(document.body, { childList: true, subtree: true });
clampAll();

// Exam cards: TCF, TEF or DELF & DALF, one family at a time (every card stays on the page).
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-exam-tab]");
  if (!t) return;
  document.querySelectorAll("[data-exam-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === t)));
  $("#examSoon").dataset.show = t.dataset.examTab;
  requestAnimationFrame(clampAll);
});
