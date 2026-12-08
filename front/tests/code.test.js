import { describe, expect, it } from "vitest";
import { afficher, estComplet, nettoyer } from "../src/code.js";

describe("saisie du code (F13)", () => {
  it.each([
    ["k7qm3xwp9tda", "K7QM 3XWP 9TDA", "K7QM3XWP9TDA"],
    ["K7QM-3XWP 9TDA", "K7QM 3XWP 9TDA", "K7QM3XWP9TDA"],
    // Le tableau de l'énoncé affiche "4821", mais sa propre fonction nettoyer()
    // retire le "1" (hors alphabet) : on obtient "482", bouton grisé dans les deux cas.
    ["4821", "482", "482"],
  ])("%s s'affiche %s et s'envoie %s", (saisie, affiche, envoye) => {
    const code = nettoyer(saisie);
    expect(afficher(code)).toBe(affiche);
    expect(code).toBe(envoye);
  });

  it("retire les caractères ambigus 0, O, 1, I", () => {
    expect(nettoyer("0O1I K7QM")).toBe("K7QM");
  });

  it("coupe à 12 caractères", () => {
    expect(nettoyer("K7QM3XWP9TDAZZZZ")).toBe("K7QM3XWP9TDA");
  });

  it("le bouton reste grisé tant que le code a moins de 12 caractères", () => {
    expect(estComplet(nettoyer("4821"))).toBe(false);
    expect(estComplet(nettoyer("K7QM 3XWP 9TDA"))).toBe(true);
  });

  it("gère une saisie vide", () => {
    expect(nettoyer(undefined)).toBe("");
    expect(afficher("")).toBe("");
  });
});
