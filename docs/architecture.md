# Architecture commune

Référence pour les trois membres de l'équipe, à lire avant de contribuer.
Une seule API FastAPI et une seule application React Native avec Expo Router et
TypeScript servent les slices A, B et C. PostgreSQL/PostGIS et Kafka restent
gérés par le Compose existant.

## Arborescence cible

**E** : existant conservé. **Socle** : présent dans le socle commun.
**Présent** : implémenté depuis le socle, dans les étapes a et b1 de la Slice C.
**Prévu** : à créer seulement avec une fonctionnalité réelle ; ces fichiers et
dossiers ne sont pas créés à l'avance. Les responsabilités désignent des slices,
pas des personnes. « Commun, préparé par C » reste un module partagé.

```text
Pharmacy-Garden/
├── .gitignore                           E · Commun — exclusions
├── README.md                            E · Commun — installation et lancement
├── requirements.txt                     E · Commun — dépendances Python
├── docker-compose.yml                   E · Commun — PostGIS, Kafka, topics, seed
├── docs/
│   ├── saydaliya.md                      E · Commun — brief et fonctionnalités
│   ├── data-contract.md                  E · Commun — tables, vue et messages
│   ├── architecture.md                   Socle · Commun — cette référence
│   └── api-contract.md                   Présent · Commun — endpoints et JSON convenus
├── sql/01_... à 07_...                   E · Commun — SQL historiques, inchangés
│   └── prochains SQL numérotés           Prévu · Slice concernée — évolutions annoncées
├── demo/add_24h.sql, remove_24h.sql       E · Commun — démonstration contrôlée
├── queries/nearest.sql                   Présent · Commun, préparé par C — requête API/CLI
├── load/
│   ├── import_osm.py                     E · A — import des pharmacies OSM
│   ├── simulator.py                      E · A — producteur/simulateur duty-rota
│   ├── consumer.py                       E · A — consommateur duty-rota
│   ├── filters.py                        E · A — filtres CLI, commandes conservées
│   └── confirmations_consumer.py         Prévu · B — topic confirmations vers la base
├── backend/
│   ├── __init__.py                       Socle · Commun — paquet Python
│   ├── main.py                           Socle · Commun — application unique, /health
│   ├── config.py                        Présent · Commun — configuration serveur
│   ├── db.py                            Présent · Commun — connexions PostgreSQL
│   ├── kafka.py                         Prévu · Commun, préparé par B — transport Kafka
│   └── features/
│       ├── __init__.py                   Présent · Commun — paquet des fonctionnalités
│       ├── pharmacies.py                 Prévu · A — liste et filtres
│       ├── confirmations.py              Prévu · B — API et producteur confirmations
│       ├── coverage.py                   Prévu · B — calcul de couverture
│       └── nearest.py                    Présent · C — recherche des trois plus proches
├── mobile/
│   ├── .env.example                      Socle · Commun — configuration publique d'exemple
│   ├── package.json, package-lock.json   Socle · Commun — dépendances et verrouillage
│   ├── app.config.ts, tsconfig.json      Socle · Commun — Expo et TypeScript
│   ├── .env.local                       Local, ignoré — adresse API de chaque poste
│   └── src/
│       ├── app/
│       │   ├── _layout.tsx               Socle · Commun — navigation et providers
│       │   ├── index.tsx                 Présent · Commun — accueil, recherche à position fixe
│       │   ├── result.tsx                Présent · C — première fiche ; intégration B ultérieure
│       │   └── coverage.tsx              Prévu · B — écran couverture
│       ├── api/
│       │   ├── client.ts                 Socle · Commun — HTTP, EXPO_PUBLIC_API_URL
│       │   └── types.ts                  Présent · Commun, préparé par C — types des réponses API
│       ├── components/
│       │   └── PharmacyMap.tsx           Prévu · Commun, préparé par A avec C — carte
│       ├── hooks/
│       │   └── useLocation.ts            Prévu · Commun, préparé par C — position et erreurs
│       ├── features/
│       │   ├── duty/DutyFilters.tsx      Prévu · A — Open now / 24h
│       │   ├── confirmations/
│       │   │   ├── ConfirmationButtons.tsx  Prévu · B — signalements via l'API
│       │   │   └── ConfirmationAge.tsx      Prévu · B — fraîcheur du signalement
│       │   ├── coverage/CoverageMap.tsx  Prévu · B — zones de couverture
│       │   └── nearest/
│       │       ├── SearchProvider.tsx    Présent · C — session et position de démo unique
│       │       ├── useNearest.ts         Présent · C — accès à la session de recherche
│       │       ├── PharmacyCard.tsx      Présent · C — présentation du premier résultat
│       │       ├── nearest.test.cjs      Présent · C — tests Node du client et de la session
│       │       └── externalActions.ts   Prévu · C — appel, navigation et partage
│       ├── i18n.ts                       Prévu · Commun, préparé par C — langue et RTL
│       ├── locales/fr.json, ar.json      Prévu · Commun, préparé par C — traductions
│       └── theme.ts                      Prévu · Commun, préparé par C — clair/sombre
├── benchmarks/nearest.py                 Prévu · C — mesure dans une base isolée
└── tests/
    ├── test_step0.py, test_demo_24h.py    E · Commun — tests isolés existants
    ├── fixtures/osm-small.json           E · A — import OSM fictif
    ├── test_api.py                       Socle · Commun — API sans infrastructure
    ├── test_pharmacies.py                Prévu · A — filtres HTTP
    ├── test_confirmations.py             Prévu · B — messages et traitement
    ├── test_coverage.py                  Prévu · B — couverture
    ├── test_nearest.py                   Présent · C — recherche, comparaison CLI et démo
    └── nearest_environment.py            Présent · C — PostGIS jetable et garde-fous dédiés
```

