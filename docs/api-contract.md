# Contrat HTTP — recherche nearest

Une API commune. Le mobile ne se connecte ni à PostgreSQL ni à Kafka.
L'API écoute sur `127.0.0.1` par défaut avec Uvicorn ; `0.0.0.0` est un choix
explicite pour un test mobile sur réseau privé. Aucun réglage du pare-feu.

## GET /health

HTTP 200 : `{"status":"ok"}`. Vérifie seulement que l'API répond, sans ouvrir
de connexion PostgreSQL/Kafka, même si `DATABASE_URL` est absent.

## GET /api/pharmacies/nearest

| Paramètre | Règle |
|---|---|
| `lat` | requis, nombre fini de -90 à 90 inclus |
| `lon` | requis, nombre fini de -180 à 180 inclus |
| `filter` | `open` (défaut) ou `24h` uniquement |

Exemple : `/api/pharmacies/nearest?lat=33.59&lon=-7.62&filter=open`.
La limite serveur est toujours **3**, non configurable par le client. Les
paramètres inconnus sont ignorés : `limit=100` ne permet pas de dépasser 3.

HTTP 200 : une liste de zéro à trois objets, triée par distance croissante.

| Champ JSON | Type | Sens |
|---|---|---|
| `id` | entier | identifiant de la pharmacie |
| `name` | texte | nom |
| `address` | texte | adresse |
| `phone` | texte ou null | téléphone, sans valeur inventée |
| `latitude` | nombre | latitude WGS84 |
| `longitude` | nombre | longitude WGS84 |
| `distance_m` | nombre | mètres à vol d'oiseau sur la sphère |
| `has_active_24h_duty` | booléen | information fournie par `v_open_now` |
| `last_status` | `open` ou null en pratique | dernière confirmation retenue par la vue |
| `last_confirmed_at` | date UTC ISO 8601 finissant par `Z`, ou null | date de cette confirmation |

La vue exclut les dernières confirmations `closed` récentes : ces pharmacies
ne sont pas retournées. La définition détaillée reste exclusivement dans
[data-contract.md](data-contract.md) et `v_open_now`.

La distance retournée **et** le classement utilisent le même opérateur PostGIS
`geography <-> geography`. Ce n'est ni une distance routière ni un temps de trajet.
En cas de distances exactement égales, l'ordre entre ex aequo n'est pas garanti.
Le filtre `24h` ajoute seulement `WHERE has_active_24h_duty` sur cette vue.

La requête partagée est dans `queries/nearest.sql`. Le CLI conserve sa distance
ellipsoïdale historique et son tri sphérique ; sa limite par défaut reste 10.
Les fragments SQL sont des constantes du code ; les valeurs sont paramétrées.
Aucune migration ou modification de schéma n'est nécessaire à cet endpoint.

## Erreurs et configuration

- Aucune pharmacie : `[]`, **HTTP 200**.
- Paramètre manquant, invalide, hors bornes, NaN ou infini : **HTTP 422**.
- Base non configurée, inaccessible ou erreur PostgreSQL : **HTTP 503**,
  `{"detail":"Service de recherche indisponible."}`. Aucun DSN, mot de passe,
  nom d'hôte, requête ou message interne dans la réponse ni les logs d'erreur.

`DATABASE_URL` est fourni par l'environnement du serveur ; aucune adresse ni
information secrète par défaut. Chaque recherche ouvre une connexion en lecture
seule et UTC (connexion : 3 secondes, requête : 5 secondes), puis la ferme.
Le délai total peut aussi dépendre de la résolution DNS et du réseau.

Valider une évolution de ce contrat en équipe, et mettre à jour ce document
dans la même pull request que les endpoints/types concernés.

## Démonstration OSM : provenance encore à décider

Le lot de données décrit dans [demo-realistic.md](demo-realistic.md) ne modifie
aucun endpoint ni champ HTTP existant. Ses gardes sont simulées ; l'API actuelle
ne les identifie pas encore dans sa réponse. Ne pas les présenter comme des
gardes vérifiées. Le futur choix oppose un réglage serveur de démo globale
(recommandé pour cette base dédiée) à une provenance dérivée en base par une
nouvelle migration. Le format HTTP, les tests et l'indication mobile seront
validés ensemble dans une étape ultérieure ; aucun champ anticipé ici.
