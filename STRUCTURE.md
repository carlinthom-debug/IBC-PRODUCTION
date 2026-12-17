# Production IBC : où se trouve quoi

L'application n'est plus un seul fichier de 4 700 lignes. Chaque fichier porte un numéro (l'ordre de chargement, qui compte) et un nom qui dit ce qu'il contient.

```
index.html                            Coquille de la page : en-tête, onglets, et liste des fichiers ci-dessous
     css/app.css                           Styles
     config.js                             Connexion Supabase (propre à ton installation, jamais dans le zip)
     js/00-version.js                      Numéro de version publié (hors de la page pour la CSP)
     js/01-etat-outils-catalogue.js          État partagé (S), outils de format et de calcul, catalogue des matières
     js/02-calculs-lot.js                    Calculs d’un lot : volumes, rendement, ALC, coûts
     js/03-stockage-synchro.js               Stockage sur l’appareil, synchro Supabase, fusion des modifications
     js/04-fragments-interface.js            Petits morceaux d’interface réutilisés partout (champs, boutons, tuiles)
     js/05-vue-brassage.js                   Vue Brassage, traçabilité des matières, fiche qualité
     js/06-vue-lots.js                       Vue Lots
     js/07-vue-planning.js                   Vue Planning
     js/08-lot-reference.js                  Le lot comme référence : liens lot ↔ planning ↔ tâches
     js/09-vue-stock.js                      Vue Stock : matières premières, bons de livraison, lecture OCR/PDF
     js/10-vue-couts-todo.js                 Vues Coûts et To-do (tâches, équipe, absences)
     js/11-navigation.js                     Navigation, adresses directes (#vue/élément), étapes du batch, messages
     js/12-vue-accueil.js                    Vue Accueil
     js/13-menu-roles-sauvegardes.js         Menu, rôles, sauvegardes automatiques
     js/14-vue-recettes.js                   Vue Recettes : couleur, formules PROD, fenêtres habituelles
     js/15-recette-stats-eau.js              Fiche recette : stats attendues, cibles auto, eau (réseau + littérature)
     js/16-consignes-mode-brasserie.js       Consignes, mode brasserie, fin de fermentation, minuteurs
     js/17-impression-qr-notifications.js    Fiche imprimable, QR codes des cuves, notifications
     js/18-cinetique-ph.js                   Cinétique par fermenteur et suivi du pH
     js/19-calendrier-deplacements.js        Calendrier type, chevauchements, glisser-déposer, IBU/couleur, dilution
     js/20-rendu.js                          Rendu général de l’écran
     js/21-interactions.js                   Clics et saisies (tous les data-act)
     js/22-exports.js                        Exports CSV et archive Excel
     js/23-recherche-sommaire.js           Contrôle Supabase au démarrage, recherche globale, sommaire de la fiche recette
     js/24-atelier.js                      Mode Atelier : vue téléphone sombre (Journée, Mesure, Cuves, Brassage)
     js/25-atelier-brassage.js             Tunnel de brassage pas à pas de l’Atelier (saisie contrôlée + chronos)
     js/26-liens-donnees.js                Cohérence des données saisies à plusieurs endroits (une source par information)
     js/27-lecture-documents.js            Lecture des bons de livraison et factures (PDF, photo) : colonnes du tableau, articles inconnus gardés, correspondances retenues, contrôle du total HT
     css/bureau.css, css/atelier.css       Styles de la refonte (Bureau calme, Atelier sombre)
     css/defilement.css                    Barres de défilement visibles, textes jamais coupés
     js/99-demarrage.js                      Lancement de l’application
     tests.html                            Vérification des formules (ouvrir /tests.html)
```

## Bibliothèques hébergées avec l'application

- `supabase.js` : supabase-js 2.120.0
- `xlsx.full.min.js` : SheetJS 0.20.3 (import et export Excel ; octets identiques à la distribution officielle cdn.sheetjs.com, empreinte SHA-384 `EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT`)
- `qrcode.js` : QR codes des cuves
- `vendor/pdfjs/` : pdf.js 6.5.438, build « legacy » (lecture des bons de livraison PDF), chargé seulement à l’usage, sans exécution de code venant du PDF
- `vendor/opencv/` : OpenCV.js 4.12 (paquet npm @techstark/opencv-js 4.12.0-release.1, Apache-2.0) et `pretraitement.js`, exécutés dans un worker : avant la lecture d’une photo, la feuille est repérée et redressée, les ombres aplanies, l’inclinaison corrigée, les petits caractères agrandis, puis l’image passe en noir et blanc adaptatif. Ce worker a sa propre CSP (`_headers`) qui autorise l’évaluation de code dont OpenCV a besoin, sans l’autoriser pour la page. Si OpenCV ne se charge pas, la lecture continue sans retraitement.
- `vendor/tesseract/` : Tesseract.js 5.1.1 (lecture des photos de bons), moteur LSTM et modèles français + anglais 4.0.0_best_int ; chargé seulement à l’usage, puis gardé pour le hors ligne. Réglages de lecture : 300 ppp, espaces conservés, seuillage Leptonica (Otsu sur l’image noir et blanc d’OpenCV ; Sauvola en 2ᵉ passage sur l’image en gris quand la confiance est sous 80 %, on garde la meilleure lecture)

Aucun script n’est chargé depuis un autre site : la politique de sécurité du contenu (CSP, dans `_headers`) l’interdit. Seules exceptions : les polices Google Fonts et la base Supabase.

## Adresses directes dans l'application

| Adresse | Ouvre |
|---|---|
| `#accueil`, `#recettes`, `#brassage`, `#lots`, `#planning`, `#stock`, `#todo`, `#couts` | l'écran |
| `#recettes/<recette>` | une fiche recette, par ex. `#recettes/happy-guinguette` |
| `#recettes/<recette>~<section>` | une section : `consignes`, `stats`, `eau`, `calendrier`, `cereales`, `houblons`, `levure`, `autres`, `estimation`, `notes` |
| `#lots/<lot>` | un lot, par ex. `#lots/I042` |
| `#brassage/<lot>` | la saisie de brassage du lot |
| `/tests.html` | la vérification des formules |

Raccourci : touche `/` ou `Ctrl+K` pour la recherche globale (recette, lot, cuve, écran).

## Bureau et Atelier

- **Bureau** (ordinateur) : barre latérale à gauche, style calme (`css/bureau.css`).
- **Atelier** (téléphone, ouvert par défaut sous 760 px de large) : vue sombre à gros boutons, écrans Journée, Mesure, Cuves, Brassage (`js/24-atelier.js`, `css/atelier.css`).
- Bascule par le bouton « Mode Atelier » dans la barre latérale et l’icône écran en haut de l’Atelier ; le choix est mémorisé sur chaque appareil.

## Règles de déploiement

- `config.js` n'est **jamais** dans le zip : il contient l'adresse et la clé publique de ta base et reste celui de ton dépôt.
- À chaque version, le numéro `?v=` des fichiers et le cache de `sw.js` changent ensemble : les appareils récupèrent la nouvelle version à l'ouverture suivante.
- Après une modification de formule, ouvre `/tests.html` : tout doit être vert.

## Tunnel de brassage (Atelier › Brassage)

Préparation (consignes, pesées) → Eau → Empâtage (chrono) → Filtration → Ébullition (chrono et ajouts de houblon) → Hop-stand (chrono) → Entonnage → Bilan. Chaque valeur est enregistrée dans le lot dès qu'on quitte le champ, contrôlée contre la consigne de la recette. Un chrono en cours reste affiché en haut de tous les écrans de l'Atelier.

## Une source par information (js/26-liens-donnees.js)

| Information | Source unique | Ailleurs |
|---|---|---|
| Cuve d'un lot | Planning | Affichée sur la fiche, l'accueil, les listes, l'Atelier, les exports ; plus demandée sur la fiche quand le lot est au planning |
| Date, nombre de batchs | Fiche du lot | Comparés au planning, écart signalé |
| Recette du lot | Catalogue des recettes | Champ avec liste des recettes ; nom inconnu signalé |
| ALC visé | Recette (copié à la création) | Écart signalé sur les lots en cours, bouton pour reprendre la valeur de la recette |
| Eau du batch | Recette | Pré-remplie à la création du batch |
| DI du lot | Saisie au brassage | Point de départ du suivi de fermentation, pas à ressaisir |
| Statut | Fiche du lot | Proposé d'après les faits (mesures, date de conditionnement) |
| Mesures de fermentation, tâches faites | Un seul enregistrement | Saisissables depuis Accueil, Lots, To-do, Planning ou Atelier : même donnée |

## Lecture des bons de livraison et factures (js/27-lecture-documents.js)

- Le PDF (texte) ou la photo (lecture optique) est découpé en lignes de cellules **avec leur position** ; une photo un peu de travers est redressée d'après la pente des lignes lues.
- L'en-tête du tableau (Désignation, Qté, Unité, Lot, DDM, PU, Montant…) est repéré, puis chaque ligne est lue colonne par colonne ; un en-tête répété sur une 2ᵉ page est reconnu ; une désignation sur deux lignes est recollée ; « Lot … DDM … » sous l'article lui est rattaché.
- Sans tableau, lecture ligne par ligne (« 2 x 5 kg », « 40 SAC », prix, lot, DDM).
- Les sacs / colis d'un article au kilo sont convertis avec la taille lue dans la désignation (« SAC 25KG »).
- Un article inconnu du catalogue n'est **jamais perdu** : il est gardé avec la désignation du fournisseur, en orange « à rapprocher ». Quand on choisit l'article du catalogue, la désignation d'origine est enregistrée avec la ligne (champ `src`) et la correspondance est réutilisée aux documents suivants (aucune écriture dans le catalogue).
- Les chiffres doivent concorder pour un rapprochement automatique (Type III ≠ Type 2, Crystal 150 ≠ Crystal 400).
- Facture : quantité × prix = montant sert à rattraper une virgule perdue à la lecture ; le total HT lu est comparé à la somme des lignes (alerte si une ligne manque).
- Date : date du document en priorité, jamais l'échéance, la commande ou une DDM. Fournisseur : un fournisseur déjà connu, sinon la raison sociale hors bloc « livré à / client » et hors Independent Beer Co.

## Robot de non-régression (outils/)

`python3 outils/robot.py ma-sauvegarde.json` (sauvegarde exportée depuis Menu ⋯) lance l’appli en local, sans réseau, avec la CSP de `_headers`, puis :
instantané des calculs (lots, recettes) et du HTML des écrans comparé à `outils/reference.json` (créée au premier passage, jamais envoyée sur GitHub),
clic sur chaque bouton de chaque écran, saisie de texte (dont du texte piège) dans chaque champ et dans la recherche, `tests.html`,
lecture de bons de livraison et factures PDF générés (`outils/documents_test.py`). Code de sortie 1 et liste des problèmes s’il en trouve.
Prérequis : `pip install playwright reportlab` puis `playwright install chromium`.

## Droits de la base

`sql/15_droits_anon.sql` : exécution des fonctions `ibc_*` / `est_membre` réservée aux comptes connectés ; TRUNCATE / TRIGGER / REFERENCES retirés aux rôles de l’API.
