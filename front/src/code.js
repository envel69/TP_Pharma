// Saisie du code de l'ordonnance (F13).
// 12 caractères dans un alphabet sans signes ambigus : ni 0 ni O, ni 1 ni I.

export const LONGUEUR_CODE = 12;
const HORS_ALPHABET = /[^A-HJ-NP-Z2-9]/g;

/** Met en majuscules, retire tout caractère hors alphabet, coupe à 12. */
export const nettoyer = (saisie) =>
  String(saisie ?? "").toUpperCase().replace(HORS_ALPHABET, "").slice(0, LONGUEUR_CODE);

/** Affiche par groupes de quatre : "K7QM3XWP9TDA" -> "K7QM 3XWP 9TDA". */
export const afficher = (code) => code.match(/.{1,4}/g)?.join(" ") ?? "";

/** Le bouton « Rechercher » n'est actif qu'avec un code complet. */
export const estComplet = (code) => /^[A-HJ-NP-Z2-9]{12}$/.test(code);
