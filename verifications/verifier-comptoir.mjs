// Étape 2 : vérifie le contrat du comptoir contre le serveur simulé Prism (port 4010).
// Prérequis : dans un autre terminal, « npm run mock:comptoir ».
// Usage : npm run verifier
const U = process.env.U ?? "http://127.0.0.1:4010";
const ID = "6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40";
const R = "0b7e4d21-8c3a-4f6e-a1d5-7e9c2b4f6a18";
const CODE = { code: "K7QM3XWP9TDA" };
const SESSION = { Cookie: "SESSION=essai" };

const cas = [
  // [nom, méthode, chemin, corps, en-têtes, statut attendu, type attendu (problem+json) ou null]
  ["F1  /moi : pharmacien par défaut", "GET", "/api/comptoir/moi", undefined, SESSION, 200, null, (j) => j.role === "PHARMACIEN"],
  ["F1  /moi : Prefer example=preparateur", "GET", "/api/comptoir/moi", undefined, { ...SESSION, Prefer: "example=preparateur" }, 200, null, (j) => j.role === "PREPARATEUR"],
  ["F2  recherche par code", "POST", "/api/comptoir/recherche", CODE, SESSION, 200, null, (j) => !("telephone" in j) && !("motif" in j) && j.renouvellement?.total === 1],
  ["F3  champ en trop (status)", "POST", "/api/comptoir/recherche", { ...CODE, status: "DELIVREE" }, SESSION, 400, "/erreurs/invalide"],
  ["F4  code de 4 chiffres", "POST", "/api/comptoir/recherche", { code: "4821" }, SESSION, 400, "/erreurs/invalide"],
  ["F4  code avec un O (ambigu)", "POST", "/api/comptoir/recherche", { code: "K7QM3XWP9TDO" }, SESSION, 400, "/erreurs/invalide"],
  ["F5  délivrance par UUID", "POST", `/api/comptoir/ordonnances/${ID}/delivrance`, CODE, SESSION, 200, null, (j) => j.statut === "DELIVREE"],
  ["F5  id séquentiel 3187", "POST", "/api/comptoir/ordonnances/3187/delivrance", CODE, SESSION, 400, "/erreurs/invalide"],
  ["F5  corps vide {}", "POST", `/api/comptoir/ordonnances/${ID}/delivrance`, {}, SESSION, 400, "/erreurs/invalide"],
  ["F6  demande de validation", "POST", `/api/comptoir/ordonnances/${ID}/demande-validation`, CODE, SESSION, 202, null],
  ["F7  aucune route de liste", "GET", "/api/comptoir/ordonnances", undefined, SESSION, 404, null],
  ["F8  recherche sans cookie", "POST", "/api/comptoir/recherche", CODE, {}, 401, "/erreurs/session"],
  ["F8  /moi sans cookie", "GET", "/api/comptoir/moi", undefined, {}, 401, "/erreurs/session"],
  ["F9  Prefer code=404", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "code=404" }, 404, "/erreurs/introuvable"],
  ["F9  Prefer code=409", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "code=409" }, 409, "/erreurs/deja-delivree"],
  ["F9  Prefer code=410", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "code=410" }, 410, "/erreurs/expiree"],
  ["F9  Prefer code=429 (+ Retry-After)", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "code=429" }, 429, "/erreurs/trop-d-essais", null, "retry-after"],
  ["F9  délivrance Prefer code=403", "POST", `/api/comptoir/ordonnances/${ID}/delivrance`, CODE, { ...SESSION, Prefer: "code=403" }, 403, "/erreurs/role"],
  ["F20 recherche renouvelable", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "example=renouvelable" }, 200, null, (j) => j.renouvellement?.total === 3],
  ["F20 délivrance renouvelable", "POST", `/api/comptoir/ordonnances/${R}/delivrance`, CODE, { ...SESSION, Prefer: "example=renouvelable" }, 200, null, (j) => j.statut === "A_RENOUVELER" && j.numero === 2],
  ["F20 délivrance trop tôt", "POST", `/api/comptoir/ordonnances/${R}/delivrance`, CODE, { ...SESSION, Prefer: "code=409, example=tropTot" }, 409, "/erreurs/trop-tot"],
  ["F21 délivrance annulée", "POST", `/api/comptoir/ordonnances/${ID}/delivrance`, CODE, { ...SESSION, Prefer: "code=410, example=annulee" }, 410, "/erreurs/annulee"],
  ["F21 délivrance expirée", "POST", `/api/comptoir/ordonnances/${ID}/delivrance`, CODE, { ...SESSION, Prefer: "code=410, example=expiree" }, 410, "/erreurs/expiree"],
  ["F21 recherche annulée", "POST", "/api/comptoir/recherche", CODE, { ...SESSION, Prefer: "code=410, example=annulee" }, 410, "/erreurs/annulee"],
  ["F21 demande-validation annulée", "POST", `/api/comptoir/ordonnances/${ID}/demande-validation`, CODE, { ...SESSION, Prefer: "code=410, example=annulee" }, 410, "/erreurs/annulee"],
];

let reussis = 0;
for (const [nom, methode, chemin, corps, entetes, statutAttendu, typeAttendu, verifier, enteteAttendue] of cas) {
  let rep;
  try {
    rep = await fetch(U + chemin, {
      method: methode,
      headers: { ...(corps !== undefined ? { "Content-Type": "application/json" } : {}), ...entetes },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    console.error(`\nImpossible de joindre ${U}. Lancez d'abord, dans un autre terminal : npm run mock:comptoir`);
    process.exit(1);
  }
  const texte = await rep.text();
  let json = {};
  try { json = texte ? JSON.parse(texte) : {}; } catch { /* corps non JSON */ }

  const ok =
    rep.status === statutAttendu &&
    (typeAttendu === null || json.type === typeAttendu) &&
    (!verifier || verifier(json)) &&
    (!enteteAttendue || rep.headers.has(enteteAttendue));
  if (ok) reussis++;

  console.log(`${ok ? "OK    " : "ÉCHEC "} ${nom.padEnd(40)} → ${rep.status}${json.title ? `  « ${json.title} »` : ""}`);
  const violations = rep.headers.get("sl-violations");
  if (violations) console.log(`         sl-violations : ${JSON.parse(violations).map((v) => v.message).join(" | ")}`);
  if (enteteAttendue && rep.headers.has(enteteAttendue)) console.log(`         ${enteteAttendue} : ${rep.headers.get(enteteAttendue)}`);
  if (!ok) console.log(`         attendu : ${statutAttendu}${typeAttendu ? ` ${typeAttendu}` : ""} ; reçu : ${texte.slice(0, 200)}`);
}

console.log(`\n${reussis}/${cas.length} vérifications réussies.`);
process.exit(reussis === cas.length ? 0 : 1);
