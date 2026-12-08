# Dossier technique : PharmaRelais × MediSlot

Ce dossier explique l'architecture, les échanges, les menaces prises en compte et les décisions de conception. Le README dit comment lancer le projet.

## 1. Architecture et frontières de confiance

Trois zones, de la moins fiable à la plus fiable :

- **Le navigateur du comptoir.** Il n'est pas fiable : n'importe quel employé peut ouvrir la console et envoyer ses propres requêtes. Il ne détient ni clé ni jeton MediSlot, seulement un cookie de session.
- **Le back PharmaRelais.** C'est un *back-for-front* (BFF) : il vérifie la session et le rôle, limite les essais, garde le secret OAuth de la pharmacie et filtre les réponses.
- **MediSlot.** Il détient les ordonnances, les codes (stockés hachés) et les annulations avec leur motif.

```mermaid
flowchart LR
  subgraph Navigateur["Navigateur (non fiable)"]
    F["Front comptoir<br/>Vue 3 + Vite<br/>écrans 3 et 4"]
  end
  subgraph PR["Serveur PharmaRelais"]
    B["Back PharmaRelais (BFF)<br/>/api/comptoir/*"]
    S[("Sessions<br/>journal d'audit")]
    C[("Coffre<br/>secret OAuth")]
  end
  subgraph MS["Système MediSlot"]
    T["Serveur de jetons OAuth 2"]
    P["API partenaire<br/>/partner/prescriptions/*"]
    M["API médecin<br/>/api/medecin/*"]
    D[("Base<br/>codes hachés, annulations")]
  end
  Pro["MediSlot Pro<br/>médecin (écrans 1 et 5)"]

  F -- "cookie SESSION<br/>HttpOnly, SameSite" --> B
  B --- S
  B --- C
  B -- "client_id + secret" --> T
  B -- "Bearer + Idempotency-Key" --> P
  Pro -- "cookie SESSION_PRO" --> M
  P --- D
  M --- D
```

Pendant le TP, Prism remplace le back PharmaRelais (port 4010), l'API partenaire (4011) et l'API médecin (4012). Il valide chaque requête contre le contrat et renvoie les exemples du contrat.

## 2. Parcours de délivrance

```mermaid
sequenceDiagram
  actor Pat as Patiente
  actor Ph as Pharmacien
  participant F as Front comptoir
  participant B as Back PharmaRelais
  participant T as Jetons OAuth MediSlot
  participant P as API partenaire MediSlot

  Pat->>Ph: dicte ou montre le code (12 caractères)
  Ph->>F: saisit le code
  F->>B: POST /api/comptoir/recherche {code}
  B->>B: session valide ? essais restants ?
  B->>T: client credentials (si jeton expiré)
  T-->>B: jeton court, scopes
  B->>P: POST /partner/prescriptions/lookup {code}
  P-->>B: ordonnance réduite
  B-->>F: 200 OrdonnancePourDelivrance
  F->>F: garde l'ordonnance en mémoire, ouvre l'écran 4
  Ph->>F: clic « Délivrer »
  F->>B: POST /api/comptoir/ordonnances/{uuid}/delivrance {code}
  B->>B: rôle = PHARMACIEN ? sinon 403
  B->>P: POST /{uuid}/dispense {code, pharmacienRpps} + Idempotency-Key
  P->>P: verrou de ligne (contre une annulation simultanée)
  P-->>B: 200 {statut, numero, restantes}
  B->>B: journal d'audit
  B-->>F: 200, relayé tel quel
```

Annulation par le médecin : MediSlot marque l'ordonnance ANNULEE. À la recherche ou à la délivrance suivante, l'API partenaire répond 410 `/erreurs/annulee`, le back le relaie, et le front affiche « Annulée », sans le motif médical.

## 3. Modèle de menaces

