# Benchmark nearest — données entièrement fictives

Mesuré le 2026-12-01T21:26:31.792607+00:00 (UTC). Durée totale : 101.5 s, démarrage et nettoyage inclus.

## Méthode

Commande : `python -B benchmarks/nearest.py --sizes 1000 10000 100000 --seed 240024 --warmup 2 --repeats 7`.

- Graine Python fixe : **240024**. Points uniformes dans le rectangle fictif latitude 33.39..33.79, longitude -7.92..-7.32 (autour de Casablanca, y compris en mer).
- Deux scénarios : **5 % puis 50 %** des pharmacies en garde ; la moitié de ces gardes durent exactement 24 h, les autres 12 h. En plus, **20 %** ont une garde expirée ; le reste n'a aucune garde. Une seule garde par pharmacie concernée, aucune confirmation, aucun vrai téléphone.
- Gardes actives démarrées 6 h avant le chargement (fin au moins 6 h plus tard) ; gardes expirées depuis au moins 24 h. `now()` reste celui de la vraie vue, en autocommit. Fenêtre plafonnée à 600 s par paire avec/sans index ; aucune vue ni requête modifiée pour figer le temps.
- Trois positions : (('centre', 33.59, -7.62), ('nord-est', 33.72, -7.43), ('sud-ouest', 33.43, -7.84)). Deux filtres : open et 24h ; LIMIT 3, mêmes fragments que l'API.
- Requête partagée inchangée : `queries/nearest.sql`, SHA-256 `0a398d1526ac4136a09f90a08fcdd52a9288e90a6cf2daddfafe6a697b08ba5e`.
- Pour chaque position/filtre/état : 2 échauffements, 7 répétitions. Chaque répétition mesure un SELECT normal côté client, puis un EXPLAIN ANALYZE séparé côté serveur. Préparation automatique désactivée dans les deux cas.
- **Client** : temps monotone `execute + fetchall`, incluant échanges Python/Docker/PostgreSQL et planification, hors connexion, chargement, ANALYZE et affichage. **Serveur** : `Execution Time` d'EXPLAIN, hors `Planning Time`, transport et décodage Python ; instrumentation EXPLAIN incluse. Les deux mesures sont distinctes et ne doivent pas être soustraites pour déduire le coût réseau.
- **Cache chaud** : chargement et ANALYZE préalables, échauffements et répétitions ; pas de purge des caches ni redémarrage. Ordre fixe : index présent puis absent. ANALYZE sur les trois tables après chargement et après chaque DROP/CREATE du seul GiST.
- Schéma installé par l'environnement existant : SQL 01, 03, 05 et 06, sans seed 02/04/07. Données du benchmark chargées exclusivement dans un PostGIS tmpfs possédé et vérifié. Index GiST recréé à la fin de chaque scénario ; tous les autres index conservés.
- Vérifications réussies : mêmes résultats triés à égalité de distance près ; empreintes des trois tables et définitions des autres index inchangées ; nettoyage limité aux ressources possédées, ressources Docker préexistantes préservées.

## Machine et versions

```json
{
  "host": "Windows-10-10.0.19045-SP0",
  "processor": "Intel64 Family 6 Model 158 Stepping 9, GenuineIntel",
  "logical_cpus": 8,
  "python": "3.14.0",
  "docker": {
    "ServerVersion": "29.5.3",
    "NCPU": 8,
    "MemTotal": 8100933632,
    "Architecture": "x86_64",
    "OSType": "linux"
  },
  "postgresql": "PostgreSQL 16.4 (Debian 16.4-1.pgdg110+2) on x86_64-pc-linux-gnu, compiled by gcc (Debian 10.2.1-6) 10.2.1 20210110, 64-bit",
  "postgis": "POSTGIS=\"3.4.3 e365945\" [EXTENSION] PGSQL=\"160\" GEOS=\"3.9.0-CAPI-1.16.2\" PROJ=\"7.2.1 NETWORK_ENABLED=OFF URL_ENDPOINT=https://cdn.proj.org USER_WRITABLE_DIRECTORY=/var/lib/postgresql/.local/share/proj DATABASE_PATH=/usr/share/proj/proj.db\" LIBXML=\"2.9.10\" LIBJSON=\"0.15\" LIBPROTOBUF=\"1.3.3\" WAGYU=\"0.5.0 (Internal)\" TOPOLOGY",
  "settings": {
    "shared_buffers": "128MB",
    "effective_cache_size": "4GB",
    "work_mem": "4MB",
    "max_parallel_workers_per_gather": "2",
    "jit": "on"
  }
}
```

## Jeux fictifs

| Taille | Garde active | Actives 12 h | Actives 24 h | Expirées | Sans garde | Empreinte reproductible |
|---:|---:|---:|---:|---:|---:|---|
| 1000 | 5 % | 25 | 25 | 200 | 750 | `e4e40ff4266a41149bbc89853ba0fdcbe2557b48a99bdd628526a9bdfd6d0e9a` |
| 1000 | 50 % | 250 | 250 | 200 | 300 | `e1514e33289e80aa3f63f166e6213f898e5751f058092a801e10828061a5889e` |
| 10000 | 5 % | 250 | 250 | 2000 | 7500 | `9100c5f5dadfc8e682389cdbd0fa7b698505c813169509388448ba9e8a31752a` |
| 10000 | 50 % | 2500 | 2500 | 2000 | 3000 | `fb82b325d57b07bf9b0862c10a89519544d5cd0a687346a714594bb1a979b1cf` |
| 100000 | 5 % | 2500 | 2500 | 20000 | 75000 | `26343546fae21cddd7fa72a02366f0a0fd3b21c45257905ce6574c311f7e00dc` |
| 100000 | 50 % | 25000 | 25000 | 20000 | 30000 | `c534e454b69bc22582ecff80dde33886e24a8b802f92e1b0c88cba383a9a5346` |

## Mesures

Médiane / minimum / maximum ; chaque ligne garde sa position de test. « GiST exécuté » compte les EXPLAIN qui exécutent réellement `pharmacies_geom_idx`.

| Taille | Garde active | Filtre | Position fictive | GiST présent | Client méd./min/max ms | Serveur méd./min/max ms | GiST exécuté |
|---:|---:|---|---|---|---|---|---|
| 1000 | 5 % | open | centre | oui | 2.674 / 2.466 / 3.552 | 0.698 / 0.515 / 1.158 | 7/7 |
| 1000 | 5 % | open | nord-est | oui | 2.971 / 2.550 / 3.612 | 0.524 / 0.324 / 0.894 | 7/7 |
| 1000 | 5 % | open | sud-ouest | oui | 2.946 / 2.123 / 3.474 | 0.226 / 0.224 / 0.291 | 7/7 |
| 1000 | 5 % | 24h | centre | oui | 3.285 / 1.976 / 4.800 | 0.565 / 0.368 / 1.514 | 0/7 |
| 1000 | 5 % | 24h | nord-est | oui | 2.042 / 1.900 / 2.205 | 0.427 / 0.375 / 0.514 | 0/7 |
| 1000 | 5 % | 24h | sud-ouest | oui | 2.381 / 2.087 / 3.410 | 0.362 / 0.331 / 0.418 | 0/7 |
| 1000 | 5 % | open | centre | non | 3.457 / 2.493 / 6.517 | 1.081 / 0.595 / 1.672 | 0/7 |
| 1000 | 5 % | open | nord-est | non | 3.567 / 2.755 / 5.221 | 1.023 / 0.737 / 3.118 | 0/7 |
| 1000 | 5 % | open | sud-ouest | non | 2.936 / 2.360 / 4.377 | 0.989 / 0.556 / 2.166 | 0/7 |
| 1000 | 5 % | 24h | centre | non | 3.903 / 2.540 / 5.900 | 0.896 / 0.373 / 1.673 | 0/7 |
| 1000 | 5 % | 24h | nord-est | non | 2.386 / 1.982 / 2.866 | 0.399 / 0.369 / 0.816 | 0/7 |
| 1000 | 5 % | 24h | sud-ouest | non | 2.734 / 2.278 / 3.408 | 0.454 / 0.381 / 0.641 | 0/7 |
| 1000 | 50 % | open | centre | oui | 2.105 / 1.990 / 2.689 | 0.363 / 0.318 / 0.857 | 7/7 |
| 1000 | 50 % | open | nord-est | oui | 2.037 / 1.865 / 2.381 | 0.263 / 0.256 / 0.376 | 7/7 |
| 1000 | 50 % | open | sud-ouest | oui | 2.148 / 1.955 / 2.252 | 0.291 / 0.278 / 0.450 | 7/7 |
| 1000 | 50 % | 24h | centre | oui | 2.433 / 2.217 / 2.807 | 0.596 / 0.486 / 0.802 | 7/7 |
| 1000 | 50 % | 24h | nord-est | oui | 2.405 / 2.225 / 2.904 | 0.504 / 0.435 / 0.796 | 7/7 |
| 1000 | 50 % | 24h | sud-ouest | oui | 2.278 / 2.078 / 2.570 | 0.444 / 0.417 / 0.570 | 7/7 |
| 1000 | 50 % | open | centre | non | 3.779 / 3.520 / 4.370 | 2.431 / 2.286 / 2.660 | 0/7 |
| 1000 | 50 % | open | nord-est | non | 3.894 / 3.754 / 4.197 | 2.449 / 2.302 / 3.028 | 0/7 |
| 1000 | 50 % | open | sud-ouest | non | 3.769 / 3.445 / 4.377 | 2.416 / 2.199 / 3.084 | 0/7 |
| 1000 | 50 % | 24h | centre | non | 5.066 / 4.311 / 6.806 | 3.096 / 2.612 / 3.192 | 0/7 |
| 1000 | 50 % | 24h | nord-est | non | 4.945 / 4.435 / 6.140 | 3.055 / 2.652 / 3.330 | 0/7 |
| 1000 | 50 % | 24h | sud-ouest | non | 5.693 / 4.831 / 10.655 | 3.789 / 2.810 / 6.202 | 0/7 |
| 10000 | 5 % | open | centre | oui | 3.009 / 2.689 / 3.953 | 1.297 / 0.867 / 1.691 | 7/7 |
| 10000 | 5 % | open | nord-est | oui | 2.848 / 2.625 / 3.776 | 0.935 / 0.838 / 1.517 | 7/7 |
| 10000 | 5 % | open | sud-ouest | oui | 2.887 / 2.528 / 3.994 | 0.804 / 0.783 / 1.422 | 7/7 |
| 10000 | 5 % | 24h | centre | oui | 3.621 / 2.979 / 5.247 | 1.630 / 1.529 / 2.199 | 7/7 |
| 10000 | 5 % | 24h | nord-est | oui | 4.796 / 3.598 / 7.192 | 2.296 / 1.424 / 3.448 | 7/7 |
| 10000 | 5 % | 24h | sud-ouest | oui | 3.605 / 3.279 / 5.395 | 1.640 / 1.409 / 2.599 | 7/7 |
| 10000 | 5 % | open | centre | non | 12.967 / 10.245 / 15.548 | 9.622 / 7.642 / 39.863 | 0/7 |
| 10000 | 5 % | open | nord-est | non | 5.789 / 5.309 / 26.372 | 4.986 / 4.695 / 13.047 | 0/7 |
| 10000 | 5 % | open | sud-ouest | non | 5.975 / 5.205 / 6.592 | 5.361 / 4.671 / 6.507 | 0/7 |
| 10000 | 5 % | 24h | centre | non | 5.689 / 5.461 / 5.931 | 3.749 / 3.583 / 4.473 | 0/7 |
| 10000 | 5 % | 24h | nord-est | non | 5.517 / 5.023 / 6.359 | 3.556 / 3.197 / 4.357 | 0/7 |
| 10000 | 5 % | 24h | sud-ouest | non | 5.243 / 5.202 / 6.686 | 3.675 / 3.382 / 4.557 | 0/7 |
| 10000 | 50 % | open | centre | oui | 4.700 / 3.953 / 6.060 | 2.586 / 1.978 / 4.594 | 7/7 |
| 10000 | 50 % | open | nord-est | oui | 4.375 / 3.497 / 5.295 | 2.564 / 1.739 / 3.125 | 7/7 |
| 10000 | 50 % | open | sud-ouest | oui | 3.595 / 3.305 / 4.090 | 1.952 / 1.736 / 2.511 | 7/7 |
| 10000 | 50 % | 24h | centre | oui | 7.868 / 5.091 / 8.543 | 7.753 / 5.383 / 8.802 | 7/7 |
| 10000 | 50 % | 24h | nord-est | oui | 8.202 / 4.951 / 17.418 | 7.048 / 3.880 / 8.915 | 7/7 |
| 10000 | 50 % | 24h | sud-ouest | oui | 13.135 / 8.797 / 18.608 | 6.613 / 6.369 / 9.082 | 7/7 |
| 10000 | 50 % | open | centre | non | 24.248 / 20.420 / 36.122 | 26.884 / 21.267 / 43.953 | 0/7 |
| 10000 | 50 % | open | nord-est | non | 25.469 / 21.508 / 51.330 | 23.946 / 22.468 / 48.087 | 0/7 |
| 10000 | 50 % | open | sud-ouest | non | 24.273 / 21.447 / 40.169 | 23.597 / 21.911 / 38.905 | 0/7 |
| 10000 | 50 % | 24h | centre | non | 30.815 / 29.705 / 42.727 | 31.129 / 29.593 / 58.650 | 0/7 |
| 10000 | 50 % | 24h | nord-est | non | 37.790 / 28.766 / 41.006 | 40.629 / 28.278 / 83.020 | 0/7 |
| 10000 | 50 % | 24h | sud-ouest | non | 41.302 / 31.700 / 112.464 | 40.823 / 29.813 / 87.491 | 0/7 |
| 100000 | 5 % | open | centre | oui | 5.675 / 5.428 / 6.503 | 3.722 / 3.395 / 5.038 | 7/7 |
| 100000 | 5 % | open | nord-est | oui | 6.295 / 5.727 / 8.047 | 4.805 / 4.348 / 5.771 | 7/7 |
| 100000 | 5 % | open | sud-ouest | oui | 6.598 / 6.386 / 7.791 | 4.283 / 3.305 / 5.231 | 7/7 |
| 100000 | 5 % | 24h | centre | oui | 9.754 / 9.047 / 12.086 | 8.708 / 6.624 / 9.968 | 7/7 |
| 100000 | 5 % | 24h | nord-est | oui | 9.724 / 8.804 / 14.820 | 7.646 / 6.863 / 8.325 | 7/7 |
| 100000 | 5 % | 24h | sud-ouest | oui | 9.185 / 8.603 / 11.194 | 6.971 / 6.638 / 10.193 | 7/7 |
| 100000 | 5 % | open | centre | non | 59.960 / 46.998 / 107.957 | 63.170 / 49.976 / 120.862 | 0/7 |
| 100000 | 5 % | open | nord-est | non | 51.472 / 36.295 / 57.248 | 54.342 / 31.978 / 63.564 | 0/7 |
| 100000 | 5 % | open | sud-ouest | non | 32.009 / 31.221 / 55.794 | 40.843 / 31.074 / 69.821 | 0/7 |
| 100000 | 5 % | 24h | centre | non | 35.995 / 35.178 / 66.368 | 35.957 / 34.352 / 101.576 | 0/7 |
| 100000 | 5 % | 24h | nord-est | non | 39.960 / 35.647 / 62.682 | 41.072 / 33.804 / 45.160 | 0/7 |
| 100000 | 5 % | 24h | sud-ouest | non | 36.263 / 35.299 / 77.612 | 36.153 / 32.904 / 51.925 | 0/7 |
| 100000 | 50 % | open | centre | oui | 17.819 / 15.580 / 21.731 | 17.460 / 15.809 / 17.914 | 7/7 |
| 100000 | 50 % | open | nord-est | oui | 19.782 / 17.381 / 23.836 | 17.316 / 15.977 / 23.226 | 7/7 |
| 100000 | 50 % | open | sud-ouest | oui | 17.575 / 16.480 / 22.648 | 18.453 / 15.623 / 24.340 | 7/7 |
| 100000 | 50 % | 24h | centre | oui | 29.174 / 27.966 / 50.087 | 30.322 / 28.580 / 37.274 | 7/7 |
| 100000 | 50 % | 24h | nord-est | oui | 30.281 / 28.170 / 54.081 | 32.697 / 28.692 / 48.198 | 7/7 |
| 100000 | 50 % | 24h | sud-ouest | oui | 29.211 / 27.921 / 46.540 | 29.407 / 28.940 / 31.793 | 7/7 |
| 100000 | 50 % | open | centre | non | 111.035 / 92.623 / 253.551 | 129.059 / 99.092 / 190.145 | 0/7 |
| 100000 | 50 % | open | nord-est | non | 137.299 / 91.287 / 171.488 | 137.225 / 102.549 / 221.159 | 0/7 |
| 100000 | 50 % | open | sud-ouest | non | 100.309 / 90.500 / 131.901 | 109.526 / 98.345 / 119.538 | 0/7 |
| 100000 | 50 % | 24h | centre | non | 524.383 / 347.132 / 656.780 | 451.774 / 394.400 / 916.411 | 0/7 |
| 100000 | 50 % | 24h | nord-est | non | 365.989 / 353.404 / 525.391 | 452.850 / 347.786 / 650.725 | 0/7 |
| 100000 | 50 % | 24h | sud-ouest | non | 427.742 / 331.708 / 597.096 | 427.828 / 365.022 / 714.495 | 0/7 |

