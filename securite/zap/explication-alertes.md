# Rapport OWASP ZAP du contrat du comptoir (F25)

Scan lancé le 8 décembre 2026 avec `npm run zap` (`scripts/scan-zap.sh`) : `zap-api-scan.py` sur `pharmarelais-comptoir.openapi.json`, servi par Prism, avec le cookie `SESSION=essai` ajouté à chaque requête.

- Rapport complet : `rapport_zap.html`
- Sortie console : `sortie-zap.txt`
- 5 adresses importées du contrat, 34 adresses testées au total.

**Résultat : `FAIL-NEW: 0  WARN-NEW: 2  INFO: 0  PASS: 118`**

## Une ligne par alerte

| Alerte ZAP (id) | Niveau | Routes touchées | Qui la provoque | Ce que le vrai back doit faire |
|---|---|---|---|---|
| X-Content-Type-Options Header Missing (10021) | WARN (Low) | `GET /api/comptoir/moi`, `POST /api/comptoir/recherche` (200) | **Prism** : le serveur simulé n'envoie aucun en-tête de sécurité. Le contrat décrit les données, pas ces en-têtes de transport. | Envoyer `X-Content-Type-Options: nosniff` sur toutes les réponses, pour que le navigateur n'interprète jamais une réponse JSON comme du HTML ou du script. Le front compilé l'envoie déjà (`vite preview`, voir `front/vite.config.js`). |
| Cross-Domain Misconfiguration (10098) | WARN (Medium) | `GET /api/comptoir/moi`, `POST /api/comptoir/recherche` (200) | **Prism** : il répond `Access-Control-Allow-Origin: *` par défaut, ce qui autorise n'importe quel site à lire les réponses. | N'envoyer **aucun** en-tête CORS. Le front et le back sont sur la même origine (proxy en développement, back-for-front en production), donc CORS est inutile. Ne jamais combiner `*` et un cookie de session ; le cookie `SESSION` est en plus `HttpOnly`, `Secure`, `SameSite=Strict`. |

Aucune de ces deux alertes ne vient du contrat ni du front : ce sont des réglages du serveur. Elles ne visent que les réponses 200 de `/moi` et `/recherche`, les seules routes que ZAP a pu appeler avec succès. Sur les autres, Prism a renvoyé 400 ou 401, ce qui prouve que la validation du contrat fonctionne (corps fermés, code `^[A-HJ-NP-Z2-9]{12}$`, `id` en UUID, cookie obligatoire).

## Ce qui passe (118 règles)

Entre autres : pas d'injection SQL ni de commande, pas de XSS reflété, pas d'information sensible dans l'adresse (10024), pas d'identifiant de session dans l'adresse (3). Le code de l'ordonnance voyage dans le corps d'un POST, jamais dans l'URL.

## Ce que le scan ne voit pas

Prism n'a pas d'état ; ZAP ne peut donc pas tester :

- les **rôles** : le 403 du préparateur selon sa vraie session ;
- la **limite d'essais** : le 429 après plusieurs codes faux ;
- la **double délivrance** : l'idempotence, et l'annulation simultanée à une délivrance.

Ces trois défauts restent à tester sur le vrai back : tests d'intégration, puis un scan ZAP authentifié avec deux sessions, pharmacien et préparateur.
