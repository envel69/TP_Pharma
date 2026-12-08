// L'ordonnance trouvée reste en mémoire du front (F16) : ni dans l'adresse,
// ni dans localStorage/sessionStorage. Un rechargement la perd : retour à l'écran 3.
import { shallowRef } from "vue";

export const ordonnanceCourante = shallowRef(null); // { ordonnance, code }

// Personne connectée, lue sur GET /api/comptoir/moi.
export const moi = shallowRef(null); // { nom, role, pharmacie }

export function garder(ordonnance, code) {
  ordonnanceCourante.value = { ordonnance, code };
}

export function oublier() {
  ordonnanceCourante.value = null;
}
