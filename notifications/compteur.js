/* Compteur rouge des applis MGR (21/12/2026) : le chiffre sur l'icône = le nombre de choses à faire de la personne
   dans cette appli. Toujours actif, indépendant des cases de notifications. Chargé par le service (sw-commun.js) et par
   la page (mgr-notifs.js).
   - iPhone, PC : navigator.setAppBadge(n), sans aucune notification.
   - Android : Chrome ne sait pas poser le chiffre, et le faire par des notifications silencieuses est refusé par Théo
     (essai du 21/12/2026 : bandeaux, chiffre perdu au balayage). Donc rien sur Android : on y ferme seulement les
     anciennes notifications « à faire » de l'essai. Un vrai chiffre sur Android demandera une vraie appli Android.
   liste = [{ cle, titre }] : toutes les choses à faire, cle stable tant que c'est la même chose. */
(function (G) {
  'use strict';
  var PREFIXE = 'afaire:', CACHE = 'mgr-compteur', VUS = '/__compteur_vus__';
  function android() { var ua = (G.navigator && G.navigator.userAgent) || ''; return /Android/i.test(ua); }
  function lireVus(appli) {
    if (!G.caches) return Promise.resolve({});
    return G.caches.open(CACHE).then(function (c) { return c.match(VUS + appli); })
      .then(function (r) { return r ? r.json() : {}; }).catch(function () { return {}; });
  }
  function ecrireVus(appli, vus) {
    if (!G.caches) return Promise.resolve();
    return G.caches.open(CACHE).then(function (c) {
      return c.put(VUS + appli, new Response(JSON.stringify(vus), { headers: { 'Content-Type': 'application/json' } }));
    }).catch(function () {});
  }
  function poserChiffre(n) {
    var nav = G.navigator;
    if (!nav || !nav.setAppBadge) return Promise.resolve(false);
    return (n > 0 ? nav.setAppBadge(n) : nav.clearAppBadge()).then(function () { return true; }).catch(function () { return false; });
  }
  /** reg : l'enregistrement du service de l'appli ; o = { appli, icone, badge, lien, creer }. Rend le nombre compté. */
  function synchroniser(reg, liste, o) {
    o = o || {}; liste = (liste || []).filter(function (x) { return x && x.cle; });
    var appli = o.appli || 'mgr', voulues = {}; liste.forEach(function (x) { voulues[PREFIXE + x.cle] = x; });
    return poserChiffre(liste.length).then(function (pose) {
      if (reg && reg.getNotifications) reg.getNotifications().then(function (l) { l.forEach(function (n) { if (String(n.tag).indexOf(PREFIXE) === 0) n.close(); }); }).catch(function () {});
      return pose ? liste.length : 0;   // iPhone, PC : le chiffre ; Android : rien
    });
  }
  G.MGRCompteur = { synchroniser: synchroniser, android: android, PREFIXE: PREFIXE };
})(self);