| Menace | Exemple | Contre-mesure | Où | Vérifié par |
|---|---|---|---|---|
| Deviner un code | Essayer des codes à 4 chiffres | Code de 12 caractères dans 32 signes (environ 60 bits), limite d'essais 429 avec `Retry-After` | Contrat, back | F4, F9 (Prism) ; la limite réelle, sur le vrai back |
| Parcourir les ordonnances | Liste « En attente à Lyon », id 3186, 3187… | Aucune route de liste ; id en UUID ; code redemandé à chaque délivrance | Contrat, front | F5, F7 |
| Modifier un statut | Envoyer `{"code": …, "status": "DELIVREE"}` | Corps fermés (`additionalProperties: false`) | Contrat | F3, F24 |
| Fuite de données de santé | Téléphone, motif affichés au comptoir | Schéma de réponse dédié et fermé ; l'écran n'affiche que la réponse | Contrat, front | F2, F17, test `regles-securite` |
| Contourner le rôle | Le préparateur envoie la délivrance depuis la console | Rôle vérifié par le back (403) ; le front affiche le refus | Back, front | F9 (Prism), F19 |
| Usurper un prescripteur | Choisir un autre médecin dans la liste | Prescripteur pris dans la session, absent du corps | Contrat médecin | `verifier-prism` (écran 1) |
| Vol du secret de la pharmacie | Secret dans une variable `VITE_` | Secret dans le coffre du back ; règle gitleaks `mslt_` | Back, CI | F26 |
| Double délivrance | Double clic, nouvel essai réseau | `Idempotency-Key` par délivrance ; bouton désactivé pendant l'envoi | Contrat partenaire, front | Sur le vrai back |
| Course annulation / délivrance | Le médecin annule pendant la délivrance | Verrou de ligne côté MediSlot | MediSlot | Sur le vrai back |
| Fuite par l'adresse | `/ordonnances/3187` dans l'historique, les captures | Écran 4 à `/comptoir/ordonnance`, état en mémoire | Front | F16 |
| Script injecté | XSS, police ou script tiers | CSP stricte, polices système, échappement natif de Vue | Front | En-têtes `vite preview` |
| Lecture par un autre site | CORS ouvert | Même origine (proxy, BFF), aucun en-tête CORS | Back | ZAP 10098 |

## 4. Décisions de conception

**BFF plutôt qu'un appel direct à MediSlot.** Le navigateur ne peut pas garder un secret. Le back garde le secret OAuth, applique les règles (rôle, limite d'essais) et réduit les réponses. Une pharmacie compromise se révoque seule, car chaque pharmacie a son client OAuth.

**Code de 12 caractères.** Un code à 4 chiffres a 10 000 valeurs. Avec 32 signes et 12 positions, on a 32¹² ≈ 2⁶⁰ valeurs. L'alphabet exclut 0, O, 1 et I pour éviter les erreurs à la dictée. L'affichage par groupes de quatre facilite la saisie.

**UUID et code redonné.** L'UUID empêche l'énumération ; le code redonné fait qu'un identifiant vu passer ne suffit pas pour délivrer.

**Erreurs problem+json (RFC 9457).** Le `type` est stable et lisible par une machine ; le `title` est le message affiché. Le front réagit au `type`, pas au texte : on peut changer un message sans casser le front. Même code 410, deux types distincts : `expiree` et `annulee`. Même code 409, deux types : `deja-delivree` et `trop-tot`.

**Idempotence.** La clé est générée par le back pour chaque délivrance et réutilisée en cas de nouvel essai réseau. Une clé réutilisée avec un autre corps répond 409 `/erreurs/idempotence`. Un 422 serait plus courant, mais Prism renverrait alors cet exemple pour tout corps invalide.

**État du front en mémoire.** Rien dans l'adresse ni dans le stockage du navigateur. Un rechargement ramène à l'écran 3 : c'est voulu.

**Contrat d'abord.** Les contrats sont écrits avant le code. Prism les rend appelables tout de suite, ce qui permet au front d'avancer sans le back.

## 5. Ce que le vrai back devra faire

Prism n'a pas d'état. Ces règles sont décrites dans les contrats et devront être codées et testées sur le vrai back :

- **Sessions** : cookie `SESSION` `HttpOnly`, `Secure`, `SameSite=Strict`, durée courte, rattaché à une personne, un rôle et un RPPS.
- **Limite d'essais** : compter les codes incorrects par session et par poste ; au-delà d'un seuil, 429 avec `Retry-After` croissant.
- **Rôles** : 403 pour la délivrance si le rôle n'est pas PHARMACIEN.
- **Jeton OAuth** : le garder en cache jusqu'à son expiration ; ne jamais le renvoyer au front.
- **Idempotence** : une clé par délivrance, conservée pour les nouveaux essais.
- **Journal d'audit** : qui a délivré quoi, quand, avec quel résultat. Jamais le code en clair.
- **En-têtes de sécurité** : `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Cross-Origin-Resource-Policy: same-origin`, aucun en-tête CORS (les deux alertes ZAP).
- **404 identique** pour une ordonnance inexistante ou appartenant à un autre médecin.

## 6. Qualité et contrôles automatiques

| Contrôle | Outil | Commande | Résultat |
|---|---|---|---|
| Contrats valides | Redocly | `npm run lint` | 0 erreur |
| Contrats appelables, refus attendus | Prism + script | `npm run verifier` | 39 / 39 |
| Règles du front | Vitest | `cd front && npm test` | tests verts |
| Scan dynamique | OWASP ZAP | `npm run zap` | 0 FAIL, 2 WARN (Prism) |
| Secrets | gitleaks | `npm run gitleaks` | dernier scan de `dist` propre |
| Tout, à chaque push | GitHub Actions | `ci/ci.yml`, à placer dans `.github/workflows/` | |
