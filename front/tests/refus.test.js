import { describe, it, expect } from "vitest";
import { interpreterRefus } from "../src/refus.js";

// F19 et F23 : le front décide avec le code et le `type`, jamais avec le texte.
describe("refus à l'écran 4", () => {
  it("410 annulée : badge « Annulée », bouton retiré", () => {
    expect(interpreterRefus(410, "/erreurs/annulee")).toEqual({ badge: "Annulée", retirerBouton: true });
  });
  it("410 expirée : badge « Expirée », bouton retiré", () => {
    expect(interpreterRefus(410, "/erreurs/expiree")).toEqual({ badge: "Expirée", retirerBouton: true });
  });
  it("410 d'un type inconnu : « Bloquée »", () => {
    expect(interpreterRefus(410, "/erreurs/autre").badge).toBe("Bloquée");
  });
  it("409 déjà délivrée : bouton retiré", () => {
    expect(interpreterRefus(409, "/erreurs/deja-delivree")).toEqual({ badge: "Déjà délivrée", retirerBouton: true });
  });
  it("409 trop tôt : type distinct", () => {
    expect(interpreterRefus(409, "/erreurs/trop-tot").badge).toBe("Trop tôt");
  });
  it("403 : message affiché, l'ordonnance ne change pas d'état", () => {
    expect(interpreterRefus(403, "/erreurs/role")).toEqual({ badge: null, retirerBouton: false });
  });
});
