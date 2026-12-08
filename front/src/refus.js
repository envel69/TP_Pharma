// Lecture d'une erreur problem+json à l'écran 4 (F19, F23).
// Le front réagit au `type` et au code HTTP, jamais au texte du message.

export const TYPES = {
  annulee: "/erreurs/annulee",
  expiree: "/erreurs/expiree",
  dejaDelivree: "/erreurs/deja-delivree",
  tropTot: "/erreurs/trop-tot",
};

/**
 * @returns {{ badge: string|null, retirerBouton: boolean }}
 *   badge : nouvel état affiché en haut de l'ordonnance (null : inchangé).
 */
export function interpreterRefus(statut, type) {
  switch (statut) {
    case 410:
      return {
        badge: type === TYPES.annulee ? "Annulée" : type === TYPES.expiree ? "Expirée" : "Bloquée",
        retirerBouton: true,
      };
    case 409:
      return {
        badge: type === TYPES.tropTot ? "Trop tôt" : "Déjà délivrée",
        retirerBouton: true,
      };
    case 404:
      return { badge: "Introuvable", retirerBouton: true };
    default:
      // 400, 403, 429, 5xx : le message s'affiche, l'état de l'ordonnance ne change pas.
      return { badge: null, retirerBouton: false };
  }
}
