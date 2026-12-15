/* Production IBC : connexion à ta base Supabase (GUIDE, étape 5).
   supabaseUrl  = Project URL
   supabaseKey  = clé publique « publishable » ou « anon » (jamais la clé secret / service_role)
   vapidPublicKey = clé publique des notifications (GUIDE, étape 8) ; vide = pas de notifications
   Tout vide = application seule sur l'appareil, sans partage. */
window.IBC_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  vapidPublicKey: ''
};
