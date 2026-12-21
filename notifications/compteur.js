/* Compteur rouge des applis MGR (21/12/2026) : le chiffre sur l'icône = le nombre de choses à faire de la personne
   dans cette appli. Toujours actif, indépendant des cases de notifications. Chargé par le service (sw-commun.js) et par
   la page (mgr-notifs.js).
   - iPhone, PC : navigator.setAppBadge(n), sans aucune notification.
   - Android (Chrome ne sait pas poser le chiffre) : une notification silencieuse par chose à faire, que le lanceur
     compte. Chaque chose n'est montrée qu'une fois (une seule apparition en haut, jamais reposée, même balayée) ;
     elle se ferme quand la chose est faite.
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
      if (!reg || !reg.getNotifications || (pose && !android())) return liste.length;   // iPhone, PC : le chiffre suffit
      return Promise.all([reg.getNotifications(), lireVus(appli)]).then(function (r) {
        var ouvertes = r[0], vus = r[1], deja = {}, travail = [];
        ouvertes.forEach(function (n) {
          if (String(n.tag).indexOf(PREFIXE) !== 0) return;
          if (voulues[n.tag]) deja[n.tag] = 1; else n.close();   // faite : -1
        });
        Object.keys(vus).forEach(function (t) { if (!voulues[t]) delete vus[t]; });   // une chose qui revient plus tard sera remontrée
        if (o.creer !== false) liste.forEach(function (x) {
          var t = PREFIXE + x.cle;
          if (deja[t] || vus[t]) return;   // déjà là, ou déjà montrée une fois : jamais reposée
          vus[t] = 1;
          travail.push(reg.showNotification(x.titre || 'Une chose à faire', {
            body: 'À faire · ouvre l\'appli', tag: t, silent: true, renotify: false,
            icon: o.icone, badge: o.badge, data: { lien: o.lien || reg.scope, compteur: true }
          }).catch(function () {}));
        });
        return Promise.all(travail).then(function () { return ecrireVus(appli, vus); }).then(function () { return liste.length; });
      });
    });
  }
  G.MGRCompteur = { synchroniser: synchroniser, android: android, PREFIXE: PREFIXE };
})(self);
