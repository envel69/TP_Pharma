// Règles de sécurité du front, vérifiées sur le code source (liste « Avant de rendre »).
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const fichiers = (dossier) =>
  readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
const sources = fichiers(SRC).map((chemin) => ({ chemin, texte: readFileSync(chemin, "utf8") }));
const cherche = (motif) => sources.filter((s) => motif.test(s.texte)).map((s) => s.chemin);

describe("règles du front", () => {
  it("aucune clé de service MediSlot ni jeton", () => {
    expect(cherche(/mslt_|Authorization|Bearer|client_secret|VITE_MEDISLOT/i)).toEqual([]);
  });

  it("n'affiche ni téléphone, ni motif de consultation", () => {
    expect(cherche(/\.(telephone|motif|adresse|numeroSecu)\b/)).toEqual([]);
  });

  it("n'appelle aucune route de liste", () => {
    expect(cherche(/\/api\/comptoir\/ordonnances["'`]/)).toEqual([]);
  });

  it("aucun identifiant ni code dans les adresses du routeur", () => {
    const routeur = readFileSync(join(SRC, "routeur.js"), "utf8");
    expect(routeur).not.toMatch(/path:\s*["'][^"']*:(id|code)/);
  });

  it("l'adresse de Prism n'est pas écrite dans le code du front", () => {
    expect(cherche(/127\.0\.0\.1|localhost:40/)).toEqual([]);
  });

  it("rien n'est gardé dans le navigateur hors mode développement", () => {
    // localStorage ne sert qu'à l'en-tête Prefer, derrière import.meta.env.DEV.
    expect(cherche(/sessionStorage/)).toEqual([]);
    for (const chemin of cherche(/localStorage/)) {
      expect(readFileSync(chemin, "utf8")).toMatch(/import\.meta\.env\?\.DEV/);
    }
  });
});
