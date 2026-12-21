/* Ancien service des notifications, commun à tout le site (20/12/2026). Remplacé le 21/12/2026 par un service par appli
   (/cerveau/sw.js, /espace/sw.js…) pour que chaque appli ait ses propres notifications. Celui-ci se retire tout seul. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(self.registration.pushManager.getSubscription()
    .then(function (s) { return s ? s.unsubscribe() : null; }).catch(function () {})
    .then(function () { return self.registration.unregister(); }));
});
