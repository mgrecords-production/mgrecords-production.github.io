/* Service worker commun des applis MGR (21/12/2026).
   Chaque appli a son propre service, dans son dossier (/cerveau/sw.js, /espace/sw.js, /treso/sw.js…), qui décrit l'appli
   dans self.MGR_APPLI puis charge ce fichier. Comme le service est rangé dans le dossier de l'appli, Android rattache
   ses notifications à l'appli installée (son nom et son icône), et non à Chrome.
   Il ne garde rien en cache et ne touche pas aux pages : il affiche chaque notification envoyée par le cerveau
   (Firebase), appli ouverte ou fermée, pose la pastille sur l'icône, et un toucher ouvre l'appli. */
importScripts('/notifications/compteur.js');
(function () {
  'use strict';
  var A = self.MGR_APPLI || {};
  self.addEventListener('install', function () { self.skipWaiting(); });
  self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

  self.addEventListener('push', function (e) {
    var j = {};
    try { j = e.data ? e.data.json() : {}; } catch (x) { try { j = { notification: { body: e.data.text() } }; } catch (y) { j = {}; } }
    var n = j.notification || {}, d = j.data || {};
    var lien = (j.fcmOptions && j.fcmOptions.link) || n.click_action || d.lien || A.accueil || self.registration.scope;
    if (d.compte !== undefined) {   // compteur rouge : aucune notification sonore, seulement le chiffre (voir compteur.js)
      var liste = []; try { liste = JSON.parse(d.compte) || []; } catch (x) {}
      e.waitUntil(self.MGRCompteur.synchroniser(self.registration, liste, { appli: A.appli, icone: A.icone, badge: A.badge, lien: lien, creer: true }));
      return;
    }
    e.waitUntil(self.registration.showNotification(n.title || A.nom || 'MGR', {
      body: n.body || '', icon: n.icon || A.icone, badge: A.badge, tag: n.tag || d.type || A.appli || 'mgr', renotify: true, data: { lien: lien }
    }));
  });

  self.addEventListener('notificationclick', function (e) {
    if (!(e.notification.data && e.notification.data.compteur)) e.notification.close();   // une chose à faire reste comptée jusqu'à ce qu'elle soit faite
    var lien = (e.notification.data && e.notification.data.lien) || A.accueil || self.registration.scope;
    var cible = new URL(lien, self.location.origin).href, scope = self.registration.scope;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (fenetres) {
      var meme = fenetres.filter(function (f) { return f.url.indexOf(scope) === 0; })[0];
      // Appli déjà ouverte : on la montre, et on lui dit quelle page ouvrir (chaque appli écoute « mgrPage »).
      if (meme) return meme.focus().then(function (f) { (f || meme).postMessage({ mgrPage: new URL(cible).searchParams.get('page') || 'accueil' }); });
      return self.clients.openWindow(cible.indexOf(scope) === 0 ? cible : (A.accueil || scope));
    }));
  });
})();
