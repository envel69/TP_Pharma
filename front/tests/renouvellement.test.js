import { describe, it, expect } from "vitest";
import { etatRenouvellement, messageApresDelivrance, apresDelivrance } from "../src/renouvellement.js";
import { dateDuJour } from "../src/dates.js";

const LE_9_DECEMBRE = "2026-12-09";

// Tableau de F22
describe("renouvellement à l'écran 4 (F22)", () => {
  it("ordonnance simple : rien de plus, bouton « Délivrer »", () => {
    const e = etatRenouvellement({ total: 1, effectuees: 0, prochaineDes: "2026-12-08" }, LE_9_DECEMBRE);
    expect(e.multiple).toBe(false);
    expect(e.possible).toBe(true);
    expect(e.suffixe).toBe("");
    expect(e.message).toBe("");
  });

  it("2 sur 3, date passée : possible, bouton « Délivrer (2/3) »", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 1, prochaineDes: "2026-12-04" }, LE_9_DECEMBRE);
    expect(e.titre).toBe("Délivrance 2 sur 3");
    expect(e.message).toBe("Possible depuis le 04/12/2026");
    expect(e.possible).toBe(true);
    expect(`Délivrer${e.suffixe}`).toBe("Délivrer (2/3)");
  });

  it("3 sur 3, trop tôt : bandeau orange, pas de bouton", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 2, prochaineDes: "2027-01-04" }, LE_9_DECEMBRE);
    expect(e.possible).toBe(false);
    expect(e.ton).toBe("alerte");
    expect(e.message).toBe("Pas avant le 04/01/2027");
  });

  it("la première délivrance ne dépend pas de la date", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 0, prochaineDes: "2027-05-01" }, LE_9_DECEMBRE);
    expect(e.possible).toBe(true);
  });

  it("le jour même de prochaineDes, c'est possible", () => {
    expect(etatRenouvellement({ total: 3, effectuees: 1, prochaineDes: LE_9_DECEMBRE }, LE_9_DECEMBRE).possible).toBe(true);
  });

  it("toutes les délivrances faites : plus de bouton", () => {
    expect(etatRenouvellement({ total: 3, effectuees: 3, prochaineDes: "2027-01-04" }, LE_9_DECEMBRE).possible).toBe(false);
  });
});

describe("message après délivrance (F19, F22)", () => {
  it("renouvellement", () => {
    expect(
      messageApresDelivrance({
        statut: "A_RENOUVELER", numero: 2, restantes: 1,
        delivreeLe: "2026-12-09T10:42:00+01:00", prochaineDes: "2027-01-04",
      }),
    ).toBe("Délivrance 2 enregistrée le 09/12/2026 10:42. Reste 1 délivrance(s), la prochaine à partir du 04/01/2027.");
  });

  it("ordonnance simple", () => {
    expect(messageApresDelivrance({ statut: "DELIVREE", numero: 1, restantes: 0, delivreeLe: "2026-12-09T10:42:00+01:00" }))
      .toBe("Délivrée le 09/12/2026 à 10 h 42");
  });

  it("heure ramenée à Paris quand le serveur répond en UTC", () => {
    expect(messageApresDelivrance({ statut: "DELIVREE", numero: 1, restantes: 0, delivreeLe: "2026-12-09T09:42:00Z" }))
      .toBe("Délivrée le 09/12/2026 à 10 h 42");
  });

  it("met à jour le compteur après la délivrance", () => {
    const r = apresDelivrance({ total: 3, effectuees: 1, prochaineDes: "2026-12-04" }, { numero: 2, prochaineDes: "2027-01-04" });
    expect(r).toEqual({ total: 3, effectuees: 2, prochaineDes: "2027-01-04" });
  });
});

describe("date du jour à Paris", () => {
  it("passe au lendemain à minuit heure de Paris, pas UTC", () => {
    expect(dateDuJour(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
  });
});