## Lecture des résultats et limites

- 1000 pharmacies, 5 % actives, open : médianes client regroupées 2.878 ms avec / 3.457 ms sans ; ratio sans/avec 1.20 ; GiST exécuté 21/21 fois quand présent.
- 1000 pharmacies, 5 % actives, 24h : médianes client regroupées 2.280 ms avec / 2.734 ms sans ; ratio sans/avec 1.20 ; GiST exécuté 0/21 fois quand présent.
- 10000 pharmacies, 5 % actives, open : médianes client regroupées 2.908 ms avec / 6.592 ms sans ; ratio sans/avec 2.27 ; GiST exécuté 21/21 fois quand présent.
- 10000 pharmacies, 5 % actives, 24h : médianes client regroupées 3.940 ms avec / 5.517 ms sans ; ratio sans/avec 1.40 ; GiST exécuté 21/21 fois quand présent.
- 100000 pharmacies, 5 % actives, open : médianes client regroupées 6.407 ms avec / 54.316 ms sans ; ratio sans/avec 8.48 ; GiST exécuté 21/21 fois quand présent.
- 100000 pharmacies, 5 % actives, 24h : médianes client regroupées 9.729 ms avec / 36.838 ms sans ; ratio sans/avec 3.79 ; GiST exécuté 21/21 fois quand présent.
- 1000 pharmacies, 50 % actives, open : médianes client regroupées 2.105 ms avec / 3.838 ms sans ; ratio sans/avec 1.82 ; GiST exécuté 21/21 fois quand présent.
- 1000 pharmacies, 50 % actives, 24h : médianes client regroupées 2.355 ms avec / 5.093 ms sans ; ratio sans/avec 2.16 ; GiST exécuté 21/21 fois quand présent.
- 10000 pharmacies, 50 % actives, open : médianes client regroupées 4.098 ms avec / 24.273 ms sans ; ratio sans/avec 5.92 ; GiST exécuté 21/21 fois quand présent.
- 10000 pharmacies, 50 % actives, 24h : médianes client regroupées 8.317 ms avec / 34.077 ms sans ; ratio sans/avec 4.10 ; GiST exécuté 21/21 fois quand présent.
- 100000 pharmacies, 50 % actives, open : médianes client regroupées 17.872 ms avec / 109.360 ms sans ; ratio sans/avec 6.12 ; GiST exécuté 21/21 fois quand présent.
- 100000 pharmacies, 50 % actives, 24h : médianes client regroupées 29.393 ms avec / 427.742 ms sans ; ratio sans/avec 14.55 ; GiST exécuté 21/21 fois quand présent.

La présence du GiST ne garantit pas son utilisation. `v_open_now` impose aussi les tests de garde et la dernière confirmation. Le planificateur peut sélectionner d'abord les gardes, joindre les pharmacies puis trier les distances ; un parcours KNN GiST devient alors moins utile. Un faible taux de garde peut favoriser cette stratégie ; le scénario à 50 % permet de l'observer.

Même avec un parcours GiST, la projection `has_active_24h_duty` peut ajouter un sous-plan de lecture de duty_rota. Dans les plans contenant `Seq Scan on duty_rota`, ce travail reste à effectuer ; l'index spatial ne l'accélère pas. Examiner les temps de ces sous-plans permet d'expliquer une partie du coût résiduel.

Si le gain est faible ou le GiST absent des plans, piste à discuter en équipe : étudier un index sur duty_rota adapté aux périodes de garde. L'unicité existante (pharmacy_id, starts_at) fournit déjà un index : une nouvelle proposition doit être motivée par ces plans et une mesure séparée. Aucun index supplémentaire ni migration n'est appliqué ici.

Ces données uniformes et sans confirmations ne reproduisent pas une charge réelle. Stockage tmpfs, caches chauds, statistiques échantillonnées par ANALYZE, ordre des essais, ordonnanceur, Docker Desktop et charge de la machine influencent les chiffres. Ce n'est ni un test disque à froid, ni un test de concurrence, ni un temps de réponse mobile/API. Aucun objectif chiffré du brief n'est présenté comme mesure.

## EXPLAIN (ANALYZE, BUFFERS)

Dernier EXPLAIN de chaque ligne ; tous les EXPLAIN contribuent aux statistiques serveur ci-dessus.

<details>
<summary>1000 · 5 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.30..45.32 rows=3 width=145) (actual time=0.386..0.576 rows=3 loops=1)
  Buffers: shared hit=269
  ->  Nested Loop Left Join  (cost=0.30..750.52 rows=50 width=145) (actual time=0.385..0.574 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=269
        ->  Nested Loop Semi Join  (cost=0.29..326.64 rows=50 width=112) (actual time=0.329..0.507 rows=3 loops=1)
              Buffers: shared hit=266
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.128..0.395 rows=119 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=117
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.15..0.19 rows=1 width=4) (actual time=0.001..0.001 rows=0 loops=119)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=149
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.006 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.006..0.029 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.610 ms
Execution Time: 0.698 ms
```

</details>

<details>
<summary>1000 · 5 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.30..45.32 rows=3 width=145) (actual time=0.195..0.305 rows=3 loops=1)
  Buffers: shared hit=162
  ->  Nested Loop Left Join  (cost=0.30..750.52 rows=50 width=145) (actual time=0.195..0.303 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=162
        ->  Nested Loop Semi Join  (cost=0.29..326.64 rows=50 width=112) (actual time=0.142..0.240 rows=3 loops=1)
              Buffers: shared hit=159
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.054..0.174 rows=74 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=70
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.15..0.19 rows=1 width=4) (actual time=0.001..0.001 rows=0 loops=74)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=89
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.005..0.029 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.746 ms
Execution Time: 0.360 ms
```

</details>

