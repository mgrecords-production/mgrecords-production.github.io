/* Service worker commun des applis MGR (21/12/2026).
   Chaque appli a son propre service, dans son dossier (/cerveau/sw.js, /espace/sw.js, /treso/sw.js…), qui décrit l'appli
   dans self.MGR_APPLI puis charge ce fichier. Comme le service est rangé dans le dossier de l'appli, Android rattache
   ses notifications à l'appli installée (son nom et son icône), et non à Chrome.
   Il garde la porte de l'appli (sans donnée) pour l'ouvrir sans réseau, et il affiche chaque notification envoyée par le cerveau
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
  // ---------- Ouverture sans réseau (22/12/2026) ----------
  // Le réseau passe toujours d'abord ; la copie ne sert que s'il manque ou tarde (5 s). Gardés : la porte de l'appli (sans
  // aucune donnée), ses icônes et les fichiers communs. Les appels au serveur (script.google.com) ne passent jamais par ici.
  var RESERVE = 'mgr-porte-' + (A.appli || 'x'), PORTE = new URL(self.registration.scope).pathname;
  self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(RESERVE).then(function (c) {
      return Promise.all([PORTE, '/notifications/hors-ligne.js', '/notifications/mgr-notifs.js', '/notifications/compteur.js', A.icone && new URL(A.icone, self.location.origin).pathname].filter(Boolean).map(function (u) {
        return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok && !r.redirected) return c.put(u, r); }).catch(function () {});
      }));
    }).catch(function () {}));
  });
  self.addEventListener('fetch', function (e) {
    var r = e.request, u; if (r.method !== 'GET') return;
    try { u = new URL(r.url); } catch (x) { return; }
    if (u.origin !== self.location.origin) return;
    if (!(r.mode === 'navigate' && u.pathname === PORTE) && !/^\/(icones|notifications)\/[\w.-]+$/.test(u.pathname)) return;
    e.respondWith(caches.open(RESERVE).then(function (c) {
      return c.match(u.pathname).then(function (copie) {
        var reseau = fetch(r).then(function (rep) { if (rep.ok && !rep.redirected) c.put(u.pathname, rep.clone()).catch(function () {}); return rep; });
        if (!copie) return reseau;
        return new Promise(function (ok) {
          var h = setTimeout(function () { ok(copie); }, 5000);
          reseau.then(function (rep) { clearTimeout(h); ok(rep.ok ? rep : copie); }, function () { clearTimeout(h); ok(copie); });
        });
      });
    }, function () { return fetch(r); }));
  });
})();
