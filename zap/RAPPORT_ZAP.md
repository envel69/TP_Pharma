# F25 · Scan OWASP ZAP du contrat du comptoir

## Commande

Prism écoute sur toutes les interfaces pour que le conteneur le voie :

```powershell
npm run mock:comptoir:zap
```

Puis, dans un autre terminal (commande de l'énoncé adaptée à PowerShell, cookie `SESSION=essai` injecté par le *replacer*) :

```powershell
powershell -ExecutionPolicy Bypass -File zap\scan-zap.ps1
```

## Résultat

```
Total of 44 URLs
FAIL-NEW: 0   FAIL-INPROG: 0   WARN-NEW: 2   WARN-INPROG: 0   INFO: 0   IGNORE: 0   PASS: 118
```

Rapport complet : [rapport_zap.html](rapport_zap.html) (et [rapport_zap.json](rapport_zap.json), sortie console : [sortie_zap.txt](sortie_zap.txt)).

## Chaque alerte expliquée

Pour chaque alerte : qui la provoque (contrat, Prism ou front), et ce que le vrai back doit faire.

| Alerte (niveau) | Routes touchées | Qui la provoque | Ce que le vrai back doit faire |
|---|---|---|---|
| **Cross-Domain Misconfiguration** [10098] (moyen) | `GET /moi`, `POST /recherche`, `POST …/delivrance`, `POST …/demande-validation` | **Prism.** Le serveur simulé répond `Access-Control-Allow-Origin: *` avec `Access-Control-Allow-Credentials: true` : n'importe quel site pourrait appeler l'API. Ni le contrat ni le front ne le demandent : le front passe par le proxy Vite, sur la même origine, et n'a pas besoin de CORS. | Ne pas activer CORS (front et API sur la même origine `pharmarelais.test`), ou une liste blanche stricte, jamais `*`. Cookie `SESSION` en `HttpOnly; Secure; SameSite=Strict`. |
| **X-Content-Type-Options Header Missing** [10021] (faible) | `GET /moi`, `POST /recherche`, `POST …/delivrance` (réponses 200) | **Prism.** Il n'envoie aucun en-tête de sécurité. | Envoyer `X-Content-Type-Options: nosniff` sur toutes les réponses, avec `Cache-Control: no-store`, `Content-Security-Policy` (dont `frame-ancestors 'none'`), `Strict-Transport-Security` et `Referrer-Policy: no-referrer`. |
| **A Client Error response code was returned by the server** [100000] (informatif) | 30 requêtes : `GET /`, `GET /api`, adresses inventées, valeurs piégées | **Contrat + Prism, comportement voulu.** ZAP envoie des champs en trop, des codes mal formés, des `id` non UUID et des adresses qui n'existent pas : le contrat les refuse (400) et les routes inconnues donnent 404, comme la route de liste absente (F7). Ce sont nos protections qui marchent. | Garder ces 4xx, sans pile d'erreur ni détail interne : seulement le `problem+json`. |
| **Storable and Cacheable Content** [10049] (informatif) | `GET /moi`, `POST /recherche`, `POST …/delivrance` | **Prism.** Pas d'en-tête de cache : une réponse contenant une ordonnance pourrait rester dans un cache (navigateur, proxy). | `Cache-Control: no-store` sur toutes les routes `/api/comptoir/*`. Le front utilise déjà `cache: "no-store"` pour ses appels. |
| **Non-Storable Content** [10049] (informatif) | `POST …/demande-validation` (202) | **Prism** (réponse 202 sans corps). | Rien à corriger : c'est le comportement voulu pour toutes les réponses. |

Aucune alerte ne vient du contrat lui-même ni du front : les deux avertissements viennent des en-têtes que Prism ajoute ou oublie.

## Ce que le scan ne voit pas

Prism n'a pas d'état : il ne retient rien d'une requête à l'autre. Trois défauts restent donc à tester sur le vrai back :

1. **Les rôles** : un préparateur qui appelle `…/delivrance` doit recevoir 403. Prism ne renvoie le 403 que si on le force avec `Prefer: code=403`.
2. **La limite d'essais** : après plusieurs codes faux pour une session ou un poste, 429 avec `Retry-After`. Prism ne compte rien.
3. **La double délivrance** : deux envois avec la même `Idempotency-Key` ne doivent enregistrer qu'une délivrance ; une délivrance et une annulation simultanées ne doivent pas réussir toutes les deux (verrou de ligne côté MediSlot).

À tester aussi sur le vrai back : un UUID valide avec le code d'une autre ordonnance doit donner 404, et un médecin qui annule l'ordonnance d'un confrère doit recevoir 404.
