# Politique de sécurité

## Versions maintenues

Seule la dernière release publiée sur ce dépôt reçoit des correctifs de
sécurité.

## Signaler une faille

Ne décrivez jamais une faille dans une issue publique.
Utilisez l'onglet **Security** → **Report a vulnerability** de ce dépôt.
Nous répondons sous 72 heures.

## Contrôles automatiques

| Contrôle | Outil | Quand | Bloquant |
| --- | --- | --- | --- |
| Secrets | Push protection et secret scanning de GitHub ; gitleaks (job `secrets`, tout l'historique) | À chaque push ; à chaque PR et push sur `main` | Oui : push refusé (formats reconnus par GitHub) ; check obligatoire, et aucun déploiement sans lui |
| Dépendances | `npm audit --audit-level=high` (job `ci`) ; `dependency-review` ; alertes et mises à jour de sécurité Dependabot | À chaque PR et push sur `main` ; dès qu'une faille est publiée | Oui : faille haute ou critique → CI rouge ; `dependency-review` obligatoire sur les PR |
| Analyse du code | CodeQL (`security-extended`, workflow `codeql.yml`) | À chaque PR et push sur `main` | Oui : le ruleset refuse une PR avec une alerte de gravité haute ou critique |
| Durcissement | helmet, express-rate-limit (100 req/min/IP, sauf `/health`), corps JSON ≤ 10 ko ; tests automatiques ; contrôle de `x-content-type-options` dans les tests de fumée | À chaque PR (tests) et à chaque déploiement (staging, production) | Oui : tests rouges ou déploiement en échec si les en-têtes manquent |
| Provenance | SBOM CycloneDX (`npm sbom`) et attestation de provenance (`actions/attest-build-provenance`) de `app.zip` ; actions tierces épinglées sur un commit ; permissions minimales | À chaque build sur `main` | Non : preuve vérifiable avec `gh attestation verify app.zip --repo Azertyuiop75/devops-projet` |
