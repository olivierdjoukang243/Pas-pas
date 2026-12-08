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
