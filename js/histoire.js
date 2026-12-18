// L'histoire 1 offerte d'un livre (Olivier, 18/12/2026 : « lue dans Mes cours, et non dans le site »).
// Le visiteur donne son e-mail ; le serveur (serveur.py, POST /free-story) tatoue l'histoire à son nom,
// la range dans « Mes cours » et lui envoie le lien qui le connecte. Tout bouton
// [data-histoire="book-<livre>[-fr]"] ouvre la fenêtre ; data-histoire-nom donne le titre du livre.
(function () {
  const fr = (document.documentElement.lang || "").startsWith("fr");
  const t = (en, f) => (fr ? f : en);
  const API = typeof PAY_API !== "undefined" ? PAY_API
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BOUTON = t("Send me story 1", "Recevoir l’histoire 1");
  let dlg;

  function fenetre(html) {
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.className = "modal essai-modal";
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-histoire-close]")) dlg.close(); });
    }
    dlg.innerHTML = `<button type="button" class="essai-x" data-histoire-close aria-label="${t("Close", "Fermer")}">&times;</button>${html}`;
    if (!dlg.open) dlg.showModal();
  }

  function ouvrir(id, nom) {
    fenetre(`<form class="checkout histoire-form" novalidate>
      <input type="hidden" name="product" value="${esc(id)}">
      <p class="eyebrow">${t("Story 1 free", "Histoire 1 offerte")}</p>
      <h2>${t("Read story 1 in “My courses”", "Lisez l’histoire 1 dans « Mes cours »")}</h2>
      ${nom ? `<p><b>${esc(nom.split(/\s+[:—–]\s+/)[0])}</b></p>` : ""}
      <p>${t("Give us your email: story 1 goes into your own “My courses” space, with your name on every page. We email you the link that opens it, no password needed.",
             "Donnez-nous votre e-mail : l’histoire 1 arrive dans votre espace « Mes cours », à votre nom sur chaque page. Nous vous envoyons le lien qui l’ouvre, sans mot de passe.")}</p>
      <div class="form-grid">
        <label>${t("First name", "Prénom")}<input name="name" autocomplete="given-name"></label>
        <label>${t("Email", "E-mail")}<input name="email" type="email" required autocomplete="email"></label>
      </div>
      <p class="form-error" hidden></p>
      <button class="btn btn-rouge btn-block">${BOUTON}</button>
      <p class="note">${t("Free: no card needed and nothing to pay.", "Gratuit : sans carte bancaire, rien à payer.")}</p>
    </form>`);
  }

  async function envoyer(form) {
    const err = form.querySelector(".form-error"), btn = form.querySelector("button.btn");
    const email = form.email.value.trim();
    if (!email || !form.email.checkValidity()) {
      err.textContent = t("Please enter a valid email address so we can send you the link.", "Entrez une adresse e-mail valide pour recevoir le lien.");
      err.hidden = false; return;
    }
    const req = { email, name: form.name.value.trim(), product: form.product.value, lang: fr ? "fr" : "en" };
    if (!API) { err.textContent = t("Demo: nothing was sent.", "Démo : rien n’a été envoyé."); err.hidden = false; return; }
    btn.disabled = true; btn.textContent = t("Sending…", "Envoi…");
    try {
      const r = await fetch(`${API}/free-story`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
      if (!r.ok) throw { said: (await r.json().catch(() => ({}))).error };
      fenetre(`<div class="checkout"><p class="eyebrow">${t("Story 1 free", "Histoire 1 offerte")}</p><h2>${t("Check your inbox", "Regardez votre boîte e-mail")}</h2>
        <p>${t(`Story 1 is ready in “My courses”. The link that opens it is on its way to <b>${esc(email)}</b>. If you don’t see it within a few minutes, look in your Promotions tab or your spam folder.`,
               `L’histoire 1 vous attend dans « Mes cours ». Le lien qui l’ouvre part vers <b>${esc(email)}</b>. S’il n’arrive pas d’ici quelques minutes, regardez dans l’onglet Promotions ou les courriers indésirables.`)}</p>
        <button type="button" class="btn btn-ghost" data-histoire-close>${t("Close", "Fermer")}</button></div>`);
    } catch (e) {
      err.textContent = (e && e.said) || t("We couldn’t send the link just now. Please try again in a moment.", "Envoi impossible pour l’instant. Réessayez dans un instant.");
      err.hidden = false; btn.disabled = false; btn.textContent = BOUTON;
    }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-histoire]");
    if (!b) return;
    e.preventDefault();
    ouvrir(b.dataset.histoire, b.dataset.histoireNom || "");
  });
  document.addEventListener("submit", (e) => {
    if (!e.target.classList || !e.target.classList.contains("histoire-form")) return;
    e.preventDefault();
    envoyer(e.target);
  });
})();
