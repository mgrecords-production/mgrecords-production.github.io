/* Notifications des applis MGR : bibliothèque commune (21/12/2026). Aucune donnée, aucun secret : publique.
   Chaque appli (Cerveau, Espace, Tréso, Suivi, Diffusion) la charge et appelle :
     MGRNotifs.demarrer({ appli: 'cerveau', nom: 'Cerveau', dossier: '/cerveau/', inscrire: function (jetonFcm, appareil, ancienFin) { … rend une promesse } })
   À chaque ouverture, elle :
     - retire l'ancien service commun à tout le site (les notifications arrivaient au nom de Chrome) ;
     - si l'appareil a déjà dit oui : vérifie l'abonnement de CETTE appli et le refait seule s'il a changé ou sauté ;
     - sinon, propose une fois « Être prévenu sur cet appareil ? » (Plus tard = reposé dans 14 jours).
   Après « Activer », elle affiche une notification d'essai et demande « Tu la vois ? » ; si non, elle donne les
   2 ou 3 réglages de CET appareil (Android, Samsung, iPhone, Windows, Mac). */
(function () {
  'use strict';
  // Deux sites : la porte (Cerveau, Espace) et le site de la Tréso ; chaque appli s'abonne sur le sien.
  var SITES = ['https://mgrecords-production.github.io', 'https://mgr-tresorerie.github.io'], SITE = SITES.indexOf(location.origin) >= 0 ? location.origin : SITES[0], SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var O = null, carte = null, enCours = null;

  function charger(u) {
    return new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = u; s.onload = ok;
      s.onerror = function () { ko(new Error('Chargement impossible : vérifie internet, puis réessaie.')); };
      document.head.appendChild(s);
    });
  }
  function memo(k, v) { try { var c = 'mgrNotif_' + O.appli + '_' + k; if (v === undefined) return JSON.parse(localStorage.getItem(c) || 'null'); localStorage.setItem(c, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua), samsung = /SamsungBrowser|SM-[A-Z0-9]/.test(ua), windows = /Windows/.test(ua), mac = /Macintosh/.test(ua) && !ios;
  function installee() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }

  /** Nom lisible de l'appareil (modèle Android si connu). */
  function appareil() {
    var m = /Android [\d.]+; ([^;)]+)/.exec(ua);
    if (m && !/^K$/.test(m[1].trim())) return m[1].trim();
    return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : android ? 'Téléphone Android' : windows ? 'Ordinateur Windows' : mac ? 'Mac' : 'Appareil';
  }

  /** '' si cet appareil peut recevoir les notifications ici, sinon la phrase qui dit quoi faire. */
  function impossible() {
    if (location.origin !== SITE) return 'Ouvre l\'appli installée pour activer les notifications.';
    if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window))
      return ios ? 'Sur iPhone : installe d\'abord l\'appli sur l\'écran d\'accueil (dans Safari : bouton Partager › « Sur l\'écran d\'accueil »), puis ouvre-la depuis son icône.' : 'Ce navigateur ne sait pas recevoir de notifications : ouvre l\'appli dans Chrome.';
    return '';
  }

  /** Les réglages à vérifier sur CET appareil, en liste HTML (aucun lien externe). */
  function aide() {
    var nom = esc(O ? O.nom : 'l\'appli'), l = [];
    if (ios) {
      if (!installee()) l.push('Installe l\'appli : dans Safari, bouton Partager › « Sur l\'écran d\'accueil », puis ouvre-la depuis son icône.');
      l.push('Réglages de l\'iPhone › Notifications › <b>' + nom + '</b> : « Autoriser les notifications » allumé.');
      l.push('Vérifie que le mode Concentration (lune) est éteint.');
    } else if (android) {
      if (Notification.permission === 'denied') l.push('Appui long sur l\'icône <b>' + nom + '</b> › ⓘ Infos › Notifications : allume-les.');
      l.push('Paramètres › ' + (samsung ? 'Notifications › Notifications des applications' : 'Applications') + ' › <b>Chrome</b> : notifications allumées, catégorie « Sites » comprise.');
      l.push('Paramètres › Applications › <b>' + nom + '</b> › Notifications : tout allumé.');
      l.push('« Ne pas déranger » éteint' + (samsung ? ' ; Paramètres › Batterie › Limites en arrière-plan : Chrome ne doit pas être en veille' : '') + '.');
      l.push('Si Chrome affiche « Spam potentiel », déroule la notification et choisis « Toujours autoriser » (jamais « Se désabonner »).');
    } else if (windows) {
      l.push('Paramètres Windows › Système › Notifications : « Notifications » activé et « Ne pas déranger » désactivé.');
      l.push('Dans la même page, plus bas : <b>Google Chrome</b> (et ' + nom + ' si l\'appli est installée) activé.');
      if (Notification.permission === 'denied') l.push('Dans Chrome : cadenas à gauche de l\'adresse › Notifications › Autoriser.');
    } else if (mac) {
      l.push('Réglages Système › Notifications › <b>Google Chrome</b> : « Autoriser les notifications » allumé.');
      l.push('Vérifie que le mode Concentration est éteint.');
      if (Notification.permission === 'denied') l.push('Dans Chrome : cadenas à gauche de l\'adresse › Notifications › Autoriser.');
    } else {
      l.push('Autorise les notifications de ce site dans le navigateur, puis dans les réglages de l\'appareil.');
    }
    return '<ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">' + l.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
  }

  function service() {
    return navigator.serviceWorker.register(O.dossier + 'sw.js', { scope: O.dossier }).then(function (reg) {
      if (reg.active) return reg;
      return new Promise(function (ok) {
        var w = reg.installing || reg.waiting; if (!w) return ok(reg);
        w.addEventListener('statechange', function () { if (w.state === 'activated') ok(reg); });
        setTimeout(function () { ok(reg); }, 8000);
      });
    });
  }

  /** Retire l'ancien service commun à tout le site (20/12/2026) : ses notifications s'affichaient au nom de Chrome. */
  function nettoyer() {
    if (!navigator.serviceWorker.getRegistrations) return Promise.resolve();
    return navigator.serviceWorker.getRegistrations().then(function (l) {
      // ancien service commun à la racine de la porte ; jamais celui d'une appli rangée à la racine de son site (la Tréso)
      return Promise.all(l.filter(function (r) { return r.scope === SITE + '/' && !(O && O.dossier === '/'); }).map(function (r) {
        return (r.pushManager ? r.pushManager.getSubscription() : Promise.resolve(null))
          .then(function (s) { return s ? s.unsubscribe() : null; }).catch(function () {})
          .then(function () { return r.unregister(); });
      }));
    }).catch(function () {});
  }

  /* Plusieurs applis sur le même site (Cerveau et Espace) : le SDK de Firebase ne garde qu'UN jeton par site, et supprime chez
     Firebase celui de l'autre appli dès que le service change (constaté le 23/12/2026 : ouvrir l'Espace coupait le Cerveau).
     Chaque appli a donc sa propre identité (nom d'appli Firebase) et son jeton rangé à part, remis en place le temps de l'appel.
     Rangement propre au SDK 10.12.2 (version fixée plus haut) : à revérifier avant de changer SDK. */
  function ranger(avant, appId) {
    return new Promise(function (ok, ko) {
      var d = indexedDB.open('firebase-messaging-database', 1);
      d.onupgradeneeded = function () { d.result.createObjectStore('firebase-messaging-store'); };
      d.onerror = function () { ko(d.error); };
      d.onsuccess = function () {
        var b = d.result, tx = b.transaction('firebase-messaging-store', 'readwrite'), m = tx.objectStore('firebase-messaging-store');
        var de = avant ? 'mgr|' + O.appli : appId, vers = avant ? appId : 'mgr|' + O.appli, q = m.get(de);
        q.onsuccess = function () { if (q.result) m.put(q.result, vers); else if (avant) m.delete(vers); if (!avant) m.delete(de); };
        tx.oncomplete = function () { b.close(); ok(); };
        tx.onerror = tx.onabort = function () { b.close(); ko(tx.error); };
      };
    });
  }
  /** Une appli à la fois : Cerveau et Espace peuvent être ouverts ensemble. */
  function chacunSonTour(f) { return navigator.locks ? navigator.locks.request('mgr-notifs', f) : f(); }

  /** Jeton Firebase de CETTE appli sur cet appareil (l'autorisation doit déjà être donnée). */
  function jeton() {
    return charger(SITE + '/notifications-config.js?v=' + Math.floor(Date.now() / 3600000)).then(function () {
      var C = window.MGR_FIREBASE;
      if (!C || !C.config || !C.config.apiKey || !C.vapid) throw new Error('Les notifications ne sont pas encore branchées.');
      return (window.firebase && firebase.messaging ? Promise.resolve() : charger(SDK + 'firebase-app-compat.js').then(function () { return charger(SDK + 'firebase-messaging-compat.js'); })).then(function () {
        return service();
      }).then(function (reg) {
        var seule = O.dossier === '/';   // la Tréso est seule sur son site : rien à partager, son inscription ne change pas
        var nom = seule ? '[DEFAULT]' : 'mgr-' + O.appli;
        var app = firebase.apps.filter(function (a) { return a.name === nom; })[0] || firebase.initializeApp(C.config, nom);
        function demander() { return app.messaging().getToken({ vapidKey: C.vapid, serviceWorkerRegistration: reg }); }
        if (seule) return demander();
        return chacunSonTour(function () {
          return ranger(true, C.config.appId).then(demander).then(
            function (t) { return ranger(false, C.config.appId).then(function () { return t; }); },
            function (e) { function rendre() { throw e; } return ranger(false, C.config.appId).then(rendre, rendre); });
        });
      });
    }).then(function (t) { if (!t) throw new Error('L\'appareil n\'a pas donné de jeton : réessaie.'); return t; });
  }

  /** Inscrit l'appareil côté serveur si le jeton a changé, ou une fois par semaine (le serveur note « vu le »). */
  function synchroniser(forcer) {
    if (enCours) return enCours;
    enCours = nettoyer().then(jeton).then(function (t) {
      var avant = memo('jeton') || {}, fin = t.slice(-6);
      if (!forcer && avant.fin === fin && Date.now() - (avant.le || 0) < 7 * 86400000) return { inchange: true };
      return Promise.resolve(O.inscrire(t, appareil(), avant.fin && avant.fin !== fin ? avant.fin : '')).then(function (r) { memo('jeton', { fin: fin, le: Date.now() }); return r || {}; });
    });
    enCours.then(function () { enCours = null; }, function () { enCours = null; });
    return enCours;
  }

  /** Une notification affichée par l'appareil lui-même (sans internet) ; rend vrai si le navigateur l'a gardée. */
  function essaiLocal(titre, texte) {
    return service().then(function (reg) {
      return reg.showNotification(titre || 'Essai réussi ✓', { body: texte || 'Les notifications de ' + O.nom + ' s\'affichent sur cet appareil.', icon: O.icone, badge: O.badge, tag: 'essai-local' })
        .then(function () { return new Promise(function (ok) { setTimeout(ok, 800); }); })
        .then(function () { return reg.getNotifications ? reg.getNotifications({ tag: 'essai-local' }) : [1]; })
        .then(function (l) { return l.length > 0; });
    });
  }

  /** À appeler au toucher d'un bouton (obligatoire sur iPhone) : autorisation, abonnement, inscription, essai. */
  function activer() {
    var r = impossible(); if (r) return Promise.reject(new Error(r));
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error(p === 'denied' ? 'Les notifications sont bloquées sur cet appareil.' : 'Tu n\'as pas encore autorisé les notifications.');
      return synchroniser(true);
    }).then(function (x) { return essaiLocal('C\'est activé ✓', 'Tu recevras ici les notifications de ' + O.nom + '.').then(function (vu) { x = x || {}; x.affichee = vu; return x; }); });
  }

  /** Diagnostic : autorisation, service de l'appli, abonnement. */
  function diag() {
    var o = { permission: ('Notification' in window) ? Notification.permission : 'absent', installee: installee(), site: location.origin === SITE, appareil: appareil() };
    if (!('serviceWorker' in navigator)) return Promise.resolve(o);
    return navigator.serviceWorker.getRegistration(O.dossier).then(function (reg) {
      o.service = reg && reg.scope === SITE + O.dossier ? (reg.active ? 'actif' : 'en installation') : 'absent';
      if (!reg || reg.scope !== SITE + O.dossier || !reg.pushManager) return o;
      return reg.pushManager.getSubscription().then(function (s) { o.abonnement = s ? 'actif' : 'aucun'; return o; });
    }).catch(function () { return o; });
  }

  // ---------- La carte « Être prévenu sur cet appareil ? »
  var STYLE = 'position:fixed;left:16px;right:16px;bottom:calc(96px + env(safe-area-inset-bottom, 0px));z-index:9999;max-width:460px;margin:0 auto;' +
    'background:#fff;color:#1F2733;border-radius:18px;box-shadow:0 10px 32px rgba(27,36,54,.22);padding:20px;display:flex;flex-direction:column;gap:14px;font:inherit;font-size:16px;line-height:1.45';
  var B1 = 'min-height:44px;padding:0 18px;border-radius:999px;border:2px solid #1B2436;background:#1B2436;color:#fff;font:inherit;font-weight:700;cursor:pointer';
  var B2 = 'min-height:44px;padding:0 18px;border-radius:999px;border:2px solid #1B2436;background:#fff;color:#1B2436;font:inherit;font-weight:700;cursor:pointer';
  function fermerCarte() { if (carte) { carte.remove(); carte = null; } }
  function remplir(html) {
    if (!carte) { carte = document.createElement('section'); carte.setAttribute('role', 'dialog'); carte.setAttribute('aria-label', 'Notifications'); carte.style.cssText = STYLE; document.body.appendChild(carte); }
    carte.innerHTML = html; return carte;
  }
  function boutons(l) { return '<div style="display:flex;flex-wrap:wrap;gap:12px">' + l.map(function (b) { return '<button type="button" data-n="' + b[0] + '" style="' + (b[2] ? B1 : B2) + '">' + b[1] + '</button>'; }).join('') + '</div>'; }
  function sur(k, f) { var b = carte && carte.querySelector('[data-n="' + k + '"]'); if (b) b.onclick = f; }

  function montrerAide(titre) {
    remplir('<b style="font-size:18px">' + titre + '</b><span>Vérifie ces réglages de ton appareil, puis réessaie :</span>' + aide() + boutons([['re', 'Réessayer', true], ['ok', 'Fermer']]));
    sur('ok', fermerCarte);
    sur('re', function () { essaiLocal().then(function (vu) { if (vu) demanderVu(); else montrerAide('L\'appareil refuse encore la notification'); }, function (e) { montrerAide(esc(e.message)); }); });
  }
  function demanderVu() {
    remplir('<b style="font-size:18px">🔔 Une notification vient de s\'afficher</b><span>Tu la vois en haut de l\'écran (ou dans le volet des notifications) ?</span>' + boutons([['oui', 'Oui', true], ['non', 'Non']]));
    sur('oui', function () { remplir('<b style="font-size:18px">✓ C\'est prêt</b><span>' + esc(O.nom) + ' te préviendra ici, même appli fermée. Rien de personnel ne s\'affiche sur l\'écran verrouillé.</span>' + boutons([['ok', 'Fermer', true]])); sur('ok', fermerCarte); });
    sur('non', function () { montrerAide('Elle ne s\'affiche pas : c\'est un réglage de l\'appareil'); });
  }
  function lancerActivation(b) {
    if (b) { b.disabled = true; b.textContent = 'Un instant…'; }
    return activer().then(function () { if (!carte) remplir(''); demanderVu(); }, function (e) {
      if (!carte) remplir('');
      montrerAide(esc(e.message));
    });
  }
  function proposer() {
    remplir('<b style="font-size:18px">🔔 Être prévenu sur cet appareil ?</b><span>' + esc(O.nom) + ' t\'envoie une notification seulement quand quelque chose demande ton attention. Rien de personnel ne s\'affiche sur l\'écran verrouillé.</span>' +
      boutons([['act', 'Activer', true], ['plus', 'Plus tard']]));
    sur('act', function () { lancerActivation(this); });
    sur('plus', function () { memo('plusTard', Date.now()); fermerCarte(); });
  }

  /** Au démarrage de l'appli (une fois connecté). opts : appli, nom, dossier, icone, badge, inscrire(jetonFcm, appareil, ancienFin), proposer (vrai par défaut). */
  function demarrer(opts) {
    O = opts; O.dossier = O.dossier || '/' + O.appli + '/';
    if (impossible()) return Promise.resolve({ impossible: impossible() });
    if (!O.compteur && 'clearAppBadge' in navigator) navigator.clearAppBadge().catch(function () {});   // avec le compteur rouge, c'est lui qui tient le chiffre
    if (Notification.permission === 'granted') return synchroniser(false).catch(function (e) { return { erreur: e.message }; });
    nettoyer();
    var plus = memo('plusTard');
    if (Notification.permission === 'default' && O.proposer !== false && !(plus && Date.now() - plus < 14 * 86400000)) setTimeout(proposer, 1500);
    return Promise.resolve({ permission: Notification.permission });
  }

  /** Compteur rouge, à l'ouverture et après chaque action : liste = [{ cle, titre }] des choses à faire de la personne.
      Ferme ce qui est fait et pose le chiffre ; sur Android, ne crée rien tant que l'appli est ouverte (pas de bandeau sous les yeux). */
  var compteurPret = null;
  function compteur(liste) {
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    compteurPret = compteurPret || new Promise(function (ok, ko) {
      if (window.MGRCompteur) return ok();
      var s = document.createElement('script'); s.src = SITE + '/notifications/compteur.js?v=1'; s.onload = ok; s.onerror = ko; document.head.appendChild(s);
    });
    var dossier = (O && O.dossier) || '/';
    return compteurPret.then(function () { return navigator.serviceWorker.getRegistration(dossier); }).then(function (reg) {
      return window.MGRCompteur.synchroniser(reg || null, liste, { appli: O && O.appli, icone: O && O.icone, badge: O && O.badge, creer: false });
    }).catch(function () { return null; });
  }

  window.MGRNotifs = { demarrer: demarrer, compteur: compteur, activer: activer, synchroniser: synchroniser, essaiLocal: essaiLocal, diag: diag, aide: aide, impossible: impossible, appareil: appareil,
    proposer: function () { if (O) proposer(); }, activerAvecCarte: function (b) { return lancerActivation(b); } };
})();
