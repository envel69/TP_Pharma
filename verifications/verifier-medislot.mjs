// Étape 5 : vérifie les contrats partenaire (Prism 4011) et médecin (Prism 4012).
// Prérequis, dans deux autres terminaux : « npm run mock:partenaire » et « npm run mock:medecin ».
// Usage : npm run verifier:medislot
const P = "http://127.0.0.1:4011";
const M = "http://127.0.0.1:4012";
const ID = "6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40";
const A = "9a4e1c7b-2d5f-4b8a-b3e6-0c1d2e3f4a5b";
const RDV = "3d2b7f10-5a8e-4c6b-9f1e-2a7c4d8b6e90";
const JETON = { Authorization: "Bearer jeton-essai" };
const CLE = (n) => ({ "Idempotency-Key": `0b8e4a52-6c1d-4f3a-9e27-5d1c8f0a3b6${n}` });
const PRO = { Cookie: "SESSION_PRO=essai" };
const DELIV = { code: "K7QM3XWP9TDA", pharmacienRpps: "10000000001" };

const cas = [
  // [nom, base, méthode, chemin, corps, en-têtes, statut attendu, type attendu ou null, vérif. du corps]
  ["F11 lookup avec jeton", P, "POST", "/partner/prescriptions/lookup", { code: "K7QM3XWP9TDA" }, JETON, 200, null, (j) => !("telephone" in j) && j.renouvellement],
  ["F11 lookup sans jeton", P, "POST", "/partner/prescriptions/lookup", { code: "K7QM3XWP9TDA" }, {}, 401, "/erreurs/jeton"],
  ["F11 lookup champ en trop", P, "POST", "/partner/prescriptions/lookup", { code: "K7QM3XWP9TDA", statut: "X" }, JETON, 400, "/erreurs/invalide"],
  ["F11 lookup code court", P, "POST", "/partner/prescriptions/lookup", { code: "4821" }, JETON, 400, "/erreurs/invalide"],
  ["F11 dispense avec Idempotency-Key", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, { ...JETON, ...CLE(4) }, 200, null, (j) => j.statut === "DELIVREE"],
  ["F11 dispense sans Idempotency-Key", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, JETON, 400, "/erreurs/invalide"],
  ["F11 dispense sans pharmacienRpps", P, "POST", `/partner/prescriptions/${ID}/dispense`, { code: "K7QM3XWP9TDA" }, { ...JETON, ...CLE(5) }, 400, "/erreurs/invalide"],
  ["F11 dispense id séquentiel 3187", P, "POST", "/partner/prescriptions/3187/dispense", DELIV, { ...JETON, ...CLE(6) }, 400, "/erreurs/invalide"],
  ["F11 dispense renouvelable", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, { ...JETON, ...CLE(7), Prefer: "example=renouvelable" }, 200, null, (j) => j.statut === "A_RENOUVELER"],
  ["F11 dispense trop tôt", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, { ...JETON, ...CLE(8), Prefer: "code=409, example=tropTot" }, 409, "/erreurs/trop-tot"],
  ["F11 dispense clé réutilisée", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, { ...JETON, ...CLE(9), Prefer: "code=409, example=idempotence" }, 409, "/erreurs/idempotence"],
  ["F21 dispense annulée", P, "POST", `/partner/prescriptions/${ID}/dispense`, DELIV, { ...JETON, ...CLE(4), Prefer: "code=410, example=annulee" }, 410, "/erreurs/annulee"],
  ["F21 lookup expirée", P, "POST", "/partner/prescriptions/lookup", { code: "K7QM3XWP9TDA" }, { ...JETON, Prefer: "code=410, example=expiree" }, 410, "/erreurs/expiree"],
  ["F11 aucune route de liste", P, "GET", "/partner/prescriptions", undefined, JETON, 404, null],

  ["F24 liste du médecin", M, "GET", "/api/medecin/ordonnances", undefined, PRO, 200, null, (j) => j.elements.length === 3 && !JSON.stringify(j).includes("pharmacie")],
  ["F24 liste filtrée ANNULEE", M, "GET", "/api/medecin/ordonnances?statut=ANNULEE", undefined, PRO, 200, null],
  ["F24 liste statut inconnu", M, "GET", "/api/medecin/ordonnances?statut=PERDUE", undefined, PRO, 400, "/erreurs/invalide"],
  ["F24 liste sans session", M, "GET", "/api/medecin/ordonnances", undefined, {}, 401, "/erreurs/session"],
  ["F24 annulation", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "ERREUR_POSOLOGIE" }, PRO, 200, null, (j) => j.statut === "ANNULEE"],
  ["F24 annulation + commentaire", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "AUTRE", commentaire: "Changement de traitement" }, PRO, 200, null],
  ["F24 annulation déjà délivrée", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "ERREUR_POSOLOGIE" }, { ...PRO, Prefer: "code=409, example=dejaDelivree" }, 409, "/erreurs/deja-delivree"],
  ["F24 annulation : statut en trop", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "AUTRE", statut: "EN_ATTENTE" }, PRO, 400, "/erreurs/invalide"],
  ["F24 annulation : id du médecin en trop", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "AUTRE", medecinId: "42" }, PRO, 400, "/erreurs/invalide"],
  ["F24 annulation : motif hors liste", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "PARCE_QUE" }, PRO, 400, "/erreurs/invalide"],
  ["F24 annulation : sans motif", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, {}, PRO, 400, "/erreurs/invalide"],
  ["F24 annulation d'un autre médecin", M, "POST", `/api/medecin/ordonnances/${A}/annulation`, { motif: "AUTRE" }, { ...PRO, Prefer: "code=404" }, 404, "/erreurs/introuvable"],
  ["Écran 1 émettre une ordonnance", M, "POST", `/api/medecin/rendez-vous/${RDV}/ordonnances`, { lignes: [{ medicament: "Bisoprolol 2,5 mg", posologie: "1 comprimé le matin", duree: "30 jours" }] }, PRO, 201, null, (j) => !("code" in j)],
  ["Écran 1 prescripteur dans le corps", M, "POST", `/api/medecin/rendez-vous/${RDV}/ordonnances`, { lignes: [{ medicament: "X", posologie: "Y", duree: "Z" }], prescripteurId: "autre" }, PRO, 400, "/erreurs/invalide"],
  ["Écran 1 motif de consultation", M, "POST", `/api/medecin/rendez-vous/${RDV}/ordonnances`, { lignes: [{ medicament: "X", posologie: "Y", duree: "Z" }], motif: "Douleurs" }, PRO, 400, "/erreurs/invalide"],
];

