import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory } from "vue-router";
import App from "../src/App.vue";
import { creerRouteur } from "../src/router.js";
import { oublier, ordonnanceCourante } from "../src/memoire.js";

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

const json = (status, corps, entetes = {}) =>
  new Response(corps === undefined ? null : JSON.stringify(corps), {
    status,
    headers: { "Content-Type": status >= 400 ? "application/problem+json" : "application/json", ...entetes },
  });

/** Simule le back : une fonction par fin d'adresse. */
function simulerBack(routes) {
  const f = vi.fn(async (url) => {
    for (const [motif, reponse] of Object.entries(routes)) if (url.endsWith(motif)) return reponse();
    return json(404, { type: "/erreurs/introuvable", title: "?", status: 404 });
  });
  vi.stubGlobal("fetch", f);
  return f;
}

async function monter(adresse) {
  const routeur = creerRouteur(createMemoryHistory());
  routeur.push(adresse);
  await routeur.isReady();
  const w = mount(App, { global: { plugins: [routeur] }, attachTo: document.body });
  await flushPromises();
  return { w, routeur };
}

async function chercher(w, saisie = CODE) {
  await w.find("#code").setValue(saisie);
  await w.find("form").trigger("submit");
  await flushPromises();
}

beforeEach(() => vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  oublier();
  document.body.innerHTML = "";
});

describe("écran 3 · comptoir", () => {
  it("n'affiche aucune liste et n'appelle aucune route de liste (F14)", async () => {
    const f = simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { w } = await monter("/comptoir");
    expect(w.text()).not.toMatch(/En attente/);
    expect(f.mock.calls.map(([u]) => u)).toEqual(["/api/comptoir/moi"]);
  });

  it("formate le code par 4 et grise le bouton sous 12 caractères (F13)", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { w } = await monter("/comptoir");
    const champ = w.find("#code");
    await champ.setValue("4821");
    expect(w.find("button[type=submit]").attributes("disabled")).toBeDefined();
    await champ.setValue("k7qm-3xwp 9tda");
    expect(champ.element.value).toBe("K7QM 3XWP 9TDA");
    expect(w.find("button[type=submit]").attributes("disabled")).toBeUndefined();
  });

  it("envoie le code sans espace et ouvre /comptoir/ordonnance sans identifiant (F16)", async () => {
    const f = simulerBack({ "/moi": () => json(200, PHARMACIEN), "/recherche": () => json(200, ORDONNANCE) });
    const { w, routeur } = await monter("/comptoir");
    await chercher(w, "K7QM 3XWP 9TDA");
    expect(JSON.parse(f.mock.calls[1][1].body)).toEqual({ code: CODE });
    expect(routeur.currentRoute.value.fullPath).toBe("/comptoir/ordonnance");
    expect(ordonnanceCourante.value.ordonnance.id).toBe(ORDONNANCE.id);
  });

  it.each([
    [400, "Demande invalide"],
    [404, "Aucune ordonnance ne correspond à ce code."],
    [409, "Cette ordonnance a déjà été délivrée."],
    [410, "Cette ordonnance n'est plus valable."],
  ])("affiche le title reçu sur %i, bouton actif (F15)", async (status, title) => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN), "/recherche": () => json(status, { type: "/x", title, status }) });
    const { w } = await monter("/comptoir");
    await chercher(w);
    expect(w.find("#message-code").text()).toContain(title);
    expect(w.find("button[type=submit]").attributes("disabled")).toBeUndefined();
  });

  it("sur 429, bloque le bouton pendant Retry-After secondes avec un décompte (F15)", async () => {
    simulerBack({
      "/moi": () => json(200, PHARMACIEN),
      "/recherche": () =>
        json(429, { type: "/erreurs/trop-d-essais", title: "Trop de codes incorrects. Réessayez dans une minute.", status: 429 }, { "Retry-After": "3" }),
    });
    const { w } = await monter("/comptoir");
    await chercher(w);
    const bouton = () => w.find("button[type=submit]");
    expect(w.find("#message-code").text()).toContain("Trop de codes incorrects");
    expect(bouton().attributes("disabled")).toBeDefined();
    expect(bouton().text()).toBe("Rechercher (3 s)");
    vi.advanceTimersByTime(1000);
    await flushPromises();
    expect(bouton().text()).toBe("Rechercher (2 s)");
    vi.advanceTimersByTime(2000);
    await flushPromises();
    expect(bouton().attributes("disabled")).toBeUndefined();
  });

  it("sur 401, renvoie vers l'écran de connexion", async () => {
    simulerBack({ "/moi": () => json(401, { type: "/erreurs/session", title: "Reconnectez-vous", status: 401 }) });
    const { routeur } = await monter("/comptoir");
    expect(routeur.currentRoute.value.name).toBe("connexion");
  });

  it("au rechargement de /comptoir/ordonnance (mémoire vide), revient à l'écran 3 (F16)", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { routeur } = await monter("/comptoir/ordonnance");
    expect(routeur.currentRoute.value.name).toBe("comptoir");
  });

  it("l'ancienne adresse /ordonnances/3187 n'existe plus", async () => {
    simulerBack({ "/moi": () => json(200, PHARMACIEN) });
    const { routeur } = await monter("/ordonnances/3187");
    expect(routeur.currentRoute.value.name).toBe("comptoir");
  });
});
