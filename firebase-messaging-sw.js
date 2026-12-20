/* Notifications des applis MGR (Espace, Cerveau, Tréso) : service worker à la racine, il couvre /espace/, /cerveau/ et /treso/.
   Il ne garde rien en cache et ne touche pas aux pages : il reçoit seulement les notifications envoyées par le cerveau (Firebase).
   Quand l'appli est fermée, Firebase affiche la notification ; un toucher ouvre le lien qu'elle porte (fcm_options.link). */
try {
  importScripts('/notifications-config.js');
  if (self.MGR_FIREBASE && self.MGR_FIREBASE.config && self.MGR_FIREBASE.config.apiKey) {
    importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
    firebase.initializeApp(self.MGR_FIREBASE.config);
    firebase.messaging();
  }
} catch (e) { /* sans configuration ou hors ligne : aucune notification, rien d'autre ne change */ }
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
