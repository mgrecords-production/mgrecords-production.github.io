/* Réglages publics de Firebase pour les notifications des applis MGR (ce ne sont pas des secrets : ils identifient seulement le projet).
   À remplir avec la configuration de l'« appli web » Firebase du projet cerveau-mgr et la clé publique des notifications web (VAPID).
   Tant que config.apiKey est vide, aucune notification ne s'active et les applis marchent comme avant. */
self.MGR_FIREBASE = {
  config: { apiKey: '', authDomain: '', projectId: 'cerveau-mgr', storageBucket: '', messagingSenderId: '', appId: '' },
  vapid: ''
};
