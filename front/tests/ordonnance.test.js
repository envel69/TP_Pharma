import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory } from "vue-router";
import App from "../src/App.vue";
import { creerRouteur } from "../src/router.js";
import { garder, oublier, ordonnanceCourante } from "../src/memoire.js";

const ORDONNANCE = {
  id: "6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40",
  patient: { nom: "Leroy", prenom: "Camille", dateNaissance: "1991-03-14" },
  prescripteur: { nom: "Dr Julien Roche", specialite: "cardiologue", rpps: "10000000000" },
  emiseLe: "2026-12-08",
  valableJusquAu: "2027-03-08",
  lignes: [{ medicament: "Bisoprolol 2,5 mg", posologie: "1 comprimé le matin", duree: "30 jours" }],
  renouvellement: { total: 1, effectuees: 0, prochaineDes: "2026-12-08" },
};
const CODE = "K7QM3XWP9TDA";
const PHARMACIEN = { nom: "Nadia Benali", role: "PHARMACIEN", pharmacie: "Pharmacie Bellevue" };
const PREPARATEUR = { nom: "Léo Garcia", role: "PREPARATEUR", pharmacie: "Pharmacie Bellevue" };

const json = (status, corps, entetes = {}) =>
  new Response(corps === undefined ? null : JSON.stringify(corps), {
    status,
    headers: { "Content-Type": status >= 400 ? "application/problem+json" : "application/json", ...entetes },
  });

function simulerBack(routes) {
  const f = vi.fn(async (url) => {
    for (const [motif, reponse] of Object.entries(routes)) if (url.endsWith(motif)) return reponse();
    return json(404, { type: "/erreurs/introuvable", title: "?", status: 404 });
  });
  vi.stubGlobal("fetch", f);
  return f;
}

async function ouvrir(ordonnance = ORDONNANCE) {
  garder(ordonnance, CODE);
  const routeur = creerRouteur(createMemoryHistory());
  routeur.push("/comptoir/ordonnance");
  await routeur.isReady();
  const w = mount(App, { global: { plugins: [routeur] }, attachTo: document.body });
  await flushPromises();
  return { w, routeur };
}

async function cliquerAction(w) {
  await w.find("[data-test=action]").trigger("click");
  await flushPromises();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date("2026-12-09T09:00:00+01:00"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  oublier();
  document.body.innerHTML = "";
});

