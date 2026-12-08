// Client de l'API du comptoir (contrat pharmarelais-comptoir.openapi.json).
// Le front n'appelle QUE le back PharmaRelais, sur sa propre origine (/api).
// Aucune clé, aucun secret, aucun jeton MediSlot ici : la session est un cookie
// HttpOnly posé par le back, que le navigateur joint tout seul.

const MESSAGE_RESEAU = "Le serveur ne répond pas. Réessayez.";

/**
 * Appel générique. Ne lève jamais : renvoie toujours un résultat.
 * @returns {Promise<{ok:boolean, status:number, donnees?:any, probleme?:{type:string,title:string,status:number,detail?:string}, retryAfter?:number}>}
 */
export async function appeler(chemin, { methode = "GET", corps, nom } = {}) {
  const entetes = { Accept: "application/json, application/problem+json" };
  if (corps !== undefined) entetes["Content-Type"] = "application/json";

  // Outil de développement seulement (retiré du build) : jouer un cas du serveur
  // simulé, ex. localStorage.setItem("prefer:recherche", "code=429").
  if (import.meta.env.DEV && nom) {
    const prefer = globalThis.localStorage?.getItem(`prefer:${nom}`);
    if (prefer) entetes.Prefer = prefer;
  }

  let reponse;
  try {
    reponse = await fetch(chemin, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : JSON.stringify(corps),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, probleme: { type: "/erreurs/reseau", title: MESSAGE_RESEAU, status: 0 } };
  }

  const texte = await reponse.text();
  let json;
  try {
    json = texte ? JSON.parse(texte) : undefined;
  } catch {
    json = undefined;
  }

  if (reponse.ok) return { ok: true, status: reponse.status, donnees: json };

  // Erreur : on affiche le title reçu (RFC 9457), on n'invente pas de message.
  const probleme = {
    type: json?.type ?? "about:blank",
    title: json?.title ?? `Erreur ${reponse.status}`,
    status: json?.status ?? reponse.status,
    ...(json?.detail ? { detail: json.detail } : {}),
  };
  const resultat = { ok: false, status: reponse.status, probleme };
  if (reponse.status === 429) {
    const secondes = Number(reponse.headers.get("Retry-After"));
    resultat.retryAfter = Number.isFinite(secondes) && secondes > 0 ? secondes : 60;
  }
  return resultat;
}

export const lireMoi = () => appeler("/api/comptoir/moi", { nom: "moi" });

export const rechercher = (code) =>
  appeler("/api/comptoir/recherche", { methode: "POST", corps: { code }, nom: "recherche" });

// Le code est redonné dans le corps : connaître l'identifiant ne suffit pas (F5).
export const delivrer = (id, code) =>
  appeler(`/api/comptoir/ordonnances/${encodeURIComponent(id)}/delivrance`, {
    methode: "POST",
    corps: { code },
    nom: "delivrance",
  });

export const demanderValidation = (id, code) =>
  appeler(`/api/comptoir/ordonnances/${encodeURIComponent(id)}/demande-validation`, {
    methode: "POST",
    corps: { code },
    nom: "demande-validation",
  });
