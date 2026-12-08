# Défauts de sécurité des maquettes

L'énoncé annonce « au moins quatre défauts, non signalés ». En voici huit, avec l'endroit où chacun se ferme : dans le contrat, dans le front, ou dans les deux. Les images ne sont pas corrigées.

| # | Écran | Défaut | Risque | Fermé dans | Comment | Preuve |
|---|---|---|---|---|---|---|
| 1 | 2, 3 | Code à 4 chiffres (« 4821 ») | 10 000 combinaisons : on devine le code d'un autre patient et on obtient ses médicaments (traitement coûteux, stupéfiant). | Contrat + front | Code de 12 caractères `^[A-HJ-NP-Z2-9]{12}$` (environ 60 bits), limite d'essais 429 avec `Retry-After`, champ du front à 12 caractères groupés par quatre. | F4, F9, F13, F15 |
| 2 | 3 | Liste « En attente à Lyon (12) » | N'importe quel employé voit les traitements de tous les patients du quartier, sans que le patient soit là. | Contrat + front | Aucune route de liste dans le contrat (Prism répond 404) ; la colonne disparaît de l'écran 3. Seul le code ouvre une ordonnance. | F7, F14 |
| 3 | 2, 4 | Identifiant séquentiel dans l'adresse (`/ordonnances/3187`) | On énumère 3186, 3188… (IDOR) ; l'adresse reste dans l'historique, les captures, les journaux. | Contrat + front | `id` en UUID, et le code redonné dans le corps de chaque délivrance ; l'écran 4 est à `/comptoir/ordonnance`, l'ordonnance reste en mémoire, un rechargement ramène à l'écran 3. | F5, F16 |
| 4 | 4 | Téléphone du patient et motif de consultation affichés en pharmacie | Fuite de données de santé, devant les autres clients ; le pharmacien n'en a pas besoin. | Contrat + front | Schéma de réponse dédié `OrdonnancePourDelivrance`, fermé (`additionalProperties: false`) : ni téléphone, ni adresse, ni n° de sécurité sociale, ni motif. L'écran n'affiche que ce que la réponse contient. | F2, F17 |
| 5 | 4 | Le préparateur (Léo Garcia) a le bouton « Délivrer » | Délivrance sans contrôle pharmaceutique. | Contrat + front | Rôle lu sur `/moi` ; préparateur : « Demander la validation » (202). Le back refuse la délivrance au préparateur (403), et le front sait afficher ce 403 même si le bouton est caché. | F1, F6, F18, F19 |
| 6 | 1 | Liste déroulante « Médecin prescripteur » | Un médecin émet une ordonnance au nom d'un confrère (usurpation de prescripteur). | Contrat médecin | Le corps de `POST /api/medecin/rendez-vous/{id}/ordonnances` ne contient ni prescripteur, ni patient, ni statut (`additionalProperties: false`) : ils viennent de la session `SESSION_PRO` et du rendez-vous. Prism refuse un `prescripteurId` glissé (400). | `medislot-medecin.openapi.json` |
| 7 | 4 | Le code est affiché en titre (« Ordonnance 4821 ») | Le code, secret du patient, s'affiche à l'écran et dans les captures. | Front | L'écran 4 n'affiche ni le code ni l'identifiant : titre « Ordonnance ». | F17 |
| 8 | 3, 4 | Requête de délivrance rejouable | Double clic ou coupure réseau : deux délivrances, renouvellement suivant refusé à tort. | Contrat partenaire + front | `Idempotency-Key` obligatoire côté MediSlot (une par délivrance) ; bouton désactivé pendant l'envoi côté front. | F11 |

## Ce qui n'est pas un défaut

- Écran 5 sans nom de pharmacie : voulu, le médecin n'a pas à savoir où la patiente se sert (elle choisit sa pharmacie).
- Motif de l'annulation : il reste chez MediSlot. Le comptoir reçoit seulement `/erreurs/annulee`, « Ne délivrez pas. Orientez le patient vers son médecin. »
- Le 409 « déjà délivrée » ne dit ni où ni quand.

## Ce que Prism ne peut pas prouver

Prism n'a pas d'état. Ces règles sont décrites dans les contrats mais ne se vérifient que sur le vrai back :

- la limite d'essais (429) après N codes faux ;
- le 403 du préparateur selon la vraie session (Prism renvoie 403 seulement si on le force) ;
- la double délivrance (idempotence) et la course annulation / délivrance (verrou de ligne côté MediSlot) ;
- le 404 d'une ordonnance d'un autre médecin.
