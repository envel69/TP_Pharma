import { describe, it, expect } from "vitest";
import { nettoyer, afficher, estComplet } from "../src/code.js";

// Tableau de F13
describe("saisie du code (F13)", () => {
  it.each([
    ["k7qm3xwp9tda", "K7QM 3XWP 9TDA", "K7QM3XWP9TDA"],
    ["K7QM-3XWP 9TDA", "K7QM 3XWP 9TDA", "K7QM3XWP9TDA"],
  ])("%s s'affiche %s et s'envoie %s", (saisie, affiche, envoye) => {
    const code = nettoyer(saisie);
    expect(afficher(code)).toBe(affiche);
    expect(code).toBe(envoye);
  });

  // L'énoncé affiche « 4821 » pour la saisie « 4821 » ; avec l'alphabet imposé, le 1 est retiré.
  it("4821 : le 1 est retiré, le bouton reste grisé", () => {
    expect(afficher(nettoyer("4821"))).toBe("482");
    expect(estComplet(nettoyer("4821"))).toBe(false);
  });

  it("grise le bouton sous 12 caractères", () => {
    expect(estComplet(nettoyer("4821"))).toBe(false);
    expect(estComplet(nettoyer("k7qm 3xwp 9tda"))).toBe(true);
  });

  it("retire les caractères ambigus 0, O, 1, I", () => {
    expect(nettoyer("O0I1K7QM")).toBe("K7QM");
  });

  it("coupe à 12 caractères", () => {
    expect(nettoyer("K7QM3XWP9TDAZZZZ")).toBe("K7QM3XWP9TDA");
  });

  it("affiche une saisie vide sans erreur", () => {
    expect(afficher("")).toBe("");
  });
});
