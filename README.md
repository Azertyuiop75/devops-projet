# devops-projet

[![CI/CD](https://github.com/Azertyuiop75/devops-projet/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Azertyuiop75/devops-projet/actions/workflows/ci-cd.yml)

API de gestion de tâches (Node.js, Express) livrée en continu par un pipeline CI/CD GitHub Actions.

**Binôme :** [@Azertyuiop75](https://github.com/Azertyuiop75) et [@Jasonh3hit](https://github.com/Jasonh3hit)

## Démarrer

Prérequis : Node.js 22 ou plus.

```bash
npm ci                  # installe exactement les versions du package-lock.json
npm run lint            # vérifie le style du code
npm test                # lance les tests
npm run test:coverage   # tests + échec si moins de 80 % des lignes sont couvertes
npm start               # démarre l'API sur http://localhost:3000
```

## Routes

| Route | Rôle | Réponses |
| --- | --- | --- |
| `GET /` | Message et version déployée (commit) | 200 |
| `GET /health` | État de l'application | 200 |
| `GET /tasks` | Liste des tâches, filtre optionnel `?done=true` ou `?done=false` | 200 |
| `POST /tasks` | Crée une tâche à partir de `{ "title": "...", "priority": "haute" }` | 201, 400 |
| `GET /tasks/:id` | Lit une tâche | 200, 404 |
| `PATCH /tasks/:id` | Modifie `done` à partir de `{ "done": true }` | 200, 400, 404 |
| `DELETE /tasks/:id` | Supprime une tâche | 204, 404 |
| `GET /stats` | Nombre de tâches : total, faites, à faire | 200 |

La priorité vaut `basse`, `normale` (par défaut) ou `haute`.
Les tâches sont gardées en mémoire : la liste repart à zéro à chaque redéploiement.

## Pipeline CI/CD

Workflow `.github/workflows/ci-cd.yml`, déclenché sur chaque pull request et à chaque fusion dans `main`.

```
ci (22) ─┐
         ├─► deploy-staging ─► deploy-production ─► release
ci (24) ─┘    port 3001         port 3002            v1.0.N
                                (approbation)
```

| Job | Où | Rôle |
| --- | --- | --- |
| `ci (22)`, `ci (24)` | GitHub (Ubuntu) | Lint et tests avec seuil de couverture à 80 %, sur Node.js 22 et 24 en parallèle. L'artefact `app.zip` n'est construit qu'une fois (Node 24). |
| `deploy-staging` | Runner auto-hébergé (Codespace) | Déploiement automatique sur le port 3001. Test de fumée : `/health`, commit déployé, puis création et relecture d'une tâche. |
| `deploy-production` | Runner auto-hébergé (Codespace) | Déploiement sur le port 3002 après approbation de l'autre membre. Test de fumée en lecture seule. |
| `release` | GitHub (Ubuntu) | Crée la release `v1.0.<numéro du run>`, point de retour pour le rollback. |

Sur une pull request, seuls les jobs `ci` tournent. Les déploiements n'ont lieu qu'après une fusion dans `main`.

### Environnements

| Environnement | Port | Règle |
| --- | --- | --- |
| `staging` | 3001 | Automatique |
| `production` | 3002 | Les deux membres en relecteurs, *Prevent self-review* : celui qui déclenche ne peut pas approuver |

### Règles du dépôt

- Ruleset sur `main` : pull request obligatoire, 1 approbation, checks `ci (22)` et `ci (24)` obligatoires, force-push interdit.
- Une issue, une branche et une pull request (`Closes #n`) par mission et par livraison.
- Dependabot (`.github/dependabot.yml`) propose chaque semaine les mises à jour npm et GitHub Actions ; ses pull requests passent par la même CI et la même relecture.

## Rollback

Workflow `.github/workflows/rollback.yml` : **Actions → Rollback production → Run workflow**, avec le nom d'une release (ex. `v1.0.25`).
Il reconstruit le code de cette release et le redéploie sur le port 3002, après approbation de l'autre membre. Il ne relance pas les tests : la release les a déjà passés.

## Incident du 3 décembre 2026

La livraison L4 a mis `/stats` en cache sans jamais l'invalider : les statistiques étaient figées en production.
Détection par la recette à 22:00, rollback vers `v1.0.25`, production saine à 22:04 (**temps de restauration : 4 minutes**).
Correction par revert de L4, puis ajout d'un test de non-régression (L5). Post-mortem dans l'issue #28.