Les tests mobiles sont placés près du code testé, hors de `src/app/`.
Les ressources graphiques ne sont ajoutées que lorsqu'elles sont utilisées.
Les dépendances, caches et exports générés restent ignorés par Git.

## Où ajouter un fichier

- **A** : le composant des filtres va dans
  `mobile/src/features/duty/DutyFilters.tsx`, son endpoint dans
  `backend/features/pharmacies.py`. Le simulateur et l'import restent dans `load/`.
- **B** : les boutons vont dans `mobile/src/features/confirmations/`, la réception
  HTTP et la production Kafka dans `backend/features/confirmations.py`, le
  consommateur autonome dans `load/confirmations_consumer.py`.
- **C** : la fiche va dans `mobile/src/features/nearest/PharmacyCard.tsx`, la
  recherche HTTP dans `backend/features/nearest.py`, la mesure dans `benchmarks/`.

Un écran assemble ces composants dans `mobile/src/app/`. Un élément réellement
partagé va dans `api/`, `components/`, `hooks/` ou les modules communs documentés
ci-dessus. Commencer par un module simple par fonctionnalité ; ne pas créer de
couches ou de dossiers vides pour anticiper la suite.

## Dépendances et données

- Le mobile appelle seulement l'API pour les données métier. Il ne contient
  aucun accès direct ni identifiant PostgreSQL ou Kafka.
- `backend/main.py` assemble les routeurs ; les fonctionnalités utilisent les
  modules communs de connexion et de configuration lorsqu'ils deviennent utiles.
- `load/` reste indépendant de FastAPI et exécutable avec ses commandes actuelles.
- La logique **open now reste exclusivement dans `v_open_now`**, définie par le
  contrat. Recherche, filtres et couverture utilisent cette vue. Le filtre 24h
  utilise `has_active_24h_duty`. Night est reporté ; All reste à décider en équipe.
- La requête de lecture est dans `queries/nearest.sql`, partagée par l'API et le
  CLI. `build_query()` et les commandes CLI sont conservés ; la comparaison
  avant/après se fait dans le nouveau test, sans modifier les anciens tests.
  L'API utilise la distance sphérique du tri ; le CLI conserve son affichage
  ellipsoïdal historique. Paramétrer les valeurs utilisateur ;
  choisir les clauses optionnelles uniquement parmi les filtres autorisés.
  Ce fichier n'est pas une migration et ne va pas dans `sql/`.
- Les écrans assemblent les fonctionnalités. `nearest/` et `confirmations/`
  **ne s'importent pas mutuellement**. L'écran transmet l'identifiant et relie
  les événements par callbacks ou les actions passées aux composants.
- `src/app/` contient **seulement les écrans et layouts**. Les modules communs
  n'importent pas les écrans ni les fonctionnalités.

Pour la V1, `result.tsx` lit la session de recherche mémorisée par
`SearchProvider` : au plus trois résultats et la position. b1 affiche seulement
le premier résultat avec une position fixe de démo définie une seule fois dans
le provider. L'index et le passage à la pharmacie suivante sont prévus pour la
suite, sans être implémentés maintenant. Sans session, revenir à l'accueil ;
liste vide, proposer une nouvelle recherche sans la présenter comme une erreur.
Toute nouvelle recherche efface l'ancien résultat ; un échec le laisse effacé.
La session bloque les requêtes simultanées ; l'accueil bloque aussi les doubles
ouvertures de route et utilise `navigate`. Ne pas transporter
les objets complets dans l'URL. Un signalement accepté par l'API peut encore être
en attente de traitement Kafka : B et l'écran doivent distinguer ces états.

La distance PostGIS est géographique, pas une distance routière. Ne pas inventer
de temps de trajet : un éventuel calcul routier se décide séparément.

## Fichiers partagés et pull requests

Prévenir l'équipe avant de modifier `main.py`, l'accueil, le layout, les types
API, les dépendances et leur verrouillage, les modules communs, Compose ou les
documents de référence. Faire de petites pull requests et demander une relecture.
Coordonner les mises à jour de versions pour limiter les conflits Git.

Ne pas déplacer les scripts `load/`, les tests, les SQL ou les démos sans accord :
leurs chemins sont utilisés par les commandes, les tests et leurs garde-fous.
La configuration personnelle reste dans les fichiers ignorés. Les variables
`EXPO_PUBLIC_*` sont visibles dans l'application : aucun secret dedans.

## Évolutions SQL

1. Annoncer le changement à l'équipe avant de le réaliser.
2. Convenir du prochain numéro et créer un **nouveau fichier numéroté** dans `sql/`.
3. Ne jamais modifier, déplacer ou renommer les anciens SQL.
4. Mettre à jour `docs/data-contract.md` dans la même pull request.

Le seed complet est destructif. Une migration d'une installation existante se
fait séparément, avec conservation des données ; suivre le README.

## Changer cette architecture

Discuter le changement avec l'équipe et mettre à jour ce document dans la même
pull request. Le backend contient `/health` et l'API nearest (étape a de C).
Le mobile b1 appelle nearest et affiche une première fiche à position fixe,
avec des états de chargement, résultat vide et erreurs distinctes. Aucun accès
GPS, carte, appel, navigation externe, partage, confirmation, filtre mobile,
traduction ou thème sombre n'est ajouté. Les fichiers partagés modifiés pour b1
sont le client HTTP, les types, l'accueil, le layout et la documentation.
Le mode démo de `tests/test_nearest.py` accepte un hôte/port explicite pour
l'essai téléphone sur base jetable ; les tests et leurs garde-fous sont conservés.
