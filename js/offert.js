// Le guide offert de « Prendre la parole » (Olivier, 28/12/2026 : livré dans « Mes cours » comme l'histoire
// offerte des livres). Le visiteur donne son e-mail ; le serveur (serveur.py, POST /free-guide) tatoue le guide
// à son nom, le range dans « Mes cours » et lui envoie le lien qui le connecte. Formulaire : form[data-offert].
(function () {
  const API = typeof PAY_API !== "undefined" ? PAY_API
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function envoyer(form) {
    const err = form.querySelector(".form-error"), btn = form.querySelector("button.btn");
    const email = form.email.value.trim(), texte = btn.textContent;
    if (!email || !form.email.checkValidity()) {
      err.textContent = "Entrez une adresse e-mail valide pour recevoir le lien.";
      err.hidden = false; return;
    }
    err.hidden = true;
    btn.disabled = true; btn.textContent = "Envoi…";
    try {
      const r = await fetch(`${API}/free-guide`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: form.name.value.trim(), product: form.dataset.offert, lang: "fr" }) });
      if (!r.ok) throw { said: (await r.json().catch(() => ({}))).error };
      form.innerHTML = `<h2>Regardez votre boîte e-mail</h2>
        <p class="parole-offert-merci">Votre guide vous attend dans « Mes cours ». Le lien qui l’ouvre part vers <b>${esc(email)}</b>.
        S’il n’arrive pas d’ici quelques minutes, regardez dans l’onglet Promotions ou les courriers indésirables.</p>`;
    } catch (e) {
      err.textContent = (e && e.said) || "Envoi impossible pour l’instant. Réessayez dans un instant.";
      err.hidden = false; btn.disabled = false; btn.textContent = texte;
    }
  }

  document.addEventListener("submit", (e) => {
    if (!e.target.matches || !e.target.matches("form[data-offert]")) return;
    e.preventDefault();
    envoyer(e.target);
  });
})();
