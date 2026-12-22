/* Bandeau « Hors ligne » des applis MGR (22/12/2026), commun au Cerveau, à l'Espace et à la Tréso.
   La porte de chaque appli signale ici chaque réponse du serveur (ok) et chaque échec (ko). Le bandeau dit de quand
   datent les données affichées, puis disparaît seul dès que le serveur répond à nouveau. Aucune donnée ici : seulement une heure.
   La page peut définir window.MGR_PAGE = { aDesDonnees: function, retour: function } (retour : relire les données). */
(function () {
  'use strict';
  if (window.MGR_LIGNE) return;
  var C = window.MGR_HL || {}, CLE = 'mgr_hl_' + String(C.exec || '').slice(-20, -5), PRINCIPALES = { appliAccueil: 1, donnees: 1, connexion: 1, definirMotDePasse: 1, webAccueil: 1 };
  var bandeau = null, minuterie = null, essais = 0, enVol = false;

  function lire() { try { return Number(localStorage.getItem(CLE)) || 0; } catch (e) { return 0; } }
  function deux(n) { return ('0' + n).slice(-2); }
  function texte() {
    var tete = navigator.onLine === false ? 'Hors ligne' : 'Le serveur ne répond pas', P = window.MGR_PAGE || {}, t = lire();
    if (!t || (P.aDesDonnees && !P.aDesDonnees())) return tete + '. ' + (navigator.onLine === false ? 'Vérifie internet.' : 'Nouvel essai automatique.');
    var d = new Date(t);
    return tete + ' : données du ' + deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + ' à ' + d.getHours() + ' h ' + deux(d.getMinutes());
  }
  function hauteur() { document.documentElement.style.setProperty('--mgr-hl', bandeau ? bandeau.offsetHeight + 'px' : '0px'); }
  function montrer() {
    if (!document.body) return;
    if (!bandeau || !bandeau.isConnected) {
      if (!document.getElementById('mgr-hl-css')) {
        var s = document.createElement('style'); s.id = 'mgr-hl-css';
        s.textContent = '#mgr-hl{position:sticky;top:0;z-index:35;box-sizing:border-box;width:100%;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;background:#F2A945;color:#1B2436;font:700 15px/1.4 "Segoe UI",Roboto,Arial,sans-serif;text-align:center}' +
          '#mgr-hl span{margin-right:8px}html.mgr-hl header{top:var(--mgr-hl,0px)!important}';
        document.head.appendChild(s);
      }
      bandeau = document.createElement('div'); bandeau.id = 'mgr-hl'; bandeau.setAttribute('role', 'status');
      document.body.insertBefore(bandeau, document.body.firstChild);
      document.documentElement.classList.add('mgr-hl');
    }
    var t = texte();
    if (bandeau.getAttribute('data-t') !== t) { bandeau.setAttribute('data-t', t); bandeau.innerHTML = '<span aria-hidden="true">📡</span>'; bandeau.appendChild(document.createTextNode(t)); }
    hauteur(); programmer();
  }
  function cacher() {
    clearTimeout(minuterie); minuterie = null; essais = 0;
    if (!bandeau) return false;
    bandeau.remove(); bandeau = null; document.documentElement.classList.remove('mgr-hl'); hauteur();
    return true;
  }
  /** Pendant la coupure seulement : 15 s, 30 s, puis toutes les minutes, et jamais quand l'appli est cachée. */
  function programmer() { if (!minuterie) minuterie = setTimeout(essayer, essais < 1 ? 15000 : essais < 3 ? 30000 : 60000); }
  function essayer() {
    clearTimeout(minuterie); minuterie = null;
    if (!bandeau) return;
    if (enVol || navigator.onLine === false || document.visibilityState === 'hidden') return montrer();
    enVol = true; essais++;
    var c = window.AbortController ? new AbortController() : null, h = setTimeout(function () { if (c) c.abort(); }, 30000);
    fetch(C.exec, { method: 'POST', body: JSON.stringify({ f: '__ping', a: [] }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: c ? c.signal : undefined })
      .then(function (r) { return r.text(); }).then(function (t) { JSON.parse(t); return true; }).catch(function () { return false; })
      .then(function (bon) { clearTimeout(h); enVol = false; if (bon) revenu(); else montrer(); });
  }
  function revenu() { if (cacher() && window.MGR_PAGE && window.MGR_PAGE.retour) try { window.MGR_PAGE.retour(); } catch (e) {} }

  window.MGR_LIGNE = {
    ok: function (nom, rep) {
      var bon = !!(PRINCIPALES[nom] && rep && rep.ok && rep.r && rep.r.ok !== false);
      if (bon) try { localStorage.setItem(CLE, String(Date.now())); } catch (e) {}
      if (bon) cacher(); else revenu();
    },
    // la page affiche souvent ses dernières données juste après l'échec : le texte est relu un instant plus tard
    ko: function () { montrer(); setTimeout(function () { if (bandeau) montrer(); }, 400); }
  };
  window.addEventListener('offline', montrer);
  window.addEventListener('online', function () { if (bandeau) { essais = 0; montrer(); essayer(); } });
  document.addEventListener('visibilitychange', function () { if (bandeau && document.visibilityState === 'visible') essayer(); });
  window.addEventListener('resize', function () { if (bandeau) hauteur(); });
  if (navigator.onLine === false) { if (document.body) montrer(); else document.addEventListener('DOMContentLoaded', montrer); }
})();
