import { describe, it, expect, vi, afterEach } from "vitest";
import { rechercher, delivrer, demanderValidation, lireMoi, ErreurApi, lireRetryAfter } from "../src/api.js";

function reponse(statut, corps, entetes = {}) {
  const type = statut >= 400 ? "application/problem+json" : "application/json";
  return new Response(corps === undefined ? null : JSON.stringify(corps), {
    status: statut,
    headers: { "Content-Type": type, ...entetes },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("appels au back du comptoir", () => {
  it("la recherche envoie le code seul, dans le corps d'un POST, sur la même origine", async () => {
    const fetch = vi.fn().mockResolvedValue(reponse(200, { id: "x" }));
    vi.stubGlobal("fetch", fetch);
    await rechercher("K7QM3XWP9TDA");
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/comptoir/recherche");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ code: "K7QM3XWP9TDA" });
    expect(options.credentials).toBe("same-origin");
    expect(options.headers.Authorization).toBeUndefined();
  });

  it("la délivrance redonne le code et vise l'UUID", async () => {
    const fetch = vi.fn().mockResolvedValue(reponse(200, { statut: "DELIVREE" }));
    vi.stubGlobal("fetch", fetch);
    await delivrer("6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40", "K7QM3XWP9TDA");
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/comptoir/ordonnances/6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40/delivrance");
    expect(JSON.parse(options.body)).toEqual({ code: "K7QM3XWP9TDA" });
  });

  it("202 sans corps : la demande de validation renvoie null", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 202 })));
    expect(await demanderValidation("6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40", "K7QM3XWP9TDA")).toBeNull();
  });

  it("une erreur expose title, detail et type du problem+json", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reponse(410, {
      type: "/erreurs/annulee", title: "Le prescripteur a annulé cette ordonnance.",
      detail: "Ne délivrez pas. Orientez le patient vers son médecin.", status: 410,
    })));
    const erreur = await delivrer("6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40", "K7QM3XWP9TDA").catch((e) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur.statut).toBe(410);
    expect(erreur.type).toBe("/erreurs/annulee");
    expect(erreur.title).toBe("Le prescripteur a annulé cette ordonnance.");
    expect(erreur.detail).toBe("Ne délivrez pas. Orientez le patient vers son médecin.");
  });

  it("429 : lit Retry-After", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reponse(429, {
      type: "/erreurs/trop-d-essais", title: "Trop de codes incorrects. Réessayez dans une minute.", status: 429,
    }, { "Retry-After": "60" })));
    const erreur = await rechercher("K7QM3XWP9TDA").catch((e) => e);
    expect(erreur.statut).toBe(429);
    expect(erreur.retryAfter).toBe(60);
  });

  it("corps d'erreur illisible : message de repli, pas de plantage", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oups", { status: 502 })));
    const erreur = await lireMoi().catch((e) => e);
    expect(erreur.title).toBe("Erreur inattendue (502). Réessayez.");
  });

  it("serveur injoignable : erreur réseau lisible", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const erreur = await lireMoi().catch((e) => e);
    expect(erreur.statut).toBe(0);
  });

  it("Retry-After en date HTTP", () => {
    const maintenant = Date.parse("2026-12-09T10:00:00Z");
    expect(lireRetryAfter("Wed, 09 Dec 2026 10:01:00 GMT", maintenant)).toBe(60);
    expect(lireRetryAfter(null)).toBeNull();
  });
});
