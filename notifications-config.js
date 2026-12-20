/* Réglages publics de Firebase pour les notifications des applis MGR (ce ne sont pas des secrets : ils identifient seulement le projet).
   Configuration de l'« appli web » Firebase du projet cerveau-mgr et clé publique des notifications web (VAPID), données par Théo le 20/12/2026.
   Si config.apiKey est vide, aucune notification ne s'active et les applis marchent comme avant. */
self.MGR_FIREBASE = {
  config: {
    apiKey: 'AIzaSyAojtvFlofxF1H6_ww_R1w79_UBPqeT6k0',
    authDomain: 'cerveau-mgr.firebaseapp.com',
    projectId: 'cerveau-mgr',
    storageBucket: 'cerveau-mgr.firebasestorage.app',
    messagingSenderId: '410419930596',
    appId: '1:410419930596:web:e19141915c98161e0413f1'
  },
  vapid: 'BA-sV8IKHQNTsvK3sJ2VD3SKO78MtAEjIL2gsjxxZredUHTzpvNYF2wkffcwXqUzERRZ6y-PfV6mOFZfGV37Cqg'
};
