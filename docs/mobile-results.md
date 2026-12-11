# Résultats mobiles : textes, gardes 24 h et sélection

Une API et une application communes. Aucun changement SQL, Docker, de dépendance
ou de contrat HTTP. Les contrôles et tests historiques sont conservés.

## Lecture de la fiche

La fiche garde nom, badge éventuel, distance routière, durée « hors trafic »,
distance à vol d'oiseau, adresse, téléphone, Appeler et Naviguer. La distance
routière affiche « Calcul en cours… » jusqu'à sa réponse : la distance aérienne
ne sert jamais de valeur provisoire pour la route. La fiche reste utilisable
en cas d'échec du trajet. Les minimums de hauteur réservent de la place mais
laissent grandir les textes ; aucune troncature ni limite de grossissement.
Une adresse vide/espaces affiche « Adresse non disponible ».

Le mode démo est ici le choix explicite de la **position fixe**, pas une preuve
de provenance des données. L'avertissement du numéro 0000000000 nécessite ce
mode et ce numéro. Ne jamais lancer d'appel réel pendant un test. La future
provenance serveur des gardes simulées reste une décision de l'équipe.

## Sources et confidentialité

Les liens © OpenStreetMap, OSRM et Corriger la carte restent visibles immédiatement
sous la carte sans ouvrir une section. En bas, « Sources et confidentialité » replie uniquement le détail
ODbL et l'information : origine et pharmacie sont envoyées au serveur public
tiers OSRM, qui conserve des logs. Les attributions natives du fond de carte
restent intactes. Les cibles des liens et du dépliage mesurent au moins 48 dp.