let reussis = 0;
for (const [nom, base, methode, chemin, corps, entetes, statutAttendu, typeAttendu, verifier] of cas) {
  let rep;
  try {
    rep = await fetch(base + chemin, {
      method: methode,
      headers: { ...(corps !== undefined ? { "Content-Type": "application/json" } : {}), ...entetes },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    const commande = base === P ? "npm run mock:partenaire" : "npm run mock:medecin";
    console.error(`\nImpossible de joindre ${base}. Lancez d'abord, dans un autre terminal : ${commande}`);
    process.exit(1);
  }
  const texte = await rep.text();
  let json = {};
  try { json = texte ? JSON.parse(texte) : {}; } catch { /* corps non JSON */ }

  const ok = rep.status === statutAttendu && (typeAttendu === null || json.type === typeAttendu) && (!verifier || verifier(json));
  if (ok) reussis++;
  console.log(`${ok ? "OK    " : "ÉCHEC "} ${nom.padEnd(40)} → ${rep.status}${json.title ? `  « ${json.title} »` : ""}`);
  const violations = rep.headers.get("sl-violations");
  if (violations) console.log(`         sl-violations : ${JSON.parse(violations).map((v) => v.message).join(" | ")}`);
  if (!ok) console.log(`         attendu : ${statutAttendu}${typeAttendu ? ` ${typeAttendu}` : ""} ; reçu : ${texte.slice(0, 200)}`);
}

console.log(`\n${reussis}/${cas.length} vérifications réussies.`);
process.exit(reussis === cas.length ? 0 : 1);
