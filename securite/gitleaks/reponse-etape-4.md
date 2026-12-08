# F26 · Réponse à la question de l'étape 4

**Question.** Pourquoi gitleaks trouve-t-il le secret dans `.env` mais pas dans `dist`, alors qu'il y est en clair ?

**Constat** (sorties `etape-4-regles-par-defaut.txt` et `etape-3-grep-dist.txt`) :

- `gitleaks dir /repo/.env` → `leaks found: 1`
- `gitleaks dir /repo/dist` → `no leaks found`
- Dans le JavaScript compilé, le secret est entouré de ceci :

```js
"Content-Type"]="application/json"),r["X-MediSlot-Secret"]="mslt_7Qm2Xr9KdP4vB8nT1wZc6YhL3sJf5aGe";const i=
```

**Réponse.** Avec ses règles par défaut, gitleaks ne connaît pas le format `mslt_…` : aucune règle propre à un fournisseur (AWS, GitHub, Stripe…) ne le reconnaît. Il ne reste que la règle générique `generic-api-key`, qui ne cherche pas une valeur seule mais une **affectation** : un nom qui contient un mot comme `key`, `secret`, `token` ou `password`, suivi presque aussitôt de `=` ou `:`, puis d'une valeur assez aléatoire.

- Dans `.env`, la ligne `VITE_MEDISLOT_SECRET=mslt_…` a exactement cette forme : le nom contient `SECRET`, suivi de `=` et de la valeur. La règle générique se déclenche.
- Dans `dist`, Vite a remplacé `import.meta.env.VITE_MEDISLOT_SECRET` par la chaîne elle-même, et le minificateur a renommé la variable `entetes` en `r`. Le nom `VITE_MEDISLOT_SECRET` a disparu. Le seul mot-clé qui reste, « Secret », est suivi de `"]` avant le `=` : `r["X-MediSlot-Secret"]="mslt_…"`. L'expression de la règle générique n'accepte pas le `]` à cet endroit. Aucune règle ne correspond, d'où « no leaks found ».

**Conséquence.** Un secret sans préfixe connu passe inaperçu dans le code compilé. D'où la règle `medislot-secret-client` (`.gitleaks.toml`), qui reconnaît le secret à sa forme (`mslt_` suivi de 32 caractères), quel que soit ce qui l'entoure. À l'étape 5, le scan de `dist` le trouve (`leaks found: 1`, `RuleID: medislot-secret-client`).

**Suite de l'exercice.**

- Étape 6 : `.env` est retiré du dépôt (commit `29906ba retire .env`), mais le scan de l'historique retrouve le secret dans le commit `52e735a ajout du secret`. Un secret poussé est compromis : on le révoque chez MediSlot et on en demande un nouveau ; le supprimer ne suffit pas.
- Étape 7 : la ligne `X-MediSlot-Secret` est retirée de `src/api.js` et `.env` est supprimé. Après recompilation, le scan de `dist` ne trouve plus rien (`no leaks found`).

**Et surtout.** Toute variable `VITE_…` est recopiée en clair dans le JavaScript envoyé au navigateur : n'importe qui la lit avec F12. Le secret n'a rien à faire dans le front. Il vit dans le coffre du back PharmaRelais, qui l'échange contre un jeton OAuth (flux 5 du schéma).
