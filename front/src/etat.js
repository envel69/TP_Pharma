// État du comptoir, en mémoire seulement (F16) : rien dans l'adresse, rien
// dans le stockage du navigateur. Un rechargement de la page vide tout.
import { reactive } from "vue";

export const etat = reactive({
  moi: null, // { nom, role, pharmacie }
  ordonnance: null, // réponse de POST /api/comptoir/recherche
  code: "", // redonné à la délivrance
});

export function oublierOrdonnance() {
  etat.ordonnance = null;
  etat.code = "";
}
