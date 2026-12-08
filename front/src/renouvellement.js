// Ordonnance à renouveler (F22) et message après délivrance (F19, F22).
// Ce contrôle évite un clic inutile ; c'est le 409 /erreurs/trop-tot du back qui protège.
import { formaterDate, partiesDateHeure } from "./dates.js";

/**
 * @param {{total:number, effectuees:number, prochaineDes:string}} r  objet `renouvellement` de la réponse
 * @param {string} aujourdHui  "AAAA-MM-JJ"
 */
export function etatRenouvellement(r, aujourdHui) {
  const total = r?.total ?? 1;
  const effectuees = r?.effectuees ?? 0;
  const multiple = total > 1;

  if (effectuees >= total) {
    return { multiple, total, effectuees, rang: total, possible: false, titre: "", message: "Toutes les délivrances ont été faites.", ton: "info", suffixe: "" };
  }

  const rang = effectuees + 1;
  if (!multiple) {
    return { multiple, total, effectuees, rang, possible: true, titre: "", message: "", ton: null, suffixe: "" };
  }

  // La première délivrance ne dépend pas de la date : seuls les renouvellements attendent.
  const possible = effectuees === 0 || !r.prochaineDes || r.prochaineDes <= aujourdHui;
  let message = "";
  if (!possible) message = `Pas avant le ${formaterDate(r.prochaineDes)}`;
  else if (effectuees > 0) message = `Possible depuis le ${formaterDate(r.prochaineDes)}`;

  return {
    multiple,
    total,
    effectuees,
    rang,
    possible,
    titre: `Délivrance ${rang} sur ${total}`,
    message,
    ton: possible ? null : "alerte",
    suffixe: ` (${rang}/${total})`,
  };
}

/** Texte du bandeau après un 200 de la délivrance. */
export function messageApresDelivrance(resultat) {
  const { date, heure, minute } = partiesDateHeure(resultat.delivreeLe);
  if (resultat.statut === "A_RENOUVELER") {
    const suite = resultat.prochaineDes ? `, la prochaine à partir du ${formaterDate(resultat.prochaineDes)}` : "";
    return `Délivrance ${resultat.numero} enregistrée le ${date} ${heure}:${minute}. Reste ${resultat.restantes} délivrance(s)${suite}.`;
  }
  return `Délivrée le ${date} à ${heure} h ${minute}`;
}

/** Renouvellement mis à jour après une délivrance réussie (pour l'affichage). */
export function apresDelivrance(r, resultat) {
  return {
    total: r?.total ?? 1,
    effectuees: resultat.numero,
    prochaineDes: resultat.prochaineDes ?? r?.prochaineDes,
  };
}