<details>
<summary>1000 · 5 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.30..45.32 rows=3 width=145) (actual time=0.144..0.190 rows=3 loops=1)
  Buffers: shared hit=51
  ->  Nested Loop Left Join  (cost=0.30..750.52 rows=50 width=145) (actual time=0.144..0.188 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=51
        ->  Nested Loop Semi Join  (cost=0.29..326.64 rows=50 width=112) (actual time=0.096..0.130 rows=3 loops=1)
              Buffers: shared hit=48
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.075..0.107 rows=19 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=22
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.15..0.19 rows=1 width=4) (actual time=0.001..0.001 rows=0 loops=19)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=26
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.005..0.028 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.390 ms
Execution Time: 0.226 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.324..0.327 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.323..0.326 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.289..0.290 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.090..0.279 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.077..0.170 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.039..0.046 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.007..0.028 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.002..0.002 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.026 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.027 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.437 ms
Execution Time: 0.368 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.339..0.342 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.338..0.341 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.304..0.305 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.088..0.295 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.075..0.166 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.037..0.045 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.006..0.027 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.002..0.002 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.025 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.027 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.591 ms
Execution Time: 0.385 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.317..0.320 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.317..0.319 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.269..0.271 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.086..0.248 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.074..0.159 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.037..0.044 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.006..0.027 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.002..0.002 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.025 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.005..0.039 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.482 ms
Execution Time: 0.361 ms
```

</details>

<details>
<summary>1000 · 5 % · open · centre · GiST absent</summary>

```text
Limit  (cost=57.45..82.80 rows=3 width=145) (actual time=1.131..1.137 rows=3 loops=1)
  Buffers: shared hit=26
  ->  Result  (cost=57.45..479.95 rows=50 width=145) (actual time=1.130..1.135 rows=3 loops=1)
        Buffers: shared hit=26
        ->  Sort  (cost=57.45..57.58 rows=50 width=144) (actual time=1.045..1.048 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=23
              ->  Nested Loop Left Join  (cost=8.64..56.81 rows=50 width=144) (actual time=0.159..1.011 rows=50 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=23
                    ->  Hash Semi Join  (cost=8.62..41.81 rows=50 width=112) (actual time=0.127..0.607 rows=50 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=23
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.019..0.322 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=8.00..8.00 rows=50 width=4) (actual time=0.088..0.089 rows=50 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 10kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.015..0.072 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=50)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=50)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=50)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.010..0.068 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.751 ms
Execution Time: 1.210 ms
```

</details>

<details>
<summary>1000 · 5 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=57.45..82.80 rows=3 width=145) (actual time=0.954..0.965 rows=3 loops=1)
  Buffers: shared hit=26
  ->  Result  (cost=57.45..479.95 rows=50 width=145) (actual time=0.953..0.962 rows=3 loops=1)
        Buffers: shared hit=26
        ->  Sort  (cost=57.45..57.58 rows=50 width=144) (actual time=0.842..0.849 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=23
              ->  Nested Loop Left Join  (cost=8.64..56.81 rows=50 width=144) (actual time=0.162..0.821 rows=50 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=23
                    ->  Hash Semi Join  (cost=8.62..41.81 rows=50 width=112) (actual time=0.140..0.527 rows=50 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=23
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.013..0.215 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=8.00..8.00 rows=50 width=4) (actual time=0.118..0.119 rows=50 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 10kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.010..0.105 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=50)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=50)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=50)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.018..0.086 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.688 ms
Execution Time: 1.023 ms
```

</details>

<details>
<summary>1000 · 5 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=57.45..82.80 rows=3 width=145) (actual time=0.601..0.605 rows=3 loops=1)
  Buffers: shared hit=26
  ->  Result  (cost=57.45..479.95 rows=50 width=145) (actual time=0.600..0.604 rows=3 loops=1)
        Buffers: shared hit=26
        ->  Sort  (cost=57.45..57.58 rows=50 width=144) (actual time=0.561..0.563 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=23
              ->  Nested Loop Left Join  (cost=8.64..56.81 rows=50 width=144) (actual time=0.073..0.541 rows=50 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=23
                    ->  Hash Semi Join  (cost=8.62..41.81 rows=50 width=112) (actual time=0.051..0.304 rows=50 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=23
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.009..0.180 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=8.00..8.00 rows=50 width=4) (actual time=0.034..0.035 rows=50 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 10kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.005..0.027 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=50)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=50)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=50)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.005..0.029 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.447 ms
Execution Time: 0.647 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.606..0.612 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.605..0.609 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.537..0.539 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.219..0.517 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.179..0.349 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.081..0.095 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.022..0.061 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.005..0.005 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.007..0.067 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.013..0.050 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.898 ms
Execution Time: 0.727 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.332..0.335 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.332..0.334 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.297..0.299 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.114..0.287 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.096..0.192 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.039..0.047 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.007..0.028 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.003..0.003 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.043 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.027 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.518 ms
Execution Time: 0.382 ms
```

</details>

<details>
<summary>1000 · 5 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=523.27..548.62 rows=3 width=145) (actual time=0.398..0.402 rows=3 loops=1)
  Buffers: shared hit=159
  ->  Result  (cost=523.27..734.52 rows=25 width=145) (actual time=0.397..0.400 rows=3 loops=1)
        Buffers: shared hit=159
        ->  Sort  (cost=523.27..523.33 rows=25 width=144) (actual time=0.336..0.337 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=156
              ->  Nested Loop Left Join  (cost=8.41..522.95 rows=25 width=144) (actual time=0.126..0.325 rows=25 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=156
                    ->  Nested Loop  (cost=8.40..515.45 rows=25 width=112) (actual time=0.108..0.224 rows=25 loops=1)
                          Buffers: shared hit=156
                          ->  HashAggregate  (cost=8.12..8.62 rows=50 width=4) (actual time=0.040..0.048 rows=50 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 24kB
                                Buffers: shared hit=3
                                ->  Seq Scan on duty_rota d  (cost=0.00..8.00 rows=50 width=4) (actual time=0.007..0.029 rows=50 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=3
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..10.47 rows=1 width=112) (actual time=0.003..0.003 rows=0 loops=50)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (hashed SubPlan 4)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=153
                                SubPlan 4
                                  ->  Seq Scan on duty_rota d_2  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.039 rows=25 loops=1)
                                        Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 225
                                        Buffers: shared hit=3
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..9.25 rows=1 width=4) (actual time=0.004..0.050 rows=25 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 225
                Buffers: shared hit=3
Planning:
  Buffers: shared hit=10
Planning Time: 0.485 ms
Execution Time: 0.448 ms
```

</details>

<details>
<summary>1000 · 50 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.43..29.20 rows=3 width=145) (actual time=0.286..0.310 rows=3 loops=1)
  Buffers: shared hit=28
  ->  Nested Loop Left Join  (cost=0.43..4775.76 rows=498 width=145) (actual time=0.286..0.309 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=28
        ->  Nested Loop Semi Join  (cost=0.42..489.14 rows=500 width=112) (actual time=0.106..0.118 rows=3 loops=1)
              Buffers: shared hit=21
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.095..0.103 rows=4 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=9
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.003..0.003 rows=1 loops=4)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=12
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.005..0.100 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.430 ms
Execution Time: 0.343 ms
```

</details>

<details>
<summary>1000 · 50 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.43..29.20 rows=3 width=145) (actual time=0.206..0.228 rows=3 loops=1)
  Buffers: shared hit=29
  ->  Nested Loop Left Join  (cost=0.43..4775.76 rows=498 width=145) (actual time=0.206..0.228 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=29
        ->  Nested Loop Semi Join  (cost=0.42..489.14 rows=500 width=112) (actual time=0.055..0.068 rows=3 loops=1)
              Buffers: shared hit=22
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.045..0.054 rows=5 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=8
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.002..0.002 rows=1 loops=5)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=14
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.005..0.095 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.356 ms
Execution Time: 0.261 ms
```

</details>

