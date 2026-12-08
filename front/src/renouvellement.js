// Règles d'affichage du renouvellement (F22).
// Ce contrôle évite un clic inutile ; c'est le 409 /erreurs/trop-tot du back qui protège.
import { dateFr } from "./dates.js";

/**
 * @param {{total:number, effectuees:number, prochaineDes:string}} r
 * @param {string} aujourdhui date ISO "AAAA-MM-JJ"
 */
export function etatRenouvellement(r, aujourdhui) {
  const total = r?.total ?? 1;
  const effectuees = r?.effectuees ?? 0;
  const rang = effectuees + 1;
  const renouvelable = total > 1;
  const termine = effectuees >= total;
  // La première délivrance ne dépend pas de la date : seuls les renouvellements attendent.
  const tropTot = !termine && effectuees > 0 && aujourdhui < r.prochaineDes;
  const possible = !termine && !tropTot;

  let message = "";
  if (renouvelable && termine) message = `Les ${total} délivrances ont été effectuées.`;
  else if (renouvelable && tropTot) message = `Pas avant le ${dateFr(r.prochaineDes)}`;
  else if (renouvelable && effectuees > 0)
    message = `Délivrance ${rang} sur ${total} · Possible depuis le ${dateFr(r.prochaineDes)}`;
  else if (renouvelable) message = `Délivrance ${rang} sur ${total}`;

  return {
    renouvelable,
    total,
    effectuees,
    rang,
    possible,
    tropTot,
    termine,
    message,
    suffixeBouton: renouvelable ? ` (${rang}/${total})` : "",
  };
}
