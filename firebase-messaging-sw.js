/* Notifications des applis MGR (Espace, Cerveau, Tréso) : service worker à la racine, il couvre /espace/, /cerveau/ et /treso/.
   Il ne garde rien en cache et ne touche pas aux pages. Il affiche lui-même chaque notification envoyée par le cerveau (Firebase),
   que l'appli soit ouverte ou fermée (la bibliothèque Firebase, elle, n'affichait rien quand l'appli était ouverte),
   pose la pastille sur l'icône de l'appli, et un toucher ouvre le bon écran. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var j = {}; try { j = e.data ? e.data.json() : {}; } catch (x) { j = {}; }
  var n = j.notification || {}, d = j.data || {};
  var lien = (j.fcmOptions && j.fcmOptions.link) || n.click_action || d.lien || '/';
  var titre = n.title || 'MGR';
  e.waitUntil(Promise.all([
    self.registration.showNotification(titre, { body: n.body || '', icon: n.icon || '/icones/espace-192.png', badge: '/icones/espace-192.png', tag: n.tag || d.type || 'mgr', renotify: true, data: { lien: lien } }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(function () {}) : Promise.resolve()
  ]));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var lien = (e.notification.data && e.notification.data.lien) || '/';
  var cible = new URL(lien, self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (fenetres) {
    var meme = fenetres.filter(function (f) { try { return new URL(f.url).pathname.split('/')[1] === cible.pathname.split('/')[1]; } catch (x) { return false; } })[0];
    if (meme) return meme.focus();
    return self.clients.openWindow(cible.href);
  }));
});
