import { describe, expect, it } from "vitest";
import { etatRenouvellement } from "../src/renouvellement.js";
import { aujourdhuiIso, dateFr, dateHeureFr } from "../src/dates.js";

const LE_09_12 = "2026-12-09";

describe("renouvellement (F22)", () => {
  it("ordonnance simple : rien de plus, bouton « Délivrer »", () => {
    const e = etatRenouvellement({ total: 1, effectuees: 0, prochaineDes: "2026-12-08" }, LE_09_12);
    expect(e.renouvelable).toBe(false);
    expect(e.possible).toBe(true);
    expect(e.message).toBe("");
    expect(e.suffixeBouton).toBe("");
  });

  it("délivrance 2 sur 3 possible depuis le 04/12", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 1, prochaineDes: "2026-12-04" }, LE_09_12);
    expect(e.possible).toBe(true);
    expect(e.message).toBe("Délivrance 2 sur 3 · Possible depuis le 04/12/2026");
    expect(e.suffixeBouton).toBe(" (2/3)");
  });

  it("trop tôt : pas de bouton, « Pas avant le 04/01/2027 »", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 2, prochaineDes: "2027-01-04" }, LE_09_12);
    expect(e.possible).toBe(false);
    expect(e.tropTot).toBe(true);
    expect(e.message).toBe("Pas avant le 04/01/2027");
  });

  it("la première délivrance ne dépend pas de la date", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 0, prochaineDes: "2027-01-04" }, LE_09_12);
    expect(e.possible).toBe(true);
    expect(e.message).toBe("Délivrance 1 sur 3");
  });

  it("le jour même de prochaineDes, c'est possible", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 1, prochaineDes: LE_09_12 }, LE_09_12);
    expect(e.possible).toBe(true);
  });

  it("toutes les délivrances faites : plus de bouton", () => {
    const e = etatRenouvellement({ total: 3, effectuees: 3, prochaineDes: "2027-02-04" }, LE_09_12);
    expect(e.possible).toBe(false);
    expect(e.termine).toBe(true);
  });
});

describe("dates", () => {
  it("formate une date calendaire sans décalage de fuseau", () => {
    expect(dateFr("2026-12-08")).toBe("08/12/2026");
  });
  it("formate un instant à l'heure de Paris", () => {
    expect(dateHeureFr("2026-12-09T10:42:00+01:00")).toEqual({ date: "09/12/2026", heure: "10", minute: "42" });
    expect(dateHeureFr("2026-12-09T09:42:00Z")).toEqual({ date: "09/12/2026", heure: "10", minute: "42" });
  });
  it("donne la date du jour à Paris", () => {
    expect(aujourdhuiIso(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
  });
});