Références officielles consultées :
[attribution OSM](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines),
[politique et confidentialité du serveur](https://routing.openstreetmap.de/about.html),
[serveur public OSRM](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server).
Le texte allemand complet de FOSSGIS était inaccessible à l'accès automatisé ;
le résumé officiel demande attribution, lien de correction, User-Agent et au
plus une requête par seconde. Cette présentation conserve les crédits visibles
plutôt que de dépendre d'un dépliage initial de l'utilisateur.

## Filtre et badge (A / commun)

`features/duty/DutyFilters.tsx` est contrôlé par l'accueil : Open now par défaut,
ou 24h. Le client transmet le paramètre existant `filter` et garde sa signature
historique (troisième argument facultatif). Le filtre est conservé aux réessais ;
un changement efface la session et attend le prochain appui de recherche.
Le badge commun `DutyBadge` reçoit uniquement `has_active_24h_duty` : une garde
active durant exactement 24 heures, jamais un attribut permanent 24 h/24.
L'API et `v_open_now` gardent seules la décision d'ouverture.

L'heure de fin n'est pas exposée. L'ajouter demanderait un choix métier sur les
gardes multiples, annonce à l'équipe, nouvelle migration numérotée, adaptation
de la vue/du contrat de données et du contrat API/types/tests. Rien de cela
n'est implémenté dans ce lot.

## Trois résultats et trajet (C / carte commune)

Les résultats gardent le classement à vol d'oiseau de l'API, au maximum trois.
La liste numérotée ne fabrique aucun résultat manquant. La sélection est une
action explicite dans la liste ; choisir l'élément déjà sélectionné est sans
effet. La fiche ne qualifie que le rang 1 de « la plus proche ».

Une seule demande de trajet est faite pour la sélection, aucune pour les autres.
La sélection est bloquée pendant le calcul et pendant le minimum d'une seconde
après un départ ; un 429 prolonge le blocage selon Retry-After. Aucun réessai de
trajet ni file d'attente automatique. « Réessayer le trajet » reste une action
explicite. AbortController et versions ignorent les anciennes réponses.

`PharmacyMap` garde ses props existantes. `compact`, `pharmacies` (id, name,
rank, latitude, longitude) et `selectedPharmacyId` sont facultatifs. Sans liste,
le comportement à une pharmacie est conservé. Avec la liste : origine et trois
repères numérotés, sélection accentuée, cadrage sur tous les points et le tracé.
La carte reste non interactive pour laisser défiler la fiche ; le choix se fait
dans la liste. Son réessai ne relance pas la recherche ou le trajet.
Ce n'est pas une carte de couverture : `CoverageScreen`, GeoJSON et `/coverage`
ne sont pas modifiés.

## Signalements et relecture (B / écran commun)

`confirmationActions.ts` pose un verrou synchrone avant le POST. Un callback
facultatif transporte seulement pharmacy_id, status et event_id après 202.
Une erreur, un retour tardif ou un nouveau résultat ne conserve pas l'état du
précédent. Le corps HTTP reste pharmacy_id/status, sans coordonnées.

L'écran relie ce callback à la session nearest : B et C ne s'importent pas.
Après `closed` accepté, la pharmacie est écartée **localement pour cette recherche**
et la suivante devient principale. Cela ne certifie pas sa fermeture en base :
202 signifie que Kafka l'a accepté. Si le prochain trajet serait trop proche
du précédent, il reste indisponible jusqu'au réessai explicite autorisé.

Au plus trois GET de relecture sont planifiés, après 800, puis 1600, puis 3200 ms
(après chaque réponse). Ils ne renvoient jamais le signalement. Les résultats
en retard qui contiennent encore une pharmacie écartée sont filtrés localement.
La sélection conservée n'entraîne pas un nouveau trajet. Après épuisement,
l'utilisateur peut rechercher à nouveau. Une recherche explicite efface les
exclusions locales et redemande la vérité du serveur. Aucun nouvel historique
de fermeture ni règle temporelle open-now n'est calculé dans le mobile.
Nouvelle recherche, filtre ou démontage annulent délais et demandes tardives.

`StatusScreen` garde son polling existant et raccorde son callback de signalement.
Une acceptation n'est pas une preuve d'écriture ; seul le consommateur écrit.

La position demeure uniquement en mémoire. Les POST trajet/signalement et leurs
erreurs n'ajoutent aucune position dans l'URL ou les logs. Le GET nearest
**historique conserve lat/lon dans l'URL**, exception validée ; conserver
`--no-access-log`. HTTP local n'est pas chiffré. Les liens Naviguer n'envoient
toujours que la destination.

## Contrôles et essai sur téléphone

Depuis `mobile/` :

```powershell
$mobileTests = @(rg --files src -g '*.test.cjs')
node --test @mobileTests
npm run typecheck
npm run check:expo
npx --no-install expo export --platform android --output-dir .expo/mobile-results-android --max-workers 2
```

Les tests Node simulent les hôtes natifs/OSRM et utilisent uniquement des fixtures
fictives ; quelques tests HTTP historiques utilisent un serveur loopback local.
Ils ne testent pas le rendu natif ni le GPS réel. Les tests ajoutés vérifient
distances, crédits, filtre/badge, moins de trois résultats, sélection et débit,
429, double appui, exclusion locale, trois relectures et réponses tardives,
cadrage, contrastes calculés et contraintes statiques de texte/taille tactile.
La couleur seule ne décrit pas la sélection : numéros et libellés l'accompagnent.
Les tuiles cartographiques ont des couleurs variables : aucun respect global
du contraste de la carte n'est déduit des seuls rapports de la palette.

Sur téléphone, avec les processus de la [démo protégée](demo-realistic.md)
déjà lancés (aucune donnée personnelle) :

L'ancien `tests/test_nearest.py --demo` crée seulement PostGIS, pas Kafka :
il ne convient pas au test des boutons de signalement. Pour ceux-ci, utiliser
la démo protégée avec ses deux consommateurs et son API, configurés ensemble.

1. API accessible sur réseau privé avec `--host 0.0.0.0`, consommateurs gardes et
   confirmations actifs. Ne pas lancer une seconde API sur le même port.
2. `mobile/.env.local` contient EXPO_PUBLIC_API_URL avec l'adresse LAN du PC et
   le port API. Aucun secret/IP personnelle dans Git. Recharger complètement
   Expo Go après changement, ou redémarrer `npm start -- --clear`.
3. Choisir la position de démo et vérifier Open now/24h, badges et état vide.
4. Observer « Calcul en cours… » puis la distance routière ; la distance aérienne
   garde sa place. Attendre la fin du calcul, choisir 2 puis 3 : carte, numéro,
   fiche et trajet doivent suivre, sans réaction à un double appui.
5. Sur une pharmacie fictive, envoyer fermée : suivante immédiate, état transmis,
   puis relecture ; ne pas lancer d'appel réel. Vérifier aussi le dernier résultat.
6. Couper le réseau : fiche et actions restent compréhensibles ; tester le repli
   de carte et son réessai, puis le réessai explicite du trajet.
7. Tester grande police, petit écran et TalkBack : défilement sans texte tronqué,
   choix numérotés, badge et liens de 48 dp. Ouvrir Sources et confidentialité.

Ces manipulations sur téléphone ne sont pas réputées exécutées par les tests.
