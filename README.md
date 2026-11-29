# Night Pharmacy Finder

Une API FastAPI et une application mobile React Native, Expo et TypeScript pour
les trois slices. L'API propose `GET /health` et la recherche nearest de la
Slice C. Le mobile b1 recherche depuis une position fixe de démonstration et
affiche la première pharmacie ; il conserve jusqu'à trois résultats en mémoire.
Le contrôle `/health` ne vérifie ni PostgreSQL ni Kafka et ne nécessite pas Docker.

**Avant de contribuer, lire [l'architecture commune](docs/architecture.md)**,
le [brief](docs/saydaliya.md) et le [contrat de données](docs/data-contract.md).
Les fichiers prévus dans l'architecture ne doivent pas être créés à l'avance.

## Prérequis

- Python 3.12 ou plus récent ; socle vérifié avec Python 3.14.
- Node.js 22 à partir de 22.13, ou Node.js 24 à partir de 24.3, et npm.
  Node 20 ne convient pas au SDK Expo 58 retenu.
- Pour le mobile : téléphone avec Expo Go compatible SDK 58, ou émulateur Android.
- Docker Desktop/Compose seulement pour les scripts de données et les tests Step 0.

Versions mobiles : Expo SDK 58, React 19.3 et React Native 0.88.
Installation et contrôles effectués avec Node 22.23.5 et Python 3.14.
`mobile/package-lock.json` verrouille les versions installées : utiliser `npm ci`
après un clone. Les dépendances FastAPI, Uvicorn et HTTPX2 sont fixées dans
`requirements.txt` ; les deux dépendances historiques gardent leurs règles actuelles.

## Lancer le socle après un clone

Commandes PowerShell depuis la racine du dépôt. Choisir un port libre si 8000
ou le port Metro 8081 sont déjà occupés ; ne pas arrêter un service existant.

Terminal 1, environnement local et API :

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

`GET http://localhost:8000/health` doit répondre `{"status":"ok"}` avec HTTP 200.
La recherche est décrite ci-dessous. Les endpoints `/docs` et `/openapi.json`
restent désactivés.
Arrêter ce processus avec Ctrl+C.

Terminal 2, mobile :

```powershell
cd mobile
npm ci
Copy-Item .env.example .env.local
# Adapter EXPO_PUBLIC_API_URL dans .env.local avant de continuer.
npm start
```

Copier le fichier seulement lors de la première installation ; ne pas écraser
une configuration locale existante. Aucun secret dans `EXPO_PUBLIC_*` : ces
valeurs sont visibles dans l'application. `.env.local` est ignoré par Git ;
`.env.example` est partagé.

### Adresse API et Android

| Appareil | Valeur de `EXPO_PUBLIC_API_URL` |
|---|---|
| Téléphone Android | `http://<IP_LAN_DU_PC>:8000` sur le même réseau privé |
| Émulateur Android Studio standard | `http://10.0.2.2:8000` |
| Client exécuté sur le PC | `http://localhost:8000` |

`localhost` sur un téléphone désigne le téléphone. Aucune IP personnelle ne doit
être enregistrée dans Git. Si le port API change, modifier aussi `.env.local`.
Le tunnel Expo de Metro ne rend pas automatiquement l'API accessible.

L'API écoute en boucle locale par défaut. Pour un essai mobile sur réseau privé,
relancer explicitement son propre processus avec `--host 0.0.0.0` à la place de
`--host 127.0.0.1`. Aucun réglage automatique du pare-feu n'est effectué.

Sur téléphone : installer Expo Go compatible, lancer `npm start`, scanner le QR
code et appuyer sur **Trouver la pharmacie la plus proche**. Sur émulateur : installer Android Studio,
configurer le SDK et démarrer un appareil virtuel, puis lancer `npm run android`.
Attendu : une fiche indique nom, adresse, téléphone ou « non disponible », et
distance à vol d'oiseau. API arrêtée ou adresse incorrecte : un message dédié
apparaît. Le délai de la requête est limité à huit secondes.
Après changement de `EXPO_PUBLIC_API_URL` dans `.env.local`, un **rechargement
complet** d'Expo Go est requis, pas seulement Fast Refresh. Redémarrer Metro
n'est normalement pas nécessaire ; en cas de doute, Ctrl+C puis
`npm start -- --clear`, et recharger l'application. Ces valeurs sont intégrées
au bundle ; modifier la variable ne change pas un bundle déjà exporté.

Une connexion LAN peut nécessiter que le pare-feu autorise Python et Metro sur
le réseau privé ; vérifier cela manuellement avec l'équipe, sans désactiver le
pare-feu. HTTP est réservé au développement. Une future version installable doit
être configurée et testée pour sa politique HTTP/HTTPS ; ce socle ne génère aucun
projet natif ni build installable. Si Expo Go ne prend pas en charge le SDK,
utiliser un client compatible ou convenir d'un development build avec l'équipe.

Pour iOS, un téléphone peut utiliser un Expo Go compatible. Le simulateur exige
macOS et Xcode ; un build installable demande une configuration de signature Apple
et un environnement de build adapté. Aucun lancement Android/iOS n'est garanti
par le seul démarrage de Metro : il faut vérifier sur un appareil.

## Contrôles du socle

Depuis la racine :

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -p test_api.py -v
.\.venv\Scripts\python.exe -m pip check
```

Depuis `mobile/` :

```powershell
npm run typecheck
npm run check:expo
npx expo-doctor
node --test src/features/nearest/nearest.test.cjs
```

`npm run check:expo` vérifie les versions attendues par le SDK, sans les corriger.
Pour ajouter une bibliothèque native Expo, utiliser `npx expo install <paquet>`
et inclure le fichier de verrouillage dans la pull request. Un contrôle de
compatibilité réussi ne remplace pas un essai Android/iOS.

## Mobile b1 — position fixe et premier résultat

La seule position de démonstration du code mobile est définie dans
`mobile/src/features/nearest/SearchProvider.tsx` : latitude **33.59**, longitude
**-7.62**. Elle est indiquée à l'accueil et sur le résultat. Aucune permission
de géolocalisation n'est demandée. La recherche appelle exclusivement
`GET /api/pharmacies/nearest` avec `filter=open`, via le client HTTP commun.

Le provider conserve la session en mémoire et empêche les requêtes simultanées.
Chaque nouvelle recherche efface immédiatement les anciens résultats. Un échec
ne conserve aucune ancienne fiche. Une liste vide est un état normal, pas une
erreur. Le bouton Réessayer réutilise la même page et la même session. La route
`result` ouverte sans recherche en mémoire propose un retour à l'accueil.
L'accueil utilise un verrou immédiat et `router.navigate`, pas des `push` répétés.
Recharger complètement l'application efface cette session.

Le mobile distingue : URL absente, URL invalide, serveur injoignable, délai
dépassé et HTTP 503. Les tests Node exercent le client HTTP et cette session,
dont un vrai délai de huit secondes avec un serveur local. Ils n'exécutent pas
les gestes, la navigation native ni le rendu sur téléphone.

### Essai sur téléphone avec quatre pharmacies jetables

Ce protocole n'insère rien dans la base personnelle. Il réutilise le projet
protégé des tests nearest, avec PostGIS en tmpfs et quatre pharmacies fictives.
Ne pas lancer le seed du projet ni les scripts `demo/` pour cet essai.

1. Démarrer Docker Desktop. Depuis la racine, dans un terminal dédié :

   ```powershell
   .\.venv\Scripts\python.exe -B tests/test_nearest.py --demo --duration 600 --api-host 0.0.0.0 --api-port 8000
   ```

   Le lanceur démarre Uvicorn sur `0.0.0.0:8000` et définit `DATABASE_URL`
   **uniquement dans ce processus API**, vers sa base isolée. Le mot de passe
   temporaire est généré à l'exécution ; aucun identifiant personnel dans Git.
   Si 8000 est occupé, le lanceur refuse : il n'arrête aucun processus existant.
   Choisir par exemple 8001 et adapter également l'URL mobile, ou arrêter
   soi-même son ancien processus API. Les options réseau n'affectent pas les tests
   normaux et leur API demeure en boucle locale par défaut.

2. Téléphone et PC sur le même réseau privé. Depuis le navigateur du téléphone,
   ouvrir `http://<IP_LAN_DU_PC>:8000/health` : attendu `{"status":"ok"}`.
   Le pare-feu n'est pas modifié par le projet. En cas de blocage, faire vérifier
   les autorisations de Python/Metro sur le réseau privé ; ne pas le désactiver.

3. Dans `mobile/.env.local`, conserver uniquement l'adresse adaptée au poste :

   ```dotenv
   EXPO_PUBLIC_API_URL=http://<IP_LAN_DU_PC>:8000
   ```

   `DATABASE_URL` reste côté serveur, jamais dans le mobile. L'IP personnelle
   reste dans le fichier ignoré. Pour une API démarrée manuellement sur une base
   déjà prête, le terminal serveur doit définir lui-même `DATABASE_URL` comme
   indiqué dans la section API ; cela ne crée pas de données de démonstration.

4. Dans un autre terminal :

   ```powershell
   cd mobile
   npm start -- --clear
   ```

   Scanner le QR code dans Expo Go compatible SDK 58. Vérifier la position de
   démo, puis appuyer deux fois rapidement sur le bouton : une seule page résultat
   et une seule recherche doivent apparaître.

5. Attendu : **NEAREST DEMO 1**, adresse fictive, téléphone « non disponible »,
   environ **1,11 km à vol d'oiseau**. Les trois IDs conservés sont `[1,2,3]` ;
   seule la première fiche est affichée. Revenir à l'accueil et refaire une
   recherche ; vérifier qu'aucune ancienne fiche ne reste visible pendant l'attente.
   Pour le cas sans session, ouvrir à froid le lien Expo Go
   `exp://<IP_LAN_DU_PC>:8081/--/result` (adapter le port Metro indiqué par Expo).
   Le chemin `/--/result` ouvre directement la route ; le retour à l'accueil
   doit être proposé. Le schéma personnalisé de l'app ne remplace pas `exp://`
   dans Expo Go. Le démarrage à froid et ce lien restent à vérifier sur appareil.

6. À la fin des dix minutes ou avec Ctrl+C, le lanceur arrête uniquement son API
   et retire uniquement son projet de données jetable. Pour tester « API
   inaccessible », réessayer dans l'app après l'arrêt. La liste vide, le 503,
   l'URL absente et le délai sont aussi couverts par les tests automatisés ;
   leur rendu et les gestes restent à vérifier sur téléphone.

**HTTP et Expo Go :** l'application utilise `fetch` et accepte HTTP/HTTPS pour
son URL configurée. Le manifeste Android d'Expo Go consulté autorise le trafic
HTTP ; aucun plugin ni dépendance native n'est ajouté pour cela. `app.config.ts`
ne remplace pas le manifeste de l'application Expo Go installée. Le Wi-Fi, les
permissions locales et le comportement du téléphone doivent encore être testés
avec ce protocole ; un test Node ou un bundle Android ne les valide pas.
Une future version installable aura sa propre politique HTTP/HTTPS à vérifier.

Références : [variables Expo et rechargement](https://docs.expo.dev/guides/environment-variables/),
[navigation Expo Router](https://docs.expo.dev/router/basics/navigation/),
[manifeste officiel Expo Go](https://github.com/expo/expo/blob/main/template-files/android/AndroidManifest.xml).

## API nearest — Slice C, étape a

Contrat et champs JSON : [docs/api-contract.md](docs/api-contract.md).
Requête : `GET /api/pharmacies/nearest?lat=33.59&lon=-7.62&filter=open`.
Le filtre est `open` par défaut ; `24h` est également accepté. Trois résultats
au maximum, distance sphérique en mètres à vol d'oiseau, aucun temps de trajet.
L'API ne lit que `v_open_now`. Une liste vide donne HTTP 200 ; les entrées
invalides donnent 422 ; une base inaccessible ou non configurée donne 503.

Pour une base déjà prête, définir soi-même `DATABASE_URL` dans le terminal API
avant le lancement. Exemple avec les identifiants publics du développement local :

```powershell
$env:DATABASE_URL = 'postgresql://pharma:pharma@localhost:5432/pharmacy'
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Cette commande ne crée et ne réinitialise aucune donnée. L'API ouvre ses
connexions en lecture seule, avec fuseau UTC, délai de connexion de 3 secondes
et délai SQL de 5 secondes. Aucun `DATABASE_URL` par défaut dans le backend ;
`/health` continue de répondre même sans cette variable. Un fichier `.env` du
mobile ne configure pas le serveur Python.

### Compatibilité du CLI

`queries/nearest.sql` est un modèle partagé par l'API et `load/filters.py`.
Seules des expressions SQL constantes et autorisées sont insérées ; coordonnées
et limite sont liées comme paramètres psycopg.

L'API retourne la distance calculée par `geom <-> point` et utilise exactement
ce même opérateur sphérique pour le tri. Le CLI conserve son affichage historique
`ST_Distance(geom, point)` sur l'ellipsoïde, son tri `<->`, ses options et sa
limite par défaut de 10. Il peut donc afficher une distance légèrement différente
de celle de l'API pour la même pharmacie ; son propre comportement ne change pas.
Ces deux mesures ne sont pas des distances routières. Aucune règle open now
n'est recopiée dans Python ou dans le modèle de requête.

### Tests nearest et démonstration d'une minute

Docker Desktop doit être démarré. Le nouveau test crée son propre projet
`pharmacy-nearest-test-<12 caractères hex>`, sans utiliser le Compose racine.
PostGIS utilise uniquement un tmpfs, un port aléatoire sur 127.0.0.1 et un réseau
privé au projet. Aucun volume persistant, montage du dépôt ou Kafka.
Le `DATABASE_URL` hérité est ignoré ; seuls les accès à la base créée par le test
sont utilisés. Noms, labels et propriété des ressources sont vérifiés avant
l'initialisation et le nettoyage. Une collision provoque un refus.

```powershell
.\.venv\Scripts\python.exe -B tests/test_nearest.py
# Seulement les contrôles sans Docker (ne valide pas PostGIS ni la comparaison CLI) :
.\.venv\Scripts\python.exe -B tests/test_nearest.py --unit-only
```

La comparaison CLI utilise le fichier historique du socle `9e85672` et le fichier
courant, sur la même base isolée : sorties, sept colonnes, filtres, limites,
coordonnées, aide et plan EXPLAIN hors temps de mesure. Elle ne modifie pas les
anciens tests et ne contourne pas leur garde-fou `read_only`.

Démo, sans écrire dans sa base personnelle :

```powershell
.\.venv\Scripts\python.exe -B tests/test_nearest.py --demo --duration 60
```

Après l'initialisation, la démo fournit une API sur un port local libre et affiche
les deux URL à ouvrir. Ses quatre pharmacies sont uniquement dans sa base jetable :

| ID | Garde active | Téléphone | Attendu |
|---|---|---|---|
| 1 | 24 h | absent | premier résultat Open now et 24h |
| 2 | 12 h | fictif | deuxième résultat Open now |
| 3 | 12 h | absent | troisième résultat Open now |
| 4 | 24 h | fictif | hors des trois premiers Open now, deuxième en 24h |

Depuis `lat=33.59&lon=-7.62`, Open now retourne **[1, 2, 3]**, 24h **[1, 4]**.
Aucune autre garde ni confirmation n'est ajoutée dans cette démo. Ouvrir les deux
URL pendant la minute ; vérifier les distances et les champs nullables. À la fin
ou avec Ctrl+C, seuls l'API temporaire et les ressources de ce test sont retirés.
On peut relancer la commande : elle crée un nouveau projet, pas des doublons.

## Données et Step 0 existants

Ces commandes sont indépendantes du socle API/mobile. L'import, le simulateur,
le consommateur duty-rota et les filtres CLI restent à leur emplacement actuel.

### Nouvelle installation de données

À utiliser seulement pour un nouveau projet de développement, sans données à
conserver. Le nom du projet Compose et ses volumes déterminent les données utilisées.

```powershell
docker compose up -d --wait --wait-timeout 180 db kafka
docker compose run --rm kafka-init
# DESTRUCTIF : efface les tables et leurs données, puis réinitialise la base.
docker compose --profile tools run --rm seed
```

Kafka-init crée `duty-rota` et `confirmations` si absents, avec trois partitions
et une réplication de un. Le seed exécute seulement les fichiers `sql/*.sql`
dans l'ordre alphabétique, de 01 à 07 actuellement, avec arrêt sur erreur SQL.
Il n'exécute ni `demo/`, ni les futures requêtes de `queries/`.

### Installation existante : migration 06 sans seed

Avant toute opération, identifier le projet Compose existant, les conteneurs et
les volumes PostgreSQL/Kafka, puis sauvegarder les données. Conserver le même nom
de projet et les volumes associés. Si l'installation n'est pas celle reconnue
par le Compose courant, ne pas démarrer un nouveau projet en supposant retrouver
ses données ; convenir de la migration avec l'équipe.

Pour une base initialisée par 01 à 05, appliquer seulement 06, après validation :

```powershell
Get-Content -Raw sql/06_open_now_without_is_24h.sql | docker compose exec -T db psql -U pharma -d pharmacy -v ON_ERROR_STOP=1
```

Ne pas relancer cette migration si elle est déjà appliquée. Elle remplace la vue
et supprime `is_24h`, sans réinitialiser les lignes. 07 contient des exemples pour
une base neuve/réinitialisée et n'est pas une migration obligatoire de données.
Ne pas lancer le seed ni `docker compose down -v` sur une installation à conserver.
La migration n'a pas besoin de recréer Kafka. Garder ses volumes et son projet.

### Scripts et vérifications

Depuis la racine, avec le Python de l'environnement local :

```powershell
.\.venv\Scripts\python.exe load/import_osm.py --dry-run
.\.venv\Scripts\python.exe load/consumer.py
# Autre terminal, seulement sur une base de développement :
.\.venv\Scripts\python.exe load/simulator.py burst --count 5
.\.venv\Scripts\python.exe load/filters.py open --limit 100
.\.venv\Scripts\python.exe load/filters.py 24h --limit 100
```

`DATABASE_URL` vaut par défaut
`postgresql://pharma:pharma@localhost:5432/pharmacy` et `KAFKA_BOOTSTRAP`
`localhost:9092`. Adapter ces variables si les ports Compose `POSTGRES_PORT` ou
`KAFKA_PORT` changent. `GROUP_ID` distingue les groupes de consommateurs.
L'import réel peut utiliser `--file <json-local>` ; sans `--dry-run`, il écrit en base.

### Démonstration 24h : ajout et retrait explicites

Ces commandes modifient la base visée ; vérifier le projet avant de les lancer :

```powershell
Get-Content -Raw demo/add_24h.sql | docker compose exec -T db psql -U pharma -d pharmacy -v ON_ERROR_STOP=1
.\.venv\Scripts\python.exe load/filters.py open --limit 100
.\.venv\Scripts\python.exe load/filters.py 24h --limit 100
Get-Content -Raw demo/remove_24h.sql | docker compose exec -T db psql -U pharma -d pharmacy -v ON_ERROR_STOP=1
```

Les trois pharmacies `DEMO24H` portent les identifiants -24001, -24002 et -24003.
L'active de 24 h apparaît dans les deux filtres ; celle de 12 h seulement dans
Open now ; l'expirée dans aucun. Le second ajout est refusé sans changement.
Le second retrait est sans effet ; un retrait après confirmation est refusé.

### Tests Docker isolés existants

```powershell
.\.venv\Scripts\python.exe -B tests/test_step0.py
.\.venv\Scripts\python.exe -B tests/test_demo_24h.py
```

Ces scripts exigent un nouveau projet `pharmacy-step0-test-<12 caractères hex>`
et refusent les ressources partagées. **Problème connu :** le montage SQL `:z`
conservé du main n'est pas en lecture seule, alors que leur garde-fou exige
`read_only`. Les deux scripts réutilisent ce contrôle et échouent actuellement
avant la création des services. Ne pas désactiver ou contourner ce contrôle ; un arrêt
à cet endroit ne valide ni le seed, ni les filtres, ni le flux Kafka.

## Configuration minimale Expo

Le projet suit l'installation manuelle officielle d'Expo Router, sans exemples
ni écrans supplémentaires. `package.json` déclare `expo-router/entry` ;
`app.config.ts` déclare le plugin Router et le schéma de l'application ;
`tsconfig.json` active le mode strict. Expo génère au besoin `expo-env.d.ts` et
`.expo/`, ignorés par Git. Aucun `App.tsx`, `index.js`, fichier Babel/Metro
personnalisé ou ressource graphique n'est nécessaire à ce socle.

Références officielles : [installation Expo Router](https://docs.expo.dev/router/installation/),
[variables Expo](https://docs.expo.dev/guides/environment-variables/),
[premiers pas FastAPI](https://fastapi.tiangolo.com/tutorial/first-steps/).
