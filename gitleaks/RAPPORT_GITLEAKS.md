# F26 · Exercice gitleaks : provoquer une fuite, la détecter, la corriger

Travail sur une copie du front ([../essai-fuite/](../essai-fuite/)), dans un dépôt Git d'essai. Le secret est fictif.
Tout l'exercice est rejoué par [exercice-gitleaks.ps1](exercice-gitleaks.ps1) :

```powershell
powershell -ExecutionPolicy Bypass -File gitleaks\exercice-gitleaks.ps1
```

## Sorties à rendre

| Étape | Résultat | Sortie |
|---|---|---|
| 3. Constater | le secret est **en clair** dans le JavaScript compilé : `r["X-MediSlot-Secret"]="mslt_7Qm2…"` | [etape3_constater.txt](etape3_constater.txt) |
| 4. Règles par défaut | `.env` → **leaks found: 1** (règle `generic-api-key`) ; `dist` → **no leaks found** | [etape4_regles_par_defaut.txt](etape4_regles_par_defaut.txt) |
| 5. Règle MediSlot | `dist` → **RuleID: medislot-secret-client, leaks found: 1** | [etape5_regle_medislot.txt](etape5_regle_medislot.txt) |
| 6. Historique | `.env` retiré du dépôt, mais l'historique → **File: .env, Commit: celui de « ajout du secret », leaks found: 1** | [etape6_historique.txt](etape6_historique.txt) |
| 7. Corriger | ligne `X-MediSlot-Secret` et `.env` supprimés, rebuild → **no leaks found** | [etape7_correction.txt](etape7_correction.txt) |
| Front livré | `front/dist` et `front/src` → **no leaks found** | [scan_front_livre.txt](scan_front_livre.txt) |

Fichier de règles : [.gitleaks.toml](.gitleaks.toml).

## Réponse à la question de l'étape 4

**Pourquoi gitleaks trouve-t-il le secret dans `.env` mais pas dans `dist`, alors qu'il y est en clair ?**

Les règles par défaut ne connaissent pas le format `mslt_` : ce n'est pas un fournisseur connu (AWS, GitHub, Stripe…). Seule la règle générique `generic-api-key` peut le trouver. Elle ne regarde pas la valeur seule : elle cherche un **nom** évocateur (`secret`, `key`, `token`, `password`…) suivi directement d'une affectation (`=`, `:`), puis une valeur à forte entropie.

- Dans `.env`, ce contexte existe : `VITE_MEDISLOT_SECRET=mslt_…`. Le nom contient `SECRET`, suivi de `=` : la règle se déclenche.
- Dans `dist`, Vite a **remplacé** `import.meta.env.VITE_MEDISLOT_SECRET` par la valeur littérale au moment du build, puis le minifieur a raccourci les noms de variables. Autour du secret, il ne reste que :

  ```
  r["X-MediSlot-Secret"]="mslt_7Qm2Xr9KdP4vB8nT1wZc6YhL3sJf5aGe"
  ```

  Le nom `VITE_MEDISLOT_SECRET` a disparu. Il reste bien le mot `Secret` dans le nom de l'en-tête, mais il est suivi de `"]=` : la règle générique n'accepte pas ces caractères entre le nom et la valeur. Elle ne voit donc plus d'affectation de secret, alors que la valeur est en clair et lisible par n'importe qui avec F12.

**Conclusion** : une détection fondée sur le contexte ne suffit pas sur du code compilé. Il faut une règle qui reconnaît le **format même** du secret (`mslt_[A-Za-z0-9]{32}`, avec le mot-clé `mslt_`). C'est la règle de l'étape 5, qui trouve alors le secret dans `dist`.

## Ce qu'il faut retenir

- **Une variable `VITE_…` est publique par construction** : Vite la recopie en clair dans le JavaScript envoyé au navigateur.
- **Supprimer le fichier ne suffit pas** (étape 6) : `.env` a disparu du dépôt, mais il reste dans l'historique Git. Un secret qui a été poussé est compromis : on le **révoque chez MediSlot** et on en demande un nouveau. Réécrire l'historique ne suffit pas, car des copies du dépôt existent peut-être déjà.
- **Le secret n'a rien à faire dans le front** : il vit dans le coffre du back PharmaRelais, qui l'échange contre un jeton OAuth (étape 5, flux 5 du schéma). Le front n'appelle que `/api/comptoir/*` avec son cookie de session.
