import { afterEach, describe, expect, it, vi } from "vitest";
import { rechercher } from "../src/api.js";

const repondre = (status, corps, entetes = {}) =>
  vi.fn().mockResolvedValue(
    new Response(corps === undefined ? null : JSON.stringify(corps), {
      status,
      headers: { "Content-Type": status >= 400 ? "application/problem+json" : "application/json", ...entetes },
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("client de l'API du comptoir", () => {
  it("envoie le code seul, sans espace, en POST sur la même origine", async () => {
    const f = repondre(200, { id: "x" });
    vi.stubGlobal("fetch", f);
    await rechercher("K7QM3XWP9TDA");
    const [url, options] = f.mock.calls[0];
    expect(url).toBe("/api/comptoir/recherche");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ code: "K7QM3XWP9TDA" });
    expect(options.credentials).toBe("same-origin");
  });

  it("n'envoie aucune clé ni aucun secret dans les en-têtes", async () => {
    const f = repondre(200, {});
    vi.stubGlobal("fetch", f);
    await rechercher("K7QM3XWP9TDA");
    const entetes = Object.keys(f.mock.calls[0][1].headers).map((e) => e.toLowerCase());
    expect(entetes).not.toContain("authorization");
    expect(entetes.some((e) => e.includes("secret") || e.includes("key"))).toBe(false);
  });

  it("renvoie le problem+json tel quel (title affiché, type lu)", async () => {
    vi.stubGlobal(
      "fetch",
      repondre(404, { type: "/erreurs/introuvable", title: "Aucune ordonnance ne correspond à ce code.", status: 404 }),
    );
    const r = await rechercher("K7QM3XWP9TDA");
    expect(r.ok).toBe(false);
    expect(r.probleme.type).toBe("/erreurs/introuvable");
    expect(r.probleme.title).toBe("Aucune ordonnance ne correspond à ce code.");
  });

  it("lit Retry-After sur un 429", async () => {
    vi.stubGlobal(
      "fetch",
      repondre(429, { type: "/erreurs/trop-d-essais", title: "Trop de codes incorrects.", status: 429 }, { "Retry-After": "60" }),
    );
    const r = await rechercher("K7QM3XWP9TDA");
    expect(r.status).toBe(429);
    expect(r.retryAfter).toBe(60);
  });

  it("transforme une panne réseau en message affichable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const r = await rechercher("K7QM3XWP9TDA");
    expect(r.ok).toBe(false);
    expect(r.probleme.title).toMatch(/serveur ne répond pas/);
  });
});
