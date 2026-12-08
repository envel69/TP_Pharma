// Appels au back PharmaRelais (contrat pharmarelais-comptoir.openapi.json).
// Le front n'a ni clé ni jeton MediSlot : il n'envoie que le cookie SESSION,
// que le navigateur joint seul (même origine grâce au proxy de Vite).

export class ErreurApi extends Error {
  constructor(statut, probleme, retryAfter = null) {
    super(probleme.title);
    this.name = "ErreurApi";
    this.statut = statut;
    this.type = probleme.type ?? "about:blank";
    this.title = probleme.title;
    this.detail = probleme.detail ?? "";
    this.retryAfter = retryAfter;
  }
}

/** Corps d'erreur au format problem+json (RFC 9457). Message de repli si le corps est illisible. */
async function lireProbleme(reponse) {
  try {
    const corps = await reponse.json();
    if (corps && typeof corps.title === "string") return corps;
  } catch {
    // corps vide ou non JSON
  }
  return { type: "about:blank", title: `Erreur inattendue (${reponse.status}). Réessayez.`, status: reponse.status };
}

/** Retry-After : un nombre de secondes ou une date HTTP. */
export function lireRetryAfter(valeur, maintenant = Date.now()) {
  if (!valeur) return null;
  const secondes = Number(valeur);
  if (Number.isFinite(secondes) && secondes > 0) return Math.ceil(secondes);
  const date = Date.parse(valeur);
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - maintenant) / 1000));
  return null;
}

/**
 * En développement seulement : en-tête Prefer pour piloter Prism depuis la console, route par route.
 *   localStorage.setItem("prefer:moi", "example=preparateur")
 *   localStorage.setItem("prefer:delivrance", "code=410, example=annulee")
 * Le bloc disparaît de la version compilée (import.meta.env.DEV vaut false).
 */
function preferPour(cle) {
  if (!import.meta.env?.DEV || !cle) return null;
  try {
    return globalThis.localStorage?.getItem(`prefer:${cle}`) ?? null;
  } catch {
    return null;
  }
}

async function appeler(chemin, { methode = "GET", corps, cle } = {}) {
  const entetes = { Accept: "application/json, application/problem+json" };
  if (corps !== undefined) entetes["Content-Type"] = "application/json";
  const prefer = preferPour(cle);
  if (prefer) entetes["Prefer"] = prefer;

  let reponse;
  try {
    reponse = await fetch(chemin, {
      method: methode,
      headers: entetes,
      credentials: "same-origin",
      cache: "no-store",
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    throw new ErreurApi(0, {
      type: "/erreurs/reseau",
      title: "Serveur injoignable. Vérifiez la connexion puis réessayez.",
      status: 0,
    });
  }

  if (!reponse.ok) {
    const probleme = await lireProbleme(reponse);
    throw new ErreurApi(reponse.status, probleme, lireRetryAfter(reponse.headers.get("Retry-After")));
  }
  const texte = await reponse.text();
  return texte ? JSON.parse(texte) : null;
}

const cheminOrdonnance = (id, action) => `/api/comptoir/ordonnances/${encodeURIComponent(id)}/${action}`;

/** GET /api/comptoir/moi */
export const lireMoi = () => appeler("/api/comptoir/moi", { cle: "moi" });

/** POST /api/comptoir/recherche : corps : le code seul. */
export const rechercher = (code) =>
  appeler("/api/comptoir/recherche", { methode: "POST", corps: { code }, cle: "recherche" });

/** POST …/{id}/delivrance : pharmacien. Le code est redonné. */
export const delivrer = (id, code) =>
  appeler(cheminOrdonnance(id, "delivrance"), { methode: "POST", corps: { code }, cle: "delivrance" });

/** POST …/{id}/demande-validation : préparateur. 202 sans corps. */
export const demanderValidation = (id, code) =>
  appeler(cheminOrdonnance(id, "demande-validation"), { methode: "POST", corps: { code }, cle: "demande-validation" });
