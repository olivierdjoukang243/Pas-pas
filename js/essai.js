// Épreuve gratuite (Olivier, 06/12/2026) : la compréhension orale du sujet 1 du pack 1 de l'examen
// choisi, en ligne, chronométrée et notée. Le visiteur donne son e-mail ; le serveur (serveur.py,
// POST /free-exam) lui envoie le lien. Tout bouton [data-essai="<id du pack>"] ouvre la fenêtre ;
// data-essai="" laisse choisir l'examen.
(function () {
  const fr = (document.documentElement.lang || "").startsWith("fr");
  const t = (en, f) => (fr ? f : en);
  const API = typeof PAY_API !== "undefined" ? PAY_API
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const examens = () => (typeof EXAM_PACKS !== "undefined" ? EXAM_PACKS : []).filter((p) => p.ready !== false);
  let dlg;

  function fenetre(html) {
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.className = "modal essai-modal";
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-essai-close]")) dlg.close(); });
    }
    dlg.innerHTML = `<button type="button" class="essai-x" data-essai-close aria-label="${t("Close", "Fermer")}">&times;</button>${html}`;
    if (!dlg.open) dlg.showModal();
  }

  function ouvrir(id, nom) {
    const liste = examens();
    const choix = id ? `<input type="hidden" name="exam" value="${esc(id)}">`
      : `<label>${t("Your exam", "Votre examen")}<select name="exam" required>${liste.map((p) =>
          `<option value="${esc(p.id)}"${p.id === "tcf-canada" ? " selected" : ""}>${esc(p.exam)}</option>`).join("")}</select></label>`;
    fenetre(`<form class="checkout essai-form" novalidate>
      <p class="eyebrow">${t("Free", "Gratuit")}${nom ? " · " + esc(nom) : ""}</p>
      <h2>${t("Try the listening paper, free", "Essayez la compréhension orale, gratuitement")}</h2>
      <p>${t("The listening paper of Test 1 from Pack 1, online, timed and marked like on exam day. We email you the link: open it when you have a quiet moment and headphones. If you buy, Pack 1 is sent last, so your first packs are entirely new to you.",
             "La compréhension orale du sujet 1 du pack 1, en ligne, chronométrée et notée comme le jour de l’examen. Nous vous envoyons le lien par e-mail : ouvrez-le au calme, avec un casque. Si vous achetez, le pack 1 vous est envoyé en dernier : vos premiers packs sont entièrement nouveaux.")}</p>
      <div class="form-grid">${choix}
        <label>${t("First name", "Prénom")}<input name="name" autocomplete="given-name"></label>
        <label>${t("Email", "E-mail")}<input name="email" type="email" required autocomplete="email"></label>
      </div>
      <label class="check"><input type="checkbox" name="marketing"> ${t("Also send me exam tips and news from Pas à Pas FRENCH. Unsubscribe in one click.",
        "Envoyez-moi aussi des conseils d’examen et les nouveautés de Pas à Pas FRENCH. Désinscription en un clic.")}</label>
      <p class="form-error" hidden></p>
      <button class="btn btn-rouge btn-block">${t("Send me the free test", "Recevoir l’épreuve gratuite")}</button>
      <p class="note">${t("No card needed and nothing to pay.", "Sans carte bancaire, rien à payer.")}</p>
    </form>`);
  }

  async function envoyer(form) {
    const err = form.querySelector(".form-error"), btn = form.querySelector("button.btn");
    const email = form.email.value.trim();
    if (!email || !form.email.checkValidity()) {
      err.textContent = t("Please enter a valid email address so we can send you the link.", "Entrez une adresse e-mail valide pour recevoir le lien.");
      err.hidden = false; return;
    }
    const req = { email, name: form.name.value.trim(), exam: form.exam.value, marketing: form.marketing.checked, lang: fr ? "fr" : "en" };
    const nom = (examens().find((p) => p.id === req.exam) || {}).exam || "";
    if (!API) { err.textContent = t("Demo: nothing was sent.", "Démo : rien n’a été envoyé."); err.hidden = false; return; }
    btn.disabled = true; btn.textContent = t("Sending…", "Envoi…");
    try {
      const r = await fetch(`${API}/free-exam`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
      if (!r.ok) throw { said: (await r.json().catch(() => ({}))).error };
      fenetre(`<div class="checkout"><p class="eyebrow">${t("Free", "Gratuit")} · ${esc(nom)}</p><h2>${t("Check your inbox", "Regardez votre boîte e-mail")}</h2>
        <p>${t(`The link to your listening paper is on its way to <b>${esc(email)}</b>. If you don’t see it within a few minutes, look in your Promotions tab or your spam folder.`,
               `Le lien de votre compréhension orale part vers <b>${esc(email)}</b>. S’il n’arrive pas d’ici quelques minutes, regardez dans l’onglet Promotions ou les courriers indésirables.`)}</p>
        <button type="button" class="btn btn-ghost" data-essai-close>${t("Close", "Fermer")}</button></div>`);
    } catch (e) {
      err.textContent = (e && e.said) || t("We couldn’t send the link just now. Please try again in a moment.", "Envoi impossible pour l’instant. Réessayez dans un instant.");
      err.hidden = false; btn.disabled = false; btn.textContent = t("Send me the free test", "Recevoir l’épreuve gratuite");
    }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-essai]");
    if (!b) return;
    e.preventDefault();
    ouvrir(b.dataset.essai, b.dataset.essaiNom || "");
  });
  document.addEventListener("submit", (e) => {
    if (!e.target.classList || !e.target.classList.contains("essai-form")) return;
    e.preventDefault();
    envoyer(e.target);
  });
})();
