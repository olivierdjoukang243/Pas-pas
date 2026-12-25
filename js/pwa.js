/* Site installable : enregistre le service worker et montre « Installer l'application »
   seulement quand le navigateur le propose (Chrome, Edge, Samsung Internet sur Android et ordinateur). */
(function () {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  var invite = null;
  function boutons() { return document.querySelectorAll('[data-install]'); }
  function montrer(oui) {
    boutons().forEach(function (b) { var li = b.closest('li') || b; li.hidden = !oui; });
  }
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); invite = ev; montrer(true); });
  window.addEventListener('appinstalled', function () { invite = null; montrer(false); });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-install]');
    if (!b) return;
    ev.preventDefault();
    if (!invite) return;
    invite.prompt();
    invite.userChoice.finally(function () { invite = null; montrer(false); });
  });
})();

/* Statistiques de consultation et notifications des nouveautés (Olivier, 25/12/2026).
   · Chaque page affichée est comptée par le serveur de la boutique (POST /v) : le chemin de la page, le site
     d'où l'on arrive et si c'est le début d'une visite. Ni cookie, ni identifiant : des compteurs seulement ;
     le pays vient de Cloudflare, côté serveur.
   · « Recevoir les nouveautés » (pied de page) : une notification sur ce téléphone ou cet ordinateur quand un
     livre, un cours ou un examen paraît, et pour les vœux du nouvel an. Seulement après l'accord du navigateur ;
     un second clic arrête tout. */
(function () {
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (typeof PAY_API !== "undefined" && PAY_API) ? PAY_API
    : local ? "http://127.0.0.1:8767" : "https://api.pasapasfrench.com";
  var fr = (document.documentElement.lang || "").indexOf("fr") === 0;
  var t = function (en, f) { return fr ? f : en; };

  if (!local && !navigator.webdriver) {
    try {
      var ref = document.referrer ? new URL(document.referrer).hostname : "";
      var entree = !ref || ref !== location.hostname;
      var d = JSON.stringify({ p: location.pathname, r: entree ? ref : "", e: entree });
      if (navigator.sendBeacon) navigator.sendBeacon(API + "/v", new Blob([d], { type: "text/plain" }));
      else fetch(API + "/v", { method: "POST", body: d, keepalive: true, mode: "no-cors" });
    } catch (e) {}
  }

  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
  if (location.protocol !== "https:" && !local) return;

  function cle(b64) {
    var s = (b64 + "===".slice((b64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function envoyer(chemin, corps) {
    return fetch(API + chemin, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r; });
  }

  window.addEventListener("load", function () {
    var pied = document.querySelector("footer .footer-grid");
    if (!pied || Notification.permission === "denied") return;
    var ligne = document.createElement("div");
    ligne.className = "container notif-row";
    ligne.style.cssText = "padding:6px 0 2px;text-align:center";
    var b = document.createElement("button");
    b.type = "button";
    b.style.cssText = "background:none;border:1px solid currentColor;border-radius:999px;color:inherit;font:inherit;"
      + "font-size:.92em;padding:.45em 1.1em;cursor:pointer;opacity:.9";
    ligne.appendChild(b);
    var abonnement = null, occupe = false;
    function etat(texte) {
      b.textContent = texte || (abonnement
        ? t("🔔 New releases: notifications on (turn off)", "🔔 Nouveautés : notifications activées (désactiver)")
        : t("🔔 Get new books and courses as notifications", "🔔 Recevoir les nouveautés en notification"));
    }
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        abonnement = s;
        etat();
        pied.parentNode.insertBefore(ligne, pied.nextSibling);
        b.addEventListener("click", function () {
          if (occupe) return;
          occupe = true;
          if (abonnement) {
            var vieux = abonnement;
            envoyer("/push/unsubscribe", { subscription: vieux.toJSON() }).catch(function () {});
            vieux.unsubscribe().finally(function () { abonnement = null; occupe = false; etat(); });
            return;
          }
          Notification.requestPermission().then(function (p) {
            if (p !== "granted") throw new Error("refus");
            return fetch(API + "/push/key").then(function (r) { return r.json(); });
          }).then(function (k) {
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle(k.key) });
          }).then(function (s) {
            var tz = "";
            try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
            return envoyer("/push/subscribe", { subscription: s.toJSON(), lang: fr ? "fr" : "en", tz: tz })
              .then(function () { abonnement = s; etat(); }, function (e) { s.unsubscribe(); throw e; });
          }).catch(function () {
            if (Notification.permission === "denied") { ligne.remove(); return; }
            etat(t("Notifications are not available right now. Try again later.",
                   "Les notifications ne sont pas disponibles pour le moment. Réessayez plus tard."));
          }).finally(function () { occupe = false; });
        });
      });
    }).catch(function () {});
  });
})();
