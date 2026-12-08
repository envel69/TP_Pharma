# TP PharmaRelais : des écrans au contrat d'API

Mastère 2, coordination front et back.

Le but : permettre à une pharmacie de retrouver une ordonnance numérique MediSlot avec le code du patient, puis d'enregistrer la délivrance, sans exposer de données inutiles.

## Ce qui est rendu

- `pharmarelais-comptoir.openapi.json` : l'API que le front du comptoir appelle.
- `medislot-partenaire.openapi.json` : l'API MediSlot que seul le back PharmaRelais appelle.
- `medislot-medecin.openapi.json` : l'API du médecin (créer, lister et annuler ses ordonnances).
- `front/` : les écrans 3 (comptoir) et 4 (ordonnance), en Vue 3 et Vite, avec leurs tests.
- `securite/defauts-maquettes.md` : les défauts de sécurité trouvés dans les maquettes et leur correction.
- `securite/zap/` : le rapport OWASP ZAP et l'explication de chaque alerte.
- `securite/gitleaks/` : la règle `.gitleaks.toml`, les sorties de l'exercice et la réponse à la question de l'étape 4.
- `securite/sorties/verification-prism.txt` : le résultat des vérifications sur les serveurs simulés.
- `scripts/` : les scripts qui lancent les serveurs simulés, les vérifications, ZAP et gitleaks.
- `docs/dossier-technique.md` : l'architecture, les parcours, le modèle de menaces et les décisions de conception.
- `ci/ci.yml` : la chaîne d'intégration continue (GitHub Actions) qui relance tous les contrôles.

## Prérequis

- Node.js 18 ou plus.
- Docker Desktop, ouvert, pour ZAP et gitleaks.

## Installation

Dans le dossier du TP :

```bash
npm install
cd front
npm install
cd ..
```

## 1. Vérifier les contrats

```bash
npm run lint
```

Résultat attendu : aucune erreur sur les trois contrats.

## 2. Lancer les serveurs simulés

```bash
npm run mocks
```

Cette commande lance Prism trois fois :

- le comptoir sur le port 4010 ;
- l'API partenaire sur le port 4011 ;
- l'API médecin sur le port 4012.

Laisser ce terminal ouvert.

## 3. Vérifier les réponses

Dans un deuxième terminal :

```bash
npm run verifier
```

Le script rejoue les exemples de l'énoncé (F1 à F11, F20, F21, F24) et contrôle chaque réponse. Le résultat est enregistré dans `securite/sorties/verification-prism.txt`.

Résultat obtenu : 39 vérifications sur 39.

## 4. Lancer le front

Les serveurs simulés doivent tourner. Dans un deuxième terminal :

```bash
cd front
npm run dev
```

Puis :

1. Ouvrir http://localhost:5173.
2. Cliquer sur « Se connecter (démo) ». Ce bouton pose le cookie `SESSION=essai` attendu par Prism. Il n'existe qu'en développement.
3. Saisir le code `K7QM 3XWP 9TDA`, puis « Rechercher ».

Pour tester les autres cas, taper une de ces lignes dans la console du navigateur (F12), puis refaire la recherche :

```js
localStorage.setItem("prefer:moi", "example=preparateur");             // rôle préparateur
localStorage.setItem("prefer:recherche", "example=renouvelable");       // ordonnance à renouveler
localStorage.setItem("prefer:recherche", "code=429");                   // trop d'essais
localStorage.setItem("prefer:delivrance", "code=403");                  // refus du rôle
localStorage.setItem("prefer:delivrance", "code=409, example=tropTot"); // renouvellement trop tôt
localStorage.setItem("prefer:delivrance", "code=410, example=annulee"); // annulée par le médecin
localStorage.clear();                                                   // retour au cas normal
```

Ces réglages n'existent qu'en développement. Ils disparaissent de la version compilée.

## 5. Tests du front

```bash
cd front
npm test
```

Les tests couvrent la saisie du code, le renouvellement, l'affichage des refus, les appels au back et les règles de sécurité du code.

## 6. Scan OWASP ZAP

Arrêter d'abord `npm run mocks` (Ctrl+C), puis :

```bash
npm run zap
```

Résultat obtenu : `FAIL-NEW: 0  WARN-NEW: 2  PASS: 118`. Les deux alertes viennent de Prism et sont expliquées dans `securite/zap/explication-alertes.md`.

## 7. Exercice gitleaks

```bash
npm run gitleaks
```

Le script refait les 7 étapes de F26 dans une copie `essai-fuite/`. Les sorties sont dans `securite/gitleaks/sorties/`.

Résultat obtenu : le secret est trouvé dans `.env`, pas dans `dist` avec les règles par défaut, puis trouvé avec la règle MediSlot et dans l'historique Git. Après correction, le dernier scan de `dist` ne trouve plus rien.

## 8. Intégration continue

Le fichier `ci/ci.yml` est un workflow GitHub Actions. Pour l'activer, le déplacer dans `.github/workflows/ci.yml` avant de pousser le dépôt sur GitHub. Il relance alors les contrôles à chaque push :

- lint des contrats, serveurs simulés et vérifications ;
- tests et compilation du front, puis recherche de secrets dans `dist` ;
- recherche de secrets dans tout l'historique Git ;
- scan ZAP : il échoue sur un FAIL et tolère les deux avertissements connus de Prism.

Les sorties de l'exercice gitleaks contiennent volontairement le secret fictif de l'énoncé. `.gitleaks.toml` les exclut du scan du dépôt.

## Choix principaux

Le détail est dans `docs/dossier-technique.md`.

- **Code de l'ordonnance** : 12 caractères sans 0, O, 1 ni I. Il est impossible à deviner, et le nombre d'essais est limité (erreur 429).
- **Aucune route de liste** : une pharmacie ne voit que l'ordonnance dont on lui donne le code.
- **Corps fermés** : les requêtes n'acceptent que les champs prévus. On ne peut pas y glisser un statut ou un autre identifiant.
- **Identifiants en UUID** : le code est redemandé à chaque délivrance.
- **Réponse minimale** : ni téléphone, ni adresse, ni motif de consultation.
- **Rôles** : le préparateur demande une validation, seul le pharmacien délivre (erreur 403 sinon).
- **Erreurs** : toutes au format `application/problem+json`. Le front affiche leur `title` et réagit à leur `type`.
- **Partenaire MediSlot** : OAuth 2 avec un client par pharmacie, et une clé d'idempotence par délivrance.
- **Médecin** : le prescripteur vient de la session, pas du formulaire. L'annulation exige un motif choisi dans une liste, et ce motif reste chez MediSlot.
- **Front** : aucune clé dans le code, aucun identifiant dans l'adresse. L'ordonnance reste en mémoire : un rechargement ramène à l'écran 3.

## Remarque sur l'énoncé

Le tableau de F13 indique que la saisie « 4821 » s'affiche « 4821 ». La fonction `nettoyer` donnée dans l'énoncé retire pourtant le 1, puisqu'il ne fait pas partie de l'alphabet. Le front suit la fonction et affiche « 482 ». Dans les deux cas, le bouton reste grisé.
