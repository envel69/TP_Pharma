// Saisie du code de l'ordonnance (F13).
// Alphabet sans signes ambigus : ni 0 ni O, ni 1 ni I.
const HORS_ALPHABET = /[^A-HJ-NP-Z2-9]/g;
export const LONGUEUR_CODE = 12;

/** Majuscules, retire tout caractère hors alphabet, coupe à 12. C'est la valeur envoyée. */
export const nettoyer = (saisie) =>
  String(saisie ?? "")
    .toUpperCase()
    .replace(HORS_ALPHABET, "")
    .slice(0, LONGUEUR_CODE);

/** Affichage par groupes de quatre : "K7QM 3XWP 9TDA". */
export const afficher = (code) => code.match(/.{1,4}/g)?.join(" ") ?? "";

/** Le bouton « Rechercher » n'est actif qu'avec un code complet. */
export const estComplet = (code) => code.length === LONGUEUR_CODE;