describe("écran 4 · ordonnance", () => {
  it("n'affiche que la réponse : ni téléphone, ni motif, ni identifiant, ni code (F17)", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { w } = await ouvrir({ ...ORDONNANCE, telephone: "06 00 00 00 00", motif: "Douleurs thoraciques" });
    const texte = w.text();
    expect(texte).toContain("Camille Leroy");
    expect(texte).toContain("né(e) le 14/03/1991");
    expect(texte).toContain("Dr Julien Roche · cardiologue");
    expect(texte).toContain("RPPS 10000000000");
    expect(texte).toContain("Émise le 08/12/2026 · valable jusqu'au 08/03/2027");
    expect(texte).toContain("Bisoprolol 2,5 mg");
    expect(texte).not.toMatch(/06 00|Douleurs|Tél|Motif/);
    expect(texte).not.toContain(ORDONNANCE.id);
    expect(texte).not.toContain(CODE);
  });

  it("pharmacien : « Délivrer » vers …/delivrance avec le code, puis bandeau (F18, F19)", async () => {
    const f = simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () =>
        json(200, { id: ORDONNANCE.id, statut: "DELIVREE", numero: 1, restantes: 0, delivreeLe: "2026-12-09T10:42:00+01:00" }),
    });
    const { w } = await ouvrir();
    expect(w.find("[data-test=action]").text()).toBe("Délivrer");
    await cliquerAction(w);
    const [url, options] = f.mock.calls.at(-1);
    expect(url).toBe(`/api/comptoir/ordonnances/${ORDONNANCE.id}/delivrance`);
    expect(JSON.parse(options.body)).toEqual({ code: CODE });
    expect(w.find("[data-test=bandeau]").text()).toContain("Délivrée le 09/12/2026 à 10 h 42");
    expect(w.find(".badge").text()).toBe("Délivrée");
    expect(w.find("[data-test=action]").exists()).toBe(false);
  });

  it("préparateur : « Demander la validation » vers …/demande-validation, 202", async () => {
    const f = simulerBack({ "/moi": () => json(200, PREPARATEUR), "/demande-validation": () => json(202) });
    const { w } = await ouvrir();
    expect(w.find("[data-test=action]").text()).toBe("Demander la validation");
    await cliquerAction(w);
    expect(f.mock.calls.at(-1)[0]).toMatch(/\/demande-validation$/);
    expect(w.find("[data-test=bandeau]").text()).toContain("Demande envoyée au pharmacien");
  });

  it("affiche le 403 du back même si le bouton ne devait pas être là (F19)", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () => json(403, { type: "/erreurs/role", title: "Seul un pharmacien peut valider la délivrance.", status: 403 }),
    });
    const { w } = await ouvrir();
    await cliquerAction(w);
    expect(w.find("[data-test=bandeau]").text()).toContain("Seul un pharmacien peut valider la délivrance.");
  });

  it("409 déjà délivrée : message et bouton retiré", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () => json(409, { type: "/erreurs/deja-delivree", title: "Cette ordonnance a déjà été délivrée.", status: 409 }),
    });
    const { w } = await ouvrir();
    await cliquerAction(w);
    expect(w.text()).toContain("Cette ordonnance a déjà été délivrée.");
    expect(w.find("[data-test=action]").exists()).toBe(false);
  });

  it("410 annulée : badge « Annulée », title et detail, bouton retiré (F23)", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () =>
        json(410, {
          type: "/erreurs/annulee",
          title: "Le prescripteur a annulé cette ordonnance.",
          detail: "Ne délivrez pas. Orientez le patient vers son médecin.",
          status: 410,
        }),
    });
    const { w } = await ouvrir();
    await cliquerAction(w);
    expect(w.find(".badge").text()).toBe("Annulée");
    expect(w.text()).toContain("Le prescripteur a annulé cette ordonnance.");
    expect(w.text()).toContain("Orientez le patient vers son médecin.");
    expect(w.find("[data-test=action]").exists()).toBe(false);
  });

  it("410 expirée : badge « Bloquée »", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () => json(410, { type: "/erreurs/expiree", title: "Cette ordonnance n'est plus valable.", status: 410 }),
    });
    const { w } = await ouvrir();
    await cliquerAction(w);
    expect(w.find(".badge").text()).toBe("Bloquée");
    expect(w.text()).toContain("Cette ordonnance n'est plus valable.");
  });

  it("renouvellement 2 sur 3 : barre, message, « Délivrer (2/3) », puis récapitulatif (F22)", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () =>
        json(200, {
          id: ORDONNANCE.id, statut: "A_RENOUVELER", numero: 2, restantes: 1,
          delivreeLe: "2026-12-09T10:42:00+01:00", prochaineDes: "2027-01-04",
        }),
    });
    const { w } = await ouvrir({ ...ORDONNANCE, renouvellement: { total: 3, effectuees: 1, prochaineDes: "2026-12-04" } });
    expect(w.find("progress").exists()).toBe(true);
    expect(w.find("[data-test=renouvellement]").text()).toContain("Délivrance 2 sur 3 · Possible depuis le 04/12/2026");
    expect(w.find("[data-test=action]").text()).toBe("Délivrer (2/3)");
    await cliquerAction(w);
    expect(w.find("[data-test=bandeau]").text()).toContain(
      "Délivrance 2 enregistrée le 09/12/2026 10:42. Reste 1 délivrance(s), la prochaine à partir du 04/01/2027.",
    );
  });

  it("renouvellement trop tôt : bandeau orange, pas de bouton (F22)", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { w } = await ouvrir({ ...ORDONNANCE, renouvellement: { total: 3, effectuees: 2, prochaineDes: "2027-01-04" } });
    expect(w.find("[data-test=trop-tot]").text()).toContain("Pas avant le 04/01/2027");
    expect(w.find("[data-test=action]").exists()).toBe(false);
  });

  it("409 trop-tot du back : title et detail affichés (F22)", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/delivrance": () =>
        json(409, {
          type: "/erreurs/trop-tot",
          title: "Le prochain renouvellement n'est pas encore possible.",
          detail: "Possible à partir du 04/01/2027.",
          status: 409,
        }),
    });
    const { w } = await ouvrir({ ...ORDONNANCE, renouvellement: { total: 3, effectuees: 1, prochaineDes: "2026-12-04" } });
    await cliquerAction(w);
    const bandeau = w.find("[data-test=bandeau]").text();
    expect(bandeau).toContain("Le prochain renouvellement n'est pas encore possible.");
    expect(bandeau).toContain("Possible à partir du 04/01/2027.");
  });

  it("« Retour » efface l'ordonnance de la mémoire", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { w, routeur } = await ouvrir();
    await w.findAll("button").find((b) => b.text() === "Retour").trigger("click");
    await flushPromises();
    expect(routeur.currentRoute.value.name).toBe("comptoir");
    expect(ordonnanceCourante.value).toBeNull();
  });
});