<details>
<summary>1000 · 50 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.43..29.20 rows=3 width=145) (actual time=0.243..0.271 rows=3 loops=1)
  Buffers: shared hit=27
  ->  Nested Loop Left Join  (cost=0.43..4775.76 rows=498 width=145) (actual time=0.242..0.270 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=27
        ->  Nested Loop Semi Join  (cost=0.42..489.14 rows=500 width=112) (actual time=0.075..0.091 rows=3 loops=1)
              Buffers: shared hit=20
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..133.64 rows=1000 width=112) (actual time=0.069..0.077 rows=4 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=8
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.003..0.003 rows=1 loops=4)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=12
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.005..0.110 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.464 ms
Execution Time: 0.304 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=0.43..130.38 rows=3 width=145) (actual time=0.419..0.450 rows=3 loops=1)
  Buffers: shared hit=36
  ->  Nested Loop Left Join  (cost=0.43..10786.20 rows=249 width=145) (actual time=0.419..0.449 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=36
        ->  Nested Loop Semi Join  (cost=0.42..8642.89 rows=250 width=112) (actual time=0.248..0.267 rows=3 loops=1)
              Buffers: shared hit=29
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..8441.14 rows=500 width=112) (actual time=0.244..0.257 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 6
                    Buffers: shared hit=20
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..24.50 rows=3 width=4) (actual time=0.007..0.098 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 450
                            Buffers: shared hit=7
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.40 rows=1 width=4) (actual time=0.003..0.003 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.003..0.096 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.442 ms
Execution Time: 0.486 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=0.43..130.38 rows=3 width=145) (actual time=0.543..0.571 rows=3 loops=1)
  Buffers: shared hit=42
  ->  Nested Loop Left Join  (cost=0.43..10786.20 rows=249 width=145) (actual time=0.542..0.569 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=42
        ->  Nested Loop Semi Join  (cost=0.42..8642.89 rows=250 width=112) (actual time=0.339..0.354 rows=3 loops=1)
              Buffers: shared hit=35
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..8441.14 rows=500 width=112) (actual time=0.333..0.342 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 13
                    Buffers: shared hit=26
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..24.50 rows=3 width=4) (actual time=0.007..0.124 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 450
                            Buffers: shared hit=7
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.40 rows=1 width=4) (actual time=0.003..0.003 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.006..0.123 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.514 ms
Execution Time: 0.611 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.43..130.38 rows=3 width=145) (actual time=0.362..0.383 rows=3 loops=1)
  Buffers: shared hit=33
  ->  Nested Loop Left Join  (cost=0.43..10786.20 rows=249 width=145) (actual time=0.362..0.381 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=33
        ->  Nested Loop Semi Join  (cost=0.42..8642.89 rows=250 width=112) (actual time=0.221..0.232 rows=3 loops=1)
              Buffers: shared hit=26
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.14..8441.14 rows=500 width=112) (actual time=0.217..0.223 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 3
                    Buffers: shared hit=17
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..24.50 rows=3 width=4) (actual time=0.007..0.097 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 450
                            Buffers: shared hit=7
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.40 rows=1 width=4) (actual time=0.002..0.002 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.004..0.089 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.401 ms
Execution Time: 0.417 ms
```

</details>

<details>
<summary>1000 · 50 % · open · centre · GiST absent</summary>

```text
Limit  (cost=221.35..247.09 rows=3 width=145) (actual time=2.393..2.397 rows=3 loops=1)
  Buffers: shared hit=34
  ->  Result  (cost=221.35..4494.19 rows=498 width=145) (actual time=2.393..2.396 rows=3 loops=1)
        Buffers: shared hit=34
        ->  Sort  (cost=221.35..222.60 rows=498 width=144) (actual time=2.248..2.250 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=27
              ->  Nested Loop Left Join  (cost=27.26..214.92 rows=498 width=144) (actual time=0.159..2.114 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=27
                    ->  Hash Semi Join  (cost=27.25..65.44 rows=500 width=112) (actual time=0.144..0.460 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=27
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.006..0.162 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=21.00..21.00 rows=500 width=4) (actual time=0.133..0.134 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.004..0.081 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.006..0.097 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.431 ms
Execution Time: 2.431 ms
```

</details>

<details>
<summary>1000 · 50 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=221.35..247.09 rows=3 width=145) (actual time=2.354..2.357 rows=3 loops=1)
  Buffers: shared hit=34
  ->  Result  (cost=221.35..4494.19 rows=498 width=145) (actual time=2.353..2.356 rows=3 loops=1)
        Buffers: shared hit=34
        ->  Sort  (cost=221.35..222.60 rows=498 width=144) (actual time=2.207..2.208 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=27
              ->  Nested Loop Left Join  (cost=27.26..214.92 rows=498 width=144) (actual time=0.155..2.087 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=27
                    ->  Hash Semi Join  (cost=27.25..65.44 rows=500 width=112) (actual time=0.141..0.478 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=27
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.005..0.168 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=21.00..21.00 rows=500 width=4) (actual time=0.132..0.133 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.004..0.080 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.007..0.099 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.410 ms
Execution Time: 2.391 ms
```

</details>

<details>
<summary>1000 · 50 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=221.35..247.09 rows=3 width=145) (actual time=3.035..3.039 rows=3 loops=1)
  Buffers: shared hit=34
  ->  Result  (cost=221.35..4494.19 rows=498 width=145) (actual time=3.034..3.038 rows=3 loops=1)
        Buffers: shared hit=34
        ->  Sort  (cost=221.35..222.60 rows=498 width=144) (actual time=2.889..2.891 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=27
              ->  Nested Loop Left Join  (cost=27.26..214.92 rows=498 width=144) (actual time=0.150..2.696 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=27
                    ->  Hash Semi Join  (cost=27.25..65.44 rows=500 width=112) (actual time=0.138..0.544 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=27
                          ->  Seq Scan on pharmacies p  (cost=0.00..30.00 rows=1000 width=112) (actual time=0.006..0.181 rows=1000 loops=1)
                                Buffers: shared hit=20
                          ->  Hash  (cost=21.00..21.00 rows=500 width=4) (actual time=0.128..0.129 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.004..0.077 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.007..0.097 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.386 ms
Execution Time: 3.084 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=4507.71..4533.45 rows=3 width=145) (actual time=2.728..2.741 rows=3 loops=1)
  Buffers: shared hit=3014
  ->  Result  (cost=4507.71..6644.13 rows=249 width=145) (actual time=2.727..2.740 rows=3 loops=1)
        Buffers: shared hit=3014
        ->  Sort  (cost=4507.71..4508.33 rows=249 width=144) (actual time=2.589..2.601 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3007
              ->  Nested Loop Left Join  (cost=22.54..4504.49 rows=249 width=144) (actual time=0.185..2.533 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3007
                    ->  Nested Loop  (cost=22.52..4429.75 rows=250 width=112) (actual time=0.172..1.640 rows=250 loops=1)
                          Buffers: shared hit=3007
                          ->  HashAggregate  (cost=22.25..27.25 rows=500 width=4) (actual time=0.152..0.229 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.006..0.079 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..8.80 rows=1 width=112) (actual time=0.003..0.003 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.005..0.092 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.506 ms
Execution Time: 2.785 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=4507.71..4533.45 rows=3 width=145) (actual time=3.279..3.283 rows=3 loops=1)
  Buffers: shared hit=3014
  ->  Result  (cost=4507.71..6644.13 rows=249 width=145) (actual time=3.278..3.282 rows=3 loops=1)
        Buffers: shared hit=3014
        ->  Sort  (cost=4507.71..4508.33 rows=249 width=144) (actual time=3.101..3.103 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3007
              ->  Nested Loop Left Join  (cost=22.54..4504.49 rows=249 width=144) (actual time=0.185..3.010 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3007
                    ->  Nested Loop  (cost=22.52..4429.75 rows=250 width=112) (actual time=0.172..1.967 rows=250 loops=1)
                          Buffers: shared hit=3007
                          ->  HashAggregate  (cost=22.25..27.25 rows=500 width=4) (actual time=0.153..0.261 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.007..0.077 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..8.80 rows=1 width=112) (actual time=0.003..0.003 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.006..0.113 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.434 ms
Execution Time: 3.330 ms
```

</details>

<details>
<summary>1000 · 50 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=4507.71..4533.45 rows=3 width=145) (actual time=3.816..3.821 rows=3 loops=1)
  Buffers: shared hit=3014
  ->  Result  (cost=4507.71..6644.13 rows=249 width=145) (actual time=3.816..3.819 rows=3 loops=1)
        Buffers: shared hit=3014
        ->  Sort  (cost=4507.71..4508.33 rows=249 width=144) (actual time=3.667..3.669 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3007
              ->  Nested Loop Left Join  (cost=22.54..4504.49 rows=249 width=144) (actual time=0.290..3.549 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3007
                    ->  Nested Loop  (cost=22.52..4429.75 rows=250 width=112) (actual time=0.273..2.328 rows=250 loops=1)
                          Buffers: shared hit=3007
                          ->  HashAggregate  (cost=22.25..27.25 rows=500 width=4) (actual time=0.237..0.334 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=7
                                ->  Seq Scan on duty_rota d  (cost=0.00..21.00 rows=500 width=4) (actual time=0.007..0.084 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 200
                                      Buffers: shared hit=7
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.28..8.80 rows=1 width=112) (actual time=0.004..0.004 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.002..0.002 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..24.50 rows=3 width=4) (actual time=0.006..0.096 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 450
                Buffers: shared hit=7
Planning:
  Buffers: shared hit=15
Planning Time: 0.519 ms
Execution Time: 3.871 ms
```

</details>

<details>
<summary>10000 · 5 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.45..52.23 rows=3 width=146) (actual time=1.064..1.624 rows=3 loops=1)
  Buffers: shared hit=222
  ->  Nested Loop Left Join  (cost=0.45..8596.26 rows=498 width=146) (actual time=1.062..1.621 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=222
        ->  Nested Loop Semi Join  (cost=0.43..4307.15 rows=500 width=113) (actual time=0.426..0.924 rows=3 loops=1)
              Buffers: shared hit=186
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.218..0.695 rows=53 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=60
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.33 rows=1 width=4) (actual time=0.004..0.004 rows=0 loops=53)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=126
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.020..0.020 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.017..0.018 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.006..0.498 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.703 ms
Execution Time: 1.691 ms
```

</details>

<details>
<summary>10000 · 5 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.45..52.23 rows=3 width=146) (actual time=0.760..0.885 rows=3 loops=1)
  Buffers: shared hit=217
  ->  Nested Loop Left Join  (cost=0.45..8596.26 rows=498 width=146) (actual time=0.759..0.883 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=217
        ->  Nested Loop Semi Join  (cost=0.43..4307.15 rows=500 width=113) (actual time=0.355..0.463 rows=3 loops=1)
              Buffers: shared hit=181
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.118..0.364 rows=54 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=60
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.33 rows=1 width=4) (actual time=0.001..0.001 rows=0 loops=54)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=121
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.023..0.024 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.023..0.023 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.008..0.280 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.818 ms
Execution Time: 0.963 ms
```

</details>

<details>
<summary>10000 · 5 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.45..52.23 rows=3 width=146) (actual time=0.450..0.753 rows=3 loops=1)
  Buffers: shared hit=305
  ->  Nested Loop Left Join  (cost=0.45..8596.26 rows=498 width=146) (actual time=0.449..0.752 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=305
        ->  Nested Loop Semi Join  (cost=0.43..4307.15 rows=500 width=113) (actual time=0.080..0.368 rows=3 loops=1)
              Buffers: shared hit=269
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.064..0.256 rows=81 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=85
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.33 rows=1 width=4) (actual time=0.001..0.001 rows=0 loops=81)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=184
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.005..0.301 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.453 ms
Execution Time: 0.792 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=0.45..1061.12 rows=3 width=146) (actual time=1.093..1.572 rows=3 loops=1)
  Buffers: shared hit=324
  ->  Nested Loop Left Join  (cost=0.45..88036.70 rows=249 width=146) (actual time=1.092..1.570 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=324
        ->  Nested Loop Semi Join  (cost=0.43..85892.15 rows=250 width=113) (actual time=0.755..1.208 rows=3 loops=1)
              Buffers: shared hit=288
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84160.15 rows=5000 width=113) (actual time=0.743..1.182 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 230
                    Buffers: shared hit=279
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..98.50 rows=2 width=4) (actual time=0.008..0.274 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 2250
                            Buffers: shared hit=36
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.006..0.006 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.008..0.009 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.005..0.264 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.555 ms
Execution Time: 1.626 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=0.45..1061.12 rows=3 width=146) (actual time=2.786..3.330 rows=3 loops=1)
  Buffers: shared hit=295
  ->  Nested Loop Left Join  (cost=0.45..88036.70 rows=249 width=146) (actual time=2.784..3.327 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=295
        ->  Nested Loop Semi Join  (cost=0.43..85892.15 rows=250 width=113) (actual time=1.583..2.093 rows=3 loops=1)
              Buffers: shared hit=259
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84160.15 rows=5000 width=113) (actual time=1.559..2.051 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 200
                    Buffers: shared hit=250
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..98.50 rows=2 width=4) (actual time=0.016..0.749 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 2250
                            Buffers: shared hit=36
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.010..0.010 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.094..0.094 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.092..0.092 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.079..0.079 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.070..0.753 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.591 ms
Execution Time: 3.448 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.45..1061.12 rows=3 width=146) (actual time=1.378..2.153 rows=3 loops=1)
  Buffers: shared hit=249
  ->  Nested Loop Left Join  (cost=0.45..88036.70 rows=249 width=146) (actual time=1.377..2.150 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=249
        ->  Nested Loop Semi Join  (cost=0.43..85892.15 rows=250 width=113) (actual time=0.804..1.537 rows=3 loops=1)
              Buffers: shared hit=213
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84160.15 rows=5000 width=113) (actual time=0.787..1.472 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 161
                    Buffers: shared hit=204
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..98.50 rows=2 width=4) (actual time=0.011..0.534 rows=250 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 2250
                            Buffers: shared hit=36
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.28..0.35 rows=1 width=4) (actual time=0.018..0.018 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.014..0.014 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.049..0.459 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.907 ms
Execution Time: 2.234 ms
```

</details>

<details>
<summary>10000 · 5 % · open · centre · GiST absent</summary>

```text
Limit  (cost=523.98..549.73 rows=3 width=146) (actual time=8.344..8.354 rows=3 loops=1)
  Buffers: shared hit=216
  ->  Result  (cost=523.98..4799.31 rows=498 width=146) (actual time=8.342..8.351 rows=3 loops=1)
        Buffers: shared hit=216
        ->  Sort  (cost=523.98..525.22 rows=498 width=145) (actual time=7.769..7.773 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=180
              ->  Nested Loop Left Join  (cost=92.26..517.54 rows=498 width=145) (actual time=0.681..7.502 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=180
                    ->  Hash Semi Join  (cost=92.25..368.06 rows=500 width=113) (actual time=0.644..4.366 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=180
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.018..2.223 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=86.00..86.00 rows=500 width=4) (actual time=0.575..0.576 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.015..0.463 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.014..0.483 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 1.035 ms
Execution Time: 8.416 ms
```

</details>

<details>
<summary>10000 · 5 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=523.98..549.73 rows=3 width=146) (actual time=4.773..4.778 rows=3 loops=1)
  Buffers: shared hit=216
  ->  Result  (cost=523.98..4799.31 rows=498 width=146) (actual time=4.772..4.777 rows=3 loops=1)
        Buffers: shared hit=216
        ->  Sort  (cost=523.98..525.22 rows=498 width=145) (actual time=4.462..4.464 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=180
              ->  Nested Loop Left Join  (cost=92.26..517.54 rows=498 width=145) (actual time=0.348..4.336 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=180
                    ->  Hash Semi Join  (cost=92.25..368.06 rows=500 width=113) (actual time=0.333..2.526 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=180
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.006..1.276 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=86.00..86.00 rows=500 width=4) (actual time=0.322..0.323 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.004..0.267 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.007..0.257 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.409 ms
Execution Time: 4.813 ms
```

</details>

<details>
<summary>10000 · 5 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=523.98..549.73 rows=3 width=146) (actual time=4.797..4.801 rows=3 loops=1)
  Buffers: shared hit=216
  ->  Result  (cost=523.98..4799.31 rows=498 width=146) (actual time=4.797..4.800 rows=3 loops=1)
        Buffers: shared hit=216
        ->  Sort  (cost=523.98..525.22 rows=498 width=145) (actual time=4.497..4.499 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=180
              ->  Nested Loop Left Join  (cost=92.26..517.54 rows=498 width=145) (actual time=0.312..4.376 rows=500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=180
                    ->  Hash Semi Join  (cost=92.25..368.06 rows=500 width=113) (actual time=0.297..2.547 rows=500 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=180
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.006..1.312 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=86.00..86.00 rows=500 width=4) (actual time=0.286..0.287 rows=500 loops=1)
                                Buckets: 1024  Batches: 1  Memory Usage: 26kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.004..0.232 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.006..0.244 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.393 ms
Execution Time: 4.835 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=4974.89..5000.65 rows=3 width=146) (actual time=3.683..3.686 rows=3 loops=1)
  Buffers: shared hit=3072
  ->  Result  (cost=4974.89..7112.56 rows=249 width=146) (actual time=3.682..3.684 rows=3 loops=1)
        Buffers: shared hit=3072
        ->  Sort  (cost=4974.89..4975.52 rows=249 width=145) (actual time=3.400..3.401 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3036
              ->  Nested Loop Left Join  (cost=87.55..4971.68 rows=249 width=145) (actual time=0.548..3.330 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3036
                    ->  Nested Loop  (cost=87.53..4896.94 rows=250 width=113) (actual time=0.530..2.361 rows=250 loops=1)
                          Buffers: shared hit=3036
                          ->  HashAggregate  (cost=87.25..92.25 rows=500 width=4) (actual time=0.517..0.597 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.021..0.392 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..10.01 rows=1 width=113) (actual time=0.003..0.003 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.004..0.230 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.777 ms
Execution Time: 3.790 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=4974.89..5000.65 rows=3 width=146) (actual time=3.490..3.493 rows=3 loops=1)
  Buffers: shared hit=3072
  ->  Result  (cost=4974.89..7112.56 rows=249 width=146) (actual time=3.489..3.492 rows=3 loops=1)
        Buffers: shared hit=3072
        ->  Sort  (cost=4974.89..4975.52 rows=249 width=145) (actual time=3.199..3.200 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3036
              ->  Nested Loop Left Join  (cost=87.55..4971.68 rows=249 width=145) (actual time=0.375..3.129 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3036
                    ->  Nested Loop  (cost=87.53..4896.94 rows=250 width=113) (actual time=0.361..2.223 rows=250 loops=1)
                          Buffers: shared hit=3036
                          ->  HashAggregate  (cost=87.25..92.25 rows=500 width=4) (actual time=0.350..0.432 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.006..0.270 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..10.01 rows=1 width=113) (actual time=0.003..0.003 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.005..0.237 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.452 ms
Execution Time: 3.556 ms
```

</details>

<details>
<summary>10000 · 5 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=4974.89..5000.65 rows=3 width=146) (actual time=3.739..3.743 rows=3 loops=1)
  Buffers: shared hit=3072
  ->  Result  (cost=4974.89..7112.56 rows=249 width=146) (actual time=3.738..3.741 rows=3 loops=1)
        Buffers: shared hit=3072
        ->  Sort  (cost=4974.89..4975.52 rows=249 width=145) (actual time=3.420..3.422 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=3036
              ->  Nested Loop Left Join  (cost=87.55..4971.68 rows=249 width=145) (actual time=0.328..3.348 rows=250 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=3036
                    ->  Nested Loop  (cost=87.53..4896.94 rows=250 width=113) (actual time=0.314..2.260 rows=250 loops=1)
                          Buffers: shared hit=3036
                          ->  HashAggregate  (cost=87.25..92.25 rows=500 width=4) (actual time=0.304..0.398 rows=500 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 73kB
                                Buffers: shared hit=36
                                ->  Seq Scan on duty_rota d  (cost=0.00..86.00 rows=500 width=4) (actual time=0.006..0.224 rows=500 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=36
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..10.01 rows=1 width=113) (actual time=0.003..0.003 rows=0 loops=500)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=3000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.28..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=500)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=1500
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=250)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=250)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=250)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..98.50 rows=2 width=4) (actual time=0.006..0.250 rows=250 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 2250
                Buffers: shared hit=36
Planning:
  Buffers: shared hit=15
Planning Time: 0.401 ms
Execution Time: 3.787 ms
```

</details>

<details>
<summary>10000 · 50 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.45..29.06 rows=3 width=146) (actual time=4.399..4.498 rows=3 loops=1)
  Buffers: shared hit=95
  ->  Nested Loop Left Join  (cost=0.45..47449.78 rows=4975 width=146) (actual time=4.397..4.495 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=95
        ->  Nested Loop Semi Join  (cost=0.44..4589.15 rows=5000 width=113) (actual time=0.157..0.214 rows=3 loops=1)
              Buffers: shared hit=23
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.140..0.168 rows=5 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=9
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.35 rows=1 width=4) (actual time=0.007..0.007 rows=1 loops=5)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=14
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.006..3.201 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.808 ms
Execution Time: 4.594 ms
```

</details>

<details>
<summary>10000 · 50 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.45..29.06 rows=3 width=146) (actual time=1.619..1.839 rows=3 loops=1)
  Buffers: shared hit=105
  ->  Nested Loop Left Join  (cost=0.45..47449.78 rows=4975 width=146) (actual time=1.618..1.837 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=105
        ->  Nested Loop Semi Join  (cost=0.44..4589.15 rows=5000 width=113) (actual time=0.117..0.314 rows=3 loops=1)
              Buffers: shared hit=33
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.108..0.281 rows=8 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=13
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.35 rows=1 width=4) (actual time=0.003..0.003 rows=0 loops=8)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=20
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.007..0.007 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.006 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.005..1.063 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.464 ms
Execution Time: 1.880 ms
```

</details>

<details>
<summary>10000 · 50 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.45..29.06 rows=3 width=146) (actual time=1.706..1.773 rows=3 loops=1)
  Buffers: shared hit=92
  ->  Nested Loop Left Join  (cost=0.45..47449.78 rows=4975 width=146) (actual time=1.705..1.772 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=92
        ->  Nested Loop Semi Join  (cost=0.44..4589.15 rows=5000 width=113) (actual time=0.128..0.177 rows=3 loops=1)
              Buffers: shared hit=20
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..1035.15 rows=10000 width=113) (actual time=0.113..0.153 rows=4 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=8
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.35 rows=1 width=4) (actual time=0.005..0.005 rows=1 loops=4)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=12
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.007 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.006 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.005..1.095 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.495 ms
Execution Time: 1.815 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=0.45..130.19 rows=3 width=146) (actual time=5.184..5.256 rows=3 loops=1)
  Buffers: shared hit=163
  ->  Nested Loop Left Join  (cost=0.45..107598.75 rows=2488 width=146) (actual time=5.182..5.253 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=163
        ->  Nested Loop Semi Join  (cost=0.44..86164.15 rows=2500 width=113) (actual time=2.581..2.619 rows=3 loops=1)
              Buffers: shared hit=91
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84185.15 rows=5000 width=113) (actual time=2.565..2.583 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 3
                    Buffers: shared hit=82
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..247.00 rows=25 width=4) (actual time=0.012..1.659 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 4500
                            Buffers: shared hit=72
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.39 rows=1 width=4) (actual time=0.009..0.009 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.013..0.013 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.008..1.845 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 1.153 ms
Execution Time: 5.383 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=0.45..130.19 rows=3 width=146) (actual time=7.089..7.552 rows=3 loops=1)
  Buffers: shared hit=170
  ->  Nested Loop Left Join  (cost=0.45..107598.75 rows=2488 width=146) (actual time=7.086..7.547 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=170
        ->  Nested Loop Semi Join  (cost=0.44..86164.15 rows=2500 width=113) (actual time=3.947..4.339 rows=3 loops=1)
              Buffers: shared hit=98
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84185.15 rows=5000 width=113) (actual time=3.911..4.205 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 9
                    Buffers: shared hit=89
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..247.00 rows=25 width=4) (actual time=0.028..2.762 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 4500
                            Buffers: shared hit=72
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.39 rows=1 width=4) (actual time=0.021..0.021 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.024..0.025 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.022..0.022 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.013..2.187 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.994 ms
Execution Time: 7.669 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.45..130.19 rows=3 width=146) (actual time=6.140..6.383 rows=3 loops=1)
  Buffers: shared hit=166
  ->  Nested Loop Left Join  (cost=0.45..107598.75 rows=2488 width=146) (actual time=6.137..6.379 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=166
        ->  Nested Loop Semi Join  (cost=0.44..86164.15 rows=2500 width=113) (actual time=3.288..3.486 rows=3 loops=1)
              Buffers: shared hit=94
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.15..84185.15 rows=5000 width=113) (actual time=3.198..3.371 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 6
                    Buffers: shared hit=85
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..247.00 rows=25 width=4) (actual time=0.015..2.137 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 4500
                            Buffers: shared hit=72
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.39 rows=1 width=4) (actual time=0.034..0.034 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.014..0.015 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.013..0.013 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.008..2.021 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 1.010 ms
Execution Time: 6.472 ms
```

</details>

<details>
<summary>10000 · 50 % · open · centre · GiST absent</summary>

```text
Limit  (cost=2158.18..2183.94 rows=3 width=146) (actual time=26.825..26.836 rows=3 loops=1)
  Buffers: shared hit=288
  ->  Result  (cost=2158.18..44880.99 rows=4975 width=146) (actual time=26.824..26.833 rows=3 loops=1)
        Buffers: shared hit=288
        ->  Sort  (cost=2158.18..2170.61 rows=4975 width=145) (actual time=24.066..24.072 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=216
              ->  Nested Loop Left Join  (cost=274.51..2093.88 rows=4975 width=145) (actual time=1.582..22.719 rows=5000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=216
                    ->  Hash Semi Join  (cost=274.50..600.38 rows=5000 width=113) (actual time=1.554..5.441 rows=5000 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=216
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.007..1.699 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=212.00..212.00 rows=5000 width=4) (actual time=1.538..1.539 rows=5000 loops=1)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.005..0.967 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=5000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.009..2.106 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.436 ms
Execution Time: 26.884 ms
```

</details>

<details>
<summary>10000 · 50 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=2158.18..2183.94 rows=3 width=146) (actual time=22.915..22.922 rows=3 loops=1)
  Buffers: shared hit=288
  ->  Result  (cost=2158.18..44880.99 rows=4975 width=146) (actual time=22.914..22.920 rows=3 loops=1)
        Buffers: shared hit=288
        ->  Sort  (cost=2158.18..2170.61 rows=4975 width=145) (actual time=21.513..21.517 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=216
              ->  Nested Loop Left Join  (cost=274.51..2093.88 rows=4975 width=145) (actual time=1.516..20.287 rows=5000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=216
                    ->  Hash Semi Join  (cost=274.50..600.38 rows=5000 width=113) (actual time=1.493..4.963 rows=5000 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=216
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.007..1.506 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=212.00..212.00 rows=5000 width=4) (actual time=1.479..1.480 rows=5000 loops=1)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.019..0.927 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=5000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.009..0.990 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.395 ms
Execution Time: 22.970 ms
```

</details>

<details>
<summary>10000 · 50 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=2158.18..2183.94 rows=3 width=146) (actual time=23.532..23.537 rows=3 loops=1)
  Buffers: shared hit=288
  ->  Result  (cost=2158.18..44880.99 rows=4975 width=146) (actual time=23.531..23.535 rows=3 loops=1)
        Buffers: shared hit=288
        ->  Sort  (cost=2158.18..2170.61 rows=4975 width=145) (actual time=22.067..22.069 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=216
              ->  Nested Loop Left Join  (cost=274.51..2093.88 rows=4975 width=145) (actual time=2.496..20.788 rows=5000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=216
                    ->  Hash Semi Join  (cost=274.50..600.38 rows=5000 width=113) (actual time=2.460..5.775 rows=5000 loops=1)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=216
                          ->  Seq Scan on pharmacies p  (cost=0.00..244.00 rows=10000 width=113) (actual time=0.011..1.446 rows=10000 loops=1)
                                Buffers: shared hit=144
                          ->  Hash  (cost=212.00..212.00 rows=5000 width=4) (actual time=2.437..2.438 rows=5000 loops=1)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.007..1.467 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=5000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=5000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.008..1.026 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.599 ms
Execution Time: 23.597 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=44862.04..44887.80 rows=3 width=146) (actual time=30.042..30.047 rows=3 loops=1)
  Buffers: shared hit=30144
  ->  Result  (cost=44862.04..66227.74 rows=2488 width=146) (actual time=30.041..30.046 rows=3 loops=1)
        Buffers: shared hit=30144
        ->  Sort  (cost=44862.04..44868.26 rows=2488 width=145) (actual time=28.538..28.541 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30072
              ->  Nested Loop Left Join  (cost=224.80..44829.88 rows=2488 width=145) (actual time=1.589..27.915 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30072
                    ->  Nested Loop  (cost=224.78..44083.00 rows=2500 width=113) (actual time=1.572..18.920 rows=2500 loops=1)
                          Buffers: shared hit=30072
                          ->  HashAggregate  (cost=224.50..274.50 rows=5000 width=4) (actual time=1.555..2.539 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.007..0.777 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.76 rows=1 width=113) (actual time=0.003..0.003 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.31 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.008..1.073 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.426 ms
Execution Time: 30.105 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=44862.04..44887.80 rows=3 width=146) (actual time=82.926..82.938 rows=3 loops=1)
  Buffers: shared hit=30144
  ->  Result  (cost=44862.04..66227.74 rows=2488 width=146) (actual time=82.925..82.935 rows=3 loops=1)
        Buffers: shared hit=30144
        ->  Sort  (cost=44862.04..44868.26 rows=2488 width=145) (actual time=78.791..78.797 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30072
              ->  Nested Loop Left Join  (cost=224.80..44829.88 rows=2488 width=145) (actual time=3.801..76.836 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30072
                    ->  Nested Loop  (cost=224.78..44083.00 rows=2500 width=113) (actual time=3.754..53.396 rows=2500 loops=1)
                          Buffers: shared hit=30072
                          ->  HashAggregate  (cost=224.50..274.50 rows=5000 width=4) (actual time=3.702..6.450 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.010..1.977 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.76 rows=1 width=113) (actual time=0.009..0.009 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.31 rows=1 width=0) (actual time=0.004..0.004 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.005..0.005 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.004..0.004 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.065..2.907 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 1.105 ms
Execution Time: 83.020 ms
```

</details>

<details>
<summary>10000 · 50 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=44862.04..44887.80 rows=3 width=146) (actual time=40.732..40.741 rows=3 loops=1)
  Buffers: shared hit=30144
  ->  Result  (cost=44862.04..66227.74 rows=2488 width=146) (actual time=40.730..40.739 rows=3 loops=1)
        Buffers: shared hit=30144
        ->  Sort  (cost=44862.04..44868.26 rows=2488 width=145) (actual time=39.206..39.209 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30072
              ->  Nested Loop Left Join  (cost=224.80..44829.88 rows=2488 width=145) (actual time=2.594..38.279 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30072
                    ->  Nested Loop  (cost=224.78..44083.00 rows=2500 width=113) (actual time=2.569..26.053 rows=2500 loops=1)
                          Buffers: shared hit=30072
                          ->  HashAggregate  (cost=224.50..274.50 rows=5000 width=4) (actual time=2.524..3.771 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=72
                                ->  Seq Scan on duty_rota d  (cost=0.00..212.00 rows=5000 width=4) (actual time=0.008..1.233 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 2000
                                      Buffers: shared hit=72
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.76 rows=1 width=113) (actual time=0.004..0.004 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.31 rows=1 width=0) (actual time=0.002..0.002 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..247.00 rows=25 width=4) (actual time=0.006..1.070 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 4500
                Buffers: shared hit=72
Planning:
  Buffers: shared hit=15
Planning Time: 0.719 ms
Execution Time: 40.823 ms
```

</details>

<details>
<summary>100000 · 5 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.58..52.62 rows=3 width=147) (actual time=4.026..4.174 rows=3 loops=1)
  Buffers: shared hit=358
  ->  Nested Loop Left Join  (cost=0.58..86289.78 rows=4975 width=147) (actual time=4.024..4.172 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=358
        ->  Nested Loop Semi Join  (cost=0.57..43404.28 rows=5000 width=114) (actual time=0.384..0.510 rows=3 loops=1)
              Buffers: shared hit=94
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10406.28 rows=100000 width=114) (actual time=0.274..0.437 rows=25 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=36
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.33 rows=1 width=4) (actual time=0.002..0.002 rows=0 loops=25)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=58
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.008..0.008 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.007..0.007 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.006..3.117 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.573 ms
Execution Time: 4.214 ms
```

</details>

<details>
<summary>100000 · 5 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.58..52.62 rows=3 width=147) (actual time=4.659..4.890 rows=3 loops=1)
  Buffers: shared hit=635
  ->  Nested Loop Left Join  (cost=0.58..86289.78 rows=4975 width=147) (actual time=4.658..4.887 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=635
        ->  Nested Loop Semi Join  (cost=0.57..43404.28 rows=5000 width=114) (actual time=0.936..1.094 rows=3 loops=1)
              Buffers: shared hit=371
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10406.28 rows=100000 width=114) (actual time=0.149..0.609 rows=113 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=122
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.33 rows=1 width=4) (actual time=0.004..0.004 rows=0 loops=113)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=249
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.013..0.014 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.009..3.188 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.502 ms
Execution Time: 4.933 ms
```

</details>

<details>
<summary>100000 · 5 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.58..52.62 rows=3 width=147) (actual time=3.112..3.267 rows=3 loops=1)
  Buffers: shared hit=357
  ->  Nested Loop Left Join  (cost=0.58..86289.78 rows=4975 width=147) (actual time=3.111..3.266 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=357
        ->  Nested Loop Semi Join  (cost=0.57..43404.28 rows=5000 width=114) (actual time=0.150..0.283 rows=3 loops=1)
              Buffers: shared hit=93
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10406.28 rows=100000 width=114) (actual time=0.092..0.163 rows=26 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=32
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.33 rows=1 width=4) (actual time=0.004..0.004 rows=0 loops=26)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=61
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.007..0.007 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.006 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.005..2.496 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.456 ms
Execution Time: 3.305 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=0.58..1062.97 rows=3 width=147) (actual time=9.819..9.923 rows=3 loops=1)
  Buffers: shared hit=583
  ->  Nested Loop Left Join  (cost=0.58..881076.32 rows=2488 width=147) (actual time=9.818..9.922 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=583
        ->  Nested Loop Semi Join  (cost=0.57..859629.28 rows=2500 width=114) (actual time=6.157..6.241 rows=3 loops=1)
              Buffers: shared hit=319
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842406.28 rows=50000 width=114) (actual time=6.142..6.214 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 32
                    Buffers: shared hit=310
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..889.00 rows=25 width=4) (actual time=0.007..4.739 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 22500
                            Buffers: shared hit=264
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.34 rows=1 width=4) (actual time=0.006..0.006 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.015..0.015 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.014..0.014 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.006..3.006 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.674 ms
Execution Time: 9.968 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=0.58..1062.97 rows=3 width=147) (actual time=6.393..6.804 rows=3 loops=1)
  Buffers: shared hit=754
  ->  Nested Loop Left Join  (cost=0.58..881076.32 rows=2488 width=147) (actual time=6.393..6.803 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=754
        ->  Nested Loop Semi Join  (cost=0.57..859629.28 rows=2500 width=114) (actual time=3.431..3.824 rows=3 loops=1)
              Buffers: shared hit=490
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842406.28 rows=50000 width=114) (actual time=3.422..3.804 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 197
                    Buffers: shared hit=481
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..889.00 rows=25 width=4) (actual time=0.008..2.550 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 22500
                            Buffers: shared hit=264
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.34 rows=1 width=4) (actual time=0.005..0.005 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.007..0.007 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.006..0.006 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.005..2.482 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.655 ms
Execution Time: 6.863 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.58..1062.97 rows=3 width=147) (actual time=7.300..7.567 rows=3 loops=1)
  Buffers: shared hit=617
  ->  Nested Loop Left Join  (cost=0.58..881076.32 rows=2488 width=147) (actual time=7.299..7.565 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=617
        ->  Nested Loop Semi Join  (cost=0.57..859629.28 rows=2500 width=114) (actual time=3.674..3.917 rows=3 loops=1)
              Buffers: shared hit=353
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842406.28 rows=50000 width=114) (actual time=3.657..3.887 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 68
                    Buffers: shared hit=344
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..889.00 rows=25 width=4) (actual time=0.007..3.004 rows=2500 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 22500
                            Buffers: shared hit=264
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.34 rows=1 width=4) (actual time=0.008..0.008 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.009..0.009 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.021..3.038 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.458 ms
Execution Time: 7.610 ms
```

</details>

<details>
<summary>100000 · 5 % · open · centre · GiST absent</summary>

```text
Limit  (cost=4131.32..4157.53 rows=3 width=147) (actual time=82.342..93.244 rows=3 loops=1)
  Buffers: shared hit=2590
  ->  Nested Loop Left Join  (cost=4131.32..47586.66 rows=4975 width=147) (actual time=82.340..93.240 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=2590
        ->  Gather Merge  (cost=4131.31..4701.16 rows=5000 width=114) (actual time=73.462..84.300 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=2326
              ->  Sort  (cost=3131.30..3138.65 rows=2941 width=114) (actual time=59.542..59.577 rows=294 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
                    Sort Method: quicksort  Memory: 656kB
                    Buffers: shared hit=2326
                    Worker 0:  Sort Method: quicksort  Memory: 108kB
                    ->  Hash Semi Join  (cost=826.50..2961.87 rows=2941 width=114) (actual time=20.844..57.026 rows=2500 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=2289
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.016..16.982 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=764.00..764.00 rows=5000 width=4) (actual time=9.369..9.370 rows=5000 loops=2)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=528
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.029..6.859 rows=5000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=528
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.020..0.021 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.018..0.019 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.004..0.005 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.042..7.340 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.926 ms
Execution Time: 93.400 ms
```

</details>

<details>
<summary>100000 · 5 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=4131.32..4157.53 rows=3 width=147) (actual time=44.257..44.376 rows=3 loops=1)
  Buffers: shared hit=2590
  ->  Nested Loop Left Join  (cost=4131.32..47586.66 rows=4975 width=147) (actual time=44.256..44.373 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=2590
        ->  Gather Merge  (cost=4131.31..4701.16 rows=5000 width=114) (actual time=40.418..40.508 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=2326
              ->  Sort  (cost=3131.30..3138.65 rows=2941 width=114) (actual time=30.133..30.151 rows=242 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
                    Sort Method: quicksort  Memory: 687kB
                    Buffers: shared hit=2326
                    Worker 0:  Sort Method: quicksort  Memory: 77kB
                    ->  Hash Semi Join  (cost=826.50..2961.87 rows=2941 width=114) (actual time=10.386..28.866 rows=2500 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=2289
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.016..9.346 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=764.00..764.00 rows=5000 width=4) (actual time=4.588..4.589 rows=5000 loops=2)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=528
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.025..3.534 rows=5000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=528
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.011..0.011 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.010..3.255 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.711 ms
Execution Time: 44.433 ms
```

</details>

<details>
<summary>100000 · 5 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=4131.32..4157.53 rows=3 width=147) (actual time=40.461..40.798 rows=3 loops=1)
  Buffers: shared hit=2597
  ->  Nested Loop Left Join  (cost=4131.32..47586.66 rows=4975 width=147) (actual time=40.460..40.795 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=2597
        ->  Gather Merge  (cost=4131.31..4701.16 rows=5000 width=114) (actual time=37.206..37.515 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=2333
              ->  Sort  (cost=3131.30..3138.65 rows=2941 width=114) (actual time=28.189..28.203 rows=212 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
                    Sort Method: quicksort  Memory: 693kB
                    Buffers: shared hit=2333
                    Worker 0:  Sort Method: quicksort  Memory: 71kB
                    ->  Hash Semi Join  (cost=826.50..2961.87 rows=2941 width=114) (actual time=9.219..26.995 rows=2500 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=2296
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.009..9.122 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=764.00..764.00 rows=5000 width=4) (actual time=3.287..3.288 rows=5000 loops=2)
                                Buckets: 8192  Batches: 1  Memory Usage: 240kB
                                Buffers: shared hit=528
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.015..2.564 rows=5000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=528
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.009..0.009 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.008..2.719 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.475 ms
Execution Time: 40.843 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=49326.88..49352.66 rows=3 width=147) (actual time=35.666..35.691 rows=3 loops=1)
  Buffers: shared hit=30528
  ->  Result  (cost=49326.88..70705.02 rows=2488 width=147) (actual time=35.665..35.689 rows=3 loops=1)
        Buffers: shared hit=30528
        ->  Sort  (cost=49326.88..49333.10 rows=2488 width=146) (actual time=32.545..32.568 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30264
              ->  Nested Loop Left Join  (cost=776.81..49294.73 rows=2488 width=146) (actual time=3.351..31.883 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30264
                    ->  Nested Loop  (cost=776.79..48547.85 rows=2500 width=114) (actual time=3.333..23.278 rows=2500 loops=1)
                          Buffers: shared hit=30264
                          ->  HashAggregate  (cost=776.50..826.50 rows=5000 width=4) (actual time=3.301..4.344 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=264
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.006..2.474 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=264
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..9.94 rows=1 width=114) (actual time=0.003..0.003 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.32 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.193..2.617 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.596 ms
Execution Time: 35.748 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=49326.88..49352.66 rows=3 width=147) (actual time=38.795..38.799 rows=3 loops=1)
  Buffers: shared hit=30528
  ->  Result  (cost=49326.88..70705.02 rows=2488 width=147) (actual time=38.794..38.798 rows=3 loops=1)
        Buffers: shared hit=30528
        ->  Sort  (cost=49326.88..49333.10 rows=2488 width=146) (actual time=36.250..36.253 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30264
              ->  Nested Loop Left Join  (cost=776.81..49294.73 rows=2488 width=146) (actual time=3.083..35.389 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30264
                    ->  Nested Loop  (cost=776.79..48547.85 rows=2500 width=114) (actual time=3.065..25.778 rows=2500 loops=1)
                          Buffers: shared hit=30264
                          ->  HashAggregate  (cost=776.50..826.50 rows=5000 width=4) (actual time=3.034..4.070 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=264
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.006..2.250 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=264
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..9.94 rows=1 width=114) (actual time=0.004..0.004 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.32 rows=1 width=0) (actual time=0.002..0.002 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.005..2.127 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.586 ms
Execution Time: 38.853 ms
```

</details>

<details>
<summary>100000 · 5 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=49326.88..49352.66 rows=3 width=147) (actual time=32.844..32.848 rows=3 loops=1)
  Buffers: shared hit=30528
  ->  Result  (cost=49326.88..70705.02 rows=2488 width=147) (actual time=32.843..32.846 rows=3 loops=1)
        Buffers: shared hit=30528
        ->  Sort  (cost=49326.88..49333.10 rows=2488 width=146) (actual time=30.354..30.356 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=30264
              ->  Nested Loop Left Join  (cost=776.81..49294.73 rows=2488 width=146) (actual time=3.054..29.660 rows=2500 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=30264
                    ->  Nested Loop  (cost=776.79..48547.85 rows=2500 width=114) (actual time=3.035..21.460 rows=2500 loops=1)
                          Buffers: shared hit=30264
                          ->  HashAggregate  (cost=776.50..826.50 rows=5000 width=4) (actual time=3.001..3.883 rows=5000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 465kB
                                Buffers: shared hit=264
                                ->  Seq Scan on duty_rota d  (cost=0.00..764.00 rows=5000 width=4) (actual time=0.006..2.196 rows=5000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=264
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..9.94 rows=1 width=114) (actual time=0.003..0.003 rows=0 loops=5000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=30000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.32 rows=1 width=0) (actual time=0.001..0.001 rows=0 loops=5000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=15000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=2500)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=2500)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..889.00 rows=25 width=4) (actual time=0.005..2.068 rows=2500 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 22500
                Buffers: shared hit=264
Planning:
  Buffers: shared hit=15
Planning Time: 0.420 ms
Execution Time: 32.904 ms
```

</details>

<details>
<summary>100000 · 50 % · open · centre · GiST présent</summary>

```text
Limit  (cost=0.59..29.29 rows=3 width=147) (actual time=17.177..17.251 rows=3 loops=1)
  Buffers: shared hit=743
  ->  Nested Loop Left Join  (cost=0.59..475427.93 rows=49690 width=147) (actual time=17.176..17.248 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=743
        ->  Nested Loop Semi Join  (cost=0.57..46841.68 rows=49940 width=114) (actual time=0.142..0.186 rows=3 loops=1)
              Buffers: shared hit=31
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10410.28 rows=100000 width=114) (actual time=0.123..0.148 rows=7 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Buffers: shared hit=13
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.36 rows=1 width=4) (actual time=0.004..0.004 rows=0 loops=7)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=18
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.009..0.010 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.008..0.008 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.001..0.001 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.005..11.579 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.484 ms
Execution Time: 17.296 ms
```

</details>

<details>
<summary>100000 · 50 % · open · nord-est · GiST présent</summary>

```text
Limit  (cost=0.59..29.29 rows=3 width=147) (actual time=18.022..18.133 rows=3 loops=1)
  Buffers: shared hit=734
  ->  Nested Loop Left Join  (cost=0.59..475427.93 rows=49690 width=147) (actual time=18.021..18.130 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=734
        ->  Nested Loop Semi Join  (cost=0.57..46841.68 rows=49940 width=114) (actual time=0.153..0.218 rows=3 loops=1)
              Buffers: shared hit=22
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10410.28 rows=100000 width=114) (actual time=0.144..0.176 rows=4 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Buffers: shared hit=11
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.36 rows=1 width=4) (actual time=0.008..0.008 rows=1 loops=4)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=11
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.012..0.012 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.011 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.005..12.042 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.442 ms
Execution Time: 18.234 ms
```

</details>

<details>
<summary>100000 · 50 % · open · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.59..29.29 rows=3 width=147) (actual time=20.373..20.437 rows=3 loops=1)
  Buffers: shared hit=739
  ->  Nested Loop Left Join  (cost=0.59..475427.93 rows=49690 width=147) (actual time=20.371..20.435 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=739
        ->  Nested Loop Semi Join  (cost=0.57..46841.68 rows=49940 width=114) (actual time=0.218..0.256 rows=3 loops=1)
              Buffers: shared hit=27
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..10410.28 rows=100000 width=114) (actual time=0.190..0.212 rows=6 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Buffers: shared hit=10
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.36 rows=1 width=4) (actual time=0.006..0.006 rows=0 loops=6)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Rows Removed by Filter: 0
                    Buffers: shared hit=17
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.011..0.011 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.008..14.390 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.918 ms
Execution Time: 20.520 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · centre · GiST présent</summary>

```text
Limit  (cost=0.59..130.68 rows=3 width=147) (actual time=37.062..37.145 rows=3 loops=1)
  Buffers: shared hit=1453
  ->  Nested Loop Left Join  (cost=0.59..1077385.10 rows=24845 width=147) (actual time=37.060..37.141 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=1453
        ->  Nested Loop Semi Join  (cost=0.57..863091.98 rows=24970 width=114) (actual time=16.965..17.019 rows=3 loops=1)
              Buffers: shared hit=741
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842910.28 rows=50000 width=114) (actual time=16.949..16.985 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 11
                    Buffers: shared hit=732
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.009..11.507 rows=25000 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 45000
                            Buffers: shared hit=712
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.40 rows=1 width=4) (actual time=0.008..0.008 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.011..0.011 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.005..14.026 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.836 ms
Execution Time: 37.274 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · nord-est · GiST présent</summary>

```text
Limit  (cost=0.59..130.68 rows=3 width=147) (actual time=47.978..48.144 rows=3 loops=1)
  Buffers: shared hit=1470
  ->  Nested Loop Left Join  (cost=0.59..1077385.10 rows=24845 width=147) (actual time=47.977..48.141 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=1470
        ->  Nested Loop Semi Join  (cost=0.57..863091.98 rows=24970 width=114) (actual time=19.607..19.742 rows=3 loops=1)
              Buffers: shared hit=758
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842910.28 rows=50000 width=114) (actual time=19.578..19.695 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 26
                    Buffers: shared hit=749
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.010..13.214 rows=25000 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 45000
                            Buffers: shared hit=712
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.40 rows=1 width=4) (actual time=0.012..0.012 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.014..0.014 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.013..0.013 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.016..19.225 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.739 ms
Execution Time: 48.198 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · sud-ouest · GiST présent</summary>

```text
Limit  (cost=0.59..130.68 rows=3 width=147) (actual time=28.786..28.865 rows=3 loops=1)
  Buffers: shared hit=1450
  ->  Nested Loop Left Join  (cost=0.59..1077385.10 rows=24845 width=147) (actual time=28.784..28.863 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=1450
        ->  Nested Loop Semi Join  (cost=0.57..863091.98 rows=24970 width=114) (actual time=14.104..14.158 rows=3 loops=1)
              Buffers: shared hit=738
              ->  Index Scan using pharmacies_geom_idx on pharmacies p  (cost=0.28..842910.28 rows=50000 width=114) (actual time=14.089..14.125 rows=3 loops=1)
                    Order By: (geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography)
                    Filter: (hashed SubPlan 4)
                    Rows Removed by Filter: 9
                    Buffers: shared hit=729
                    SubPlan 4
                      ->  Seq Scan on duty_rota d_2  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.007..9.808 rows=25000 loops=1)
                            Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                            Rows Removed by Filter: 45000
                            Buffers: shared hit=712
              ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d  (cost=0.29..0.40 rows=1 width=4) (actual time=0.008..0.008 rows=1 loops=3)
                    Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                    Filter: (now() < ends_at)
                    Buffers: shared hit=9
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.009..0.009 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=250 width=4) (actual time=0.005..10.244 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.575 ms
Execution Time: 28.940 ms
```

</details>

<details>
<summary>100000 · 50 % · open · centre · GiST absent</summary>

```text
Limit  (cost=10193.73..10219.95 rows=3 width=147) (actual time=179.699..189.413 rows=3 loops=1)
  Buffers: shared hit=3933, temp read=273 written=397
  ->  Nested Loop Left Join  (cost=10193.73..447635.47 rows=50052 width=147) (actual time=179.698..189.409 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=3933, temp read=273 written=397
        ->  Gather Merge  (cost=10193.71..15926.89 rows=50304 width=114) (actual time=158.889..168.562 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=3221, temp read=273 written=397
              ->  Sort  (cost=9193.70..9267.68 rows=29591 width=114) (actual time=124.362..124.409 rows=294 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
                    Sort Method: external merge  Disk: 3168kB
                    Buffers: shared hit=3221, temp read=273 written=397
                    Worker 0:  Sort Method: quicksort  Memory: 2585kB
                    ->  Hash Semi Join  (cost=2740.80..5172.65 rows=29591 width=114) (actual time=44.125..103.210 rows=25000 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=3184
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.011..14.204 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=2112.00..2112.00 rows=50304 width=4) (actual time=34.417..34.418 rows=50000 loops=2)
                                Buckets: 65536  Batches: 1  Memory Usage: 2270kB
                                Buffers: shared hit=1424
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.033..17.535 rows=50000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=1424
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.022..0.023 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.020..0.021 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.009..0.009 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.017..14.597 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.804 ms
Execution Time: 190.145 ms
```

</details>

<details>
<summary>100000 · 50 % · open · nord-est · GiST absent</summary>

```text
Limit  (cost=10193.73..10219.95 rows=3 width=147) (actual time=106.170..112.037 rows=3 loops=1)
  Buffers: shared hit=3933, temp read=312 written=436
  ->  Nested Loop Left Join  (cost=10193.73..447635.47 rows=50052 width=147) (actual time=106.169..112.034 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=3933, temp read=312 written=436
        ->  Gather Merge  (cost=10193.71..15926.89 rows=50304 width=114) (actual time=91.330..97.166 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=3221, temp read=312 written=436
              ->  Sort  (cost=9193.70..9267.68 rows=29591 width=114) (actual time=73.030..73.077 rows=294 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
                    Sort Method: external merge  Disk: 3480kB
                    Buffers: shared hit=3221, temp read=312 written=436
                    Worker 0:  Sort Method: quicksort  Memory: 1887kB
                    ->  Hash Semi Join  (cost=2740.80..5172.65 rows=29591 width=114) (actual time=21.209..58.105 rows=25000 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=3184
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.014..8.962 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=2112.00..2112.00 rows=50304 width=4) (actual time=15.981..15.982 rows=50000 loops=2)
                                Buckets: 65536  Batches: 1  Memory Usage: 2270kB
                                Buffers: shared hit=1424
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.021..9.032 rows=50000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=1424
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.011..0.011 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.010 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.010..10.701 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.756 ms
Execution Time: 112.652 ms
```

</details>

<details>
<summary>100000 · 50 % · open · sud-ouest · GiST absent</summary>

```text
Limit  (cost=10193.73..10219.95 rows=3 width=147) (actual time=102.719..109.045 rows=3 loops=1)
  Buffers: shared hit=3933, temp read=322 written=446
  ->  Nested Loop Left Join  (cost=10193.73..447635.47 rows=50052 width=147) (actual time=102.718..109.043 rows=3 loops=1)
        Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
        Buffers: shared hit=3933, temp read=322 written=446
        ->  Gather Merge  (cost=10193.71..15926.89 rows=50304 width=114) (actual time=88.777..95.076 rows=3 loops=1)
              Workers Planned: 1
              Workers Launched: 1
              Buffers: shared hit=3221, temp read=322 written=446
              ->  Sort  (cost=9193.70..9267.68 rows=29591 width=114) (actual time=71.830..71.875 rows=294 loops=2)
                    Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
                    Sort Method: external merge  Disk: 3560kB
                    Buffers: shared hit=3221, temp read=322 written=446
                    Worker 0:  Sort Method: quicksort  Memory: 1800kB
                    ->  Hash Semi Join  (cost=2740.80..5172.65 rows=29591 width=114) (actual time=25.873..59.036 rows=25000 loops=2)
                          Hash Cond: (p.id = d.pharmacy_id)
                          Buffers: shared hit=3184
                          ->  Parallel Seq Scan on pharmacies p  (cost=0.00..1948.24 rows=58824 width=114) (actual time=0.008..7.878 rows=50000 loops=2)
                                Buffers: shared hit=1360
                          ->  Hash  (cost=2112.00..2112.00 rows=50304 width=4) (actual time=20.912..20.912 rows=50000 loops=2)
                                Buckets: 65536  Batches: 1  Memory Usage: 2270kB
                                Buffers: shared hit=1424
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.016..11.416 rows=50000 loops=2)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=1424
        ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.010..0.011 rows=0 loops=3)
              ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.009..0.010 rows=0 loops=3)
                    Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                    Sort Method: quicksort  Memory: 25kB
                    ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=3)
                          Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.010..9.812 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.555 ms
Execution Time: 109.526 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · centre · GiST absent</summary>

```text
Limit  (cost=451749.19..451774.98 rows=3 width=147) (actual time=433.439..433.448 rows=3 loops=1)
  Buffers: shared hit=301424
  ->  Result  (cost=451749.19..666910.22 rows=25026 width=147) (actual time=412.270..412.278 rows=3 loops=1)
        Buffers: shared hit=301424
        ->  Sort  (cost=451749.19..451811.75 rows=25026 width=146) (actual time=398.042..398.047 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000007B14AE47E17A1EC0EC51B81E85CB4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=300712
              ->  Nested Loop Left Join  (cost=2238.07..451425.73 rows=25026 width=146) (actual time=17.259..390.097 rows=25000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=300712
                    ->  Nested Loop  (cost=2238.05..443912.89 rows=25152 width=114) (actual time=17.221..290.986 rows=25000 loops=1)
                          Buffers: shared hit=300712
                          ->  HashAggregate  (cost=2237.76..2740.80 rows=50304 width=4) (actual time=17.157..33.882 rows=50000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 3601kB
                                Buffers: shared hit=712
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.028..7.069 rows=50000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=712
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.77 rows=1 width=114) (actual time=0.005..0.005 rows=0 loops=50000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=300000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.33 rows=1 width=0) (actual time=0.002..0.002 rows=0 loops=50000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=150000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.159..9.610 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.498 ms
JIT:
  Functions: 51
  Options: Inlining false, Optimization false, Expressions true, Deforming true
  Timing: Generation 2.640 ms, Inlining 0.000 ms, Optimization 1.464 ms, Emission 19.967 ms, Total 24.072 ms
Execution Time: 436.120 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · nord-est · GiST absent</summary>

```text
Limit  (cost=451749.19..451774.98 rows=3 width=147) (actual time=438.813..438.822 rows=3 loops=1)
  Buffers: shared hit=301424
  ->  Result  (cost=451749.19..666910.22 rows=25026 width=147) (actual time=418.525..418.533 rows=3 loops=1)
        Buffers: shared hit=301424
        ->  Sort  (cost=451749.19..451811.75 rows=25026 width=146) (actual time=405.395..405.401 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E6100000B81E85EB51B81DC05C8FC2F528DC4040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=300712
              ->  Nested Loop Left Join  (cost=2238.07..451425.73 rows=25026 width=146) (actual time=17.103..397.210 rows=25000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=300712
                    ->  Nested Loop  (cost=2238.05..443912.89 rows=25152 width=114) (actual time=17.068..292.149 rows=25000 loops=1)
                          Buffers: shared hit=300712
                          ->  HashAggregate  (cost=2237.76..2740.80 rows=50304 width=4) (actual time=17.014..33.140 rows=50000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 3601kB
                                Buffers: shared hit=712
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.023..7.104 rows=50000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=712
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.77 rows=1 width=114) (actual time=0.005..0.005 rows=0 loops=50000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=300000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.33 rows=1 width=0) (actual time=0.002..0.002 rows=0 loops=50000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=150000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.162..8.822 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.561 ms
JIT:
  Functions: 51
  Options: Inlining false, Optimization false, Expressions true, Deforming true
  Timing: Generation 2.574 ms, Inlining 0.000 ms, Optimization 0.942 ms, Emission 19.583 ms, Total 23.099 ms
Execution Time: 441.510 ms
```

</details>

<details>
<summary>100000 · 50 % · 24h · sud-ouest · GiST absent</summary>

```text
Limit  (cost=451749.19..451774.98 rows=3 width=147) (actual time=550.450..550.459 rows=3 loops=1)
  Buffers: shared hit=301424
  ->  Result  (cost=451749.19..666910.22 rows=25026 width=147) (actual time=526.816..526.824 rows=3 loops=1)
        Buffers: shared hit=301424
        ->  Sort  (cost=451749.19..451811.75 rows=25026 width=146) (actual time=512.408..512.413 rows=3 loops=1)
              Sort Key: ((p.geom <-> '0101000020E61000005C8FC2F5285C1FC0D7A3703D0AB74040'::geography))
              Sort Method: top-N heapsort  Memory: 25kB
              Buffers: shared hit=300712
              ->  Nested Loop Left Join  (cost=2238.07..451425.73 rows=25026 width=146) (actual time=28.536..502.503 rows=25000 loops=1)
                    Filter: (COALESCE(c.status, 'open'::text) <> 'closed'::text)
                    Buffers: shared hit=300712
                    ->  Nested Loop  (cost=2238.05..443912.89 rows=25152 width=114) (actual time=28.465..382.986 rows=25000 loops=1)
                          Buffers: shared hit=300712
                          ->  HashAggregate  (cost=2237.76..2740.80 rows=50304 width=4) (actual time=28.334..49.633 rows=50000 loops=1)
                                Group Key: d.pharmacy_id
                                Batches: 1  Memory Usage: 3601kB
                                Buffers: shared hit=712
                                ->  Seq Scan on duty_rota d  (cost=0.00..2112.00 rows=50304 width=4) (actual time=0.044..10.653 rows=50000 loops=1)
                                      Filter: ((starts_at <= now()) AND (now() < ends_at))
                                      Rows Removed by Filter: 20000
                                      Buffers: shared hit=712
                          ->  Index Scan using pharmacies_pkey on pharmacies p  (cost=0.29..8.77 rows=1 width=114) (actual time=0.006..0.006 rows=0 loops=50000)
                                Index Cond: (id = d.pharmacy_id)
                                Filter: (SubPlan 3)
                                Rows Removed by Filter: 0
                                Buffers: shared hit=300000
                                SubPlan 3
                                  ->  Index Scan using duty_rota_pharmacy_id_starts_at_key on duty_rota d_2  (cost=0.29..8.33 rows=1 width=0) (actual time=0.003..0.003 rows=0 loops=50000)
                                        Index Cond: ((pharmacy_id = p.id) AND (starts_at <= now()))
                                        Filter: ((now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                                        Rows Removed by Filter: 0
                                        Buffers: shared hit=150000
                    ->  Limit  (cost=0.01..0.02 rows=1 width=49) (actual time=0.003..0.003 rows=0 loops=25000)
                          ->  Sort  (cost=0.01..0.02 rows=1 width=49) (actual time=0.002..0.002 rows=0 loops=25000)
                                Sort Key: c.confirmed_at DESC, ((c.status = 'closed'::text)) DESC, c.id DESC
                                Sort Method: quicksort  Memory: 25kB
                                ->  Seq Scan on confirmations c  (cost=0.00..0.00 rows=1 width=49) (actual time=0.000..0.000 rows=0 loops=25000)
                                      Filter: ((pharmacy_id = p.id) AND (confirmed_at <= now()) AND (confirmed_at > (now() - '01:00:00'::interval)))
        SubPlan 2
          ->  Seq Scan on duty_rota d_1  (cost=0.00..2462.00 rows=252 width=4) (actual time=0.169..9.926 rows=25000 loops=1)
                Filter: ((starts_at <= now()) AND (now() < ends_at) AND ((ends_at - starts_at) = '24:00:00'::interval))
                Rows Removed by Filter: 45000
                Buffers: shared hit=712
Planning:
  Buffers: shared hit=15
Planning Time: 0.626 ms
JIT:
  Functions: 51
  Options: Inlining false, Optimization false, Expressions true, Deforming true
  Timing: Generation 2.676 ms, Inlining 0.000 ms, Optimization 1.557 ms, Emission 22.402 ms, Total 26.635 ms
Execution Time: 553.288 ms
```

</details>
