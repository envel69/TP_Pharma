// Vérifie les fonctionnalités F1 à F11, F20, F21 et F24 sur les serveurs simulés Prism.
// Prérequis : `npm run mocks` dans un autre terminal (ports 4010, 4011, 4012).
// Résultat affiché et enregistré dans securite/sorties/verification-prism.txt.
import { mkdirSync, writeFileSync } from "node:fs";

const U = "http://127.0.0.1:4010";
const P = "http://127.0.0.1:4011";
const M = "http://127.0.0.1:4012";
const ID = "6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40";
const R = "0b7e4d21-8c3a-4f6e-a1d5-7e9c2b4f6a18";
const A = "9a4e1c7b-2d5f-4b8a-b3e6-0c1d2e3f4a5b";
const CODE = "K7QM3XWP9TDA";
const JSON_ = { "Content-Type": "application/json" };
const SESSION = { Cookie: "SESSION=essai" };
const SESSION_PRO = { Cookie: "SESSION_PRO=essai" };
const JETON = { Authorization: "Bearer essai" };
const CLE = { "Idempotency-Key": "0b8e4a52-6c1d-4f3a-9e27-5d1c8f0a3b64" };

const sans = (champs) => (c) => champs.every((k) => !JSON.stringify(c).includes(`"${k}"`));
const type = (t) => (c) => c?.type === t;

const verifications = [
  // ---- Comptoir
  ["F1 moi (pharmacien)", "GET", `${U}/api/comptoir/moi`, SESSION, undefined, 200, (c) => c.role === "PHARMACIEN"],
  ["F1 moi (préparateur)", "GET", `${U}/api/comptoir/moi`, { ...SESSION, Prefer: "example=preparateur" }, undefined, 200, (c) => c.role === "PREPARATEUR"],
  ["F2 recherche par code", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION }, { code: CODE }, 200,
    (c) => c.id === ID && c.renouvellement?.total === 1 && sans(["telephone", "motif", "adresse", "numeroSecu", "statut"])(c)],
  ["F3 champ en trop", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION }, { code: CODE, status: "DELIVREE" }, 400,
    (c, h) => type("/erreurs/invalide")(c) && /additionalProperties/.test(h.get("sl-violations") ?? "")],
  ["F4 code devinable 4821", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION }, { code: "4821" }, 400,
    (c, h) => /pattern/.test(h.get("sl-violations") ?? "")],
  ["F5 délivrer par UUID", "POST", `${U}/api/comptoir/ordonnances/${ID}/delivrance`, { ...JSON_, ...SESSION }, { code: CODE }, 200, (c) => c.statut === "DELIVREE"],
  ["F5 id séquentiel 3187", "POST", `${U}/api/comptoir/ordonnances/3187/delivrance`, { ...JSON_, ...SESSION }, { code: CODE }, 400,
    (c, h) => /uuid/.test(h.get("sl-violations") ?? "")],
  ["F5 corps sans code", "POST", `${U}/api/comptoir/ordonnances/${ID}/delivrance`, { ...JSON_, ...SESSION }, {}, 400,
    (c, h) => /required/.test(h.get("sl-violations") ?? "")],
  ["F6 demande de validation", "POST", `${U}/api/comptoir/ordonnances/${ID}/demande-validation`, { ...JSON_, ...SESSION }, { code: CODE }, 202],
  ["F7 aucune route de liste", "GET", `${U}/api/comptoir/ordonnances`, SESSION, undefined, 404],
  ["F8 sans cookie", "POST", `${U}/api/comptoir/recherche`, JSON_, { code: CODE }, 401, type("/erreurs/session")],
  ["F9 404", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "code=404" }, { code: CODE }, 404, type("/erreurs/introuvable")],
  ["F9 409", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "code=409" }, { code: CODE }, 409, type("/erreurs/deja-delivree")],
  ["F9 410", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "code=410" }, { code: CODE }, 410, type("/erreurs/expiree")],
  ["F9 429 + Retry-After", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "code=429" }, { code: CODE }, 429,
    (c, h) => type("/erreurs/trop-d-essais")(c) && h.get("retry-after") === "60"],
  ["F9 403 préparateur", "POST", `${U}/api/comptoir/ordonnances/${ID}/delivrance`, { ...JSON_, ...SESSION, Prefer: "code=403" }, { code: CODE }, 403, type("/erreurs/role")],
  ["F20 recherche renouvelable", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "example=renouvelable" }, { code: CODE }, 200,
    (c) => c.renouvellement?.total === 3 && c.renouvellement.effectuees === 1],
  ["F20 délivrance 2 sur 3", "POST", `${U}/api/comptoir/ordonnances/${R}/delivrance`, { ...JSON_, ...SESSION, Prefer: "example=renouvelable" }, { code: CODE }, 200,
    (c) => c.statut === "A_RENOUVELER" && c.numero === 2 && c.prochaineDes === "2027-01-04"],
  ["F20 trop tôt", "POST", `${U}/api/comptoir/ordonnances/${R}/delivrance`, { ...JSON_, ...SESSION, Prefer: "code=409, example=tropTot" }, { code: CODE }, 409, type("/erreurs/trop-tot")],
  ["F21 annulée (délivrance)", "POST", `${U}/api/comptoir/ordonnances/${ID}/delivrance`, { ...JSON_, ...SESSION, Prefer: "code=410, example=annulee" }, { code: CODE }, 410,
    (c) => type("/erreurs/annulee")(c) && !/motif|posologie/i.test(c.detail)],
  ["F21 expirée (délivrance)", "POST", `${U}/api/comptoir/ordonnances/${ID}/delivrance`, { ...JSON_, ...SESSION, Prefer: "code=410, example=expiree" }, { code: CODE }, 410, type("/erreurs/expiree")],
  ["F21 annulée (demande de validation)", "POST", `${U}/api/comptoir/ordonnances/${ID}/demande-validation`, { ...JSON_, ...SESSION, Prefer: "code=410, example=annulee" }, { code: CODE }, 410, type("/erreurs/annulee")],
  ["F21 annulée (recherche)", "POST", `${U}/api/comptoir/recherche`, { ...JSON_, ...SESSION, Prefer: "code=410, example=annulee" }, { code: CODE }, 410, type("/erreurs/annulee")],

  // ---- Partenaire MediSlot
  ["F11 lookup avec jeton", "POST", `${P}/partner/prescriptions/lookup`, { ...JSON_, ...JETON }, { code: CODE }, 200, (c) => c.id === ID],
  ["F10 lookup sans jeton", "POST", `${P}/partner/prescriptions/lookup`, JSON_, { code: CODE }, 401],
  ["F11 dispense idempotente", "POST", `${P}/partner/prescriptions/${ID}/dispense`, { ...JSON_, ...JETON, ...CLE }, { code: CODE, pharmacienRpps: "10000000001" }, 200, (c) => c.statut === "DELIVREE"],
  ["F11 dispense sans Idempotency-Key", "POST", `${P}/partner/prescriptions/${ID}/dispense`, { ...JSON_, ...JETON }, { code: CODE, pharmacienRpps: "10000000001" }, 400],
  ["F11 dispense sans RPPS", "POST", `${P}/partner/prescriptions/${ID}/dispense`, { ...JSON_, ...JETON, ...CLE }, { code: CODE }, 400],
  ["F11 renouvellement", "POST", `${P}/partner/prescriptions/${R}/dispense`, { ...JSON_, ...JETON, ...CLE, Prefer: "example=renouvelable" }, { code: CODE, pharmacienRpps: "10000000001" }, 200,
    (c) => c.statut === "A_RENOUVELER" && c.restantes === 1],
  ["F11 annulée", "POST", `${P}/partner/prescriptions/${ID}/dispense`, { ...JSON_, ...JETON, ...CLE, Prefer: "code=410, example=annulee" }, { code: CODE, pharmacienRpps: "10000000001" }, 410, type("/erreurs/annulee")],

  // ---- Médecin
  ["F24 annuler (motif fermé)", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, { ...JSON_, ...SESSION_PRO }, { motif: "ERREUR_POSOLOGIE" }, 200,
    (c) => c.statut === "ANNULEE" && c.delivrancesAnnulees === 1],
  ["F24 déjà délivrée", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, { ...JSON_, ...SESSION_PRO, Prefer: "code=409, example=dejaDelivree" }, { motif: "ERREUR_POSOLOGIE" }, 409, type("/erreurs/deja-delivree")],
  ["F24 motif hors liste", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, { ...JSON_, ...SESSION_PRO }, { motif: "PARCE_QUE" }, 400],
  ["F24 statut glissé dans le corps", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, { ...JSON_, ...SESSION_PRO }, { motif: "AUTRE", statut: "DELIVREE" }, 400],
  ["F24 identifiant de médecin glissé", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, { ...JSON_, ...SESSION_PRO }, { motif: "AUTRE", medecinId: 12 }, 400],
  ["F24 sans session", "POST", `${M}/api/medecin/ordonnances/${A}/annulation`, JSON_, { motif: "AUTRE" }, 401],
  ["Écran 5 liste du médecin", "GET", `${M}/api/medecin/ordonnances`, SESSION_PRO, undefined, 200, (c) => c.elements.length === 3 && sans(["pharmacie"])(c)],
  ["Écran 5 filtre inconnu", "GET", `${M}/api/medecin/ordonnances?statut=INCONNU`, SESSION_PRO, undefined, 400],
  ["Écran 1 prescripteur glissé", "POST", `${M}/api/medecin/rendez-vous/3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a99/ordonnances`, { ...JSON_, ...SESSION_PRO },
    { lignes: [{ medicament: "Bisoprolol 2,5 mg", posologie: "1 comprimé le matin", duree: "30 jours" }], prescripteurId: 7 }, 400],
];

const lignes = [];
const ecrire = (t = "") => {
  console.log(t);
  lignes.push(t);
};
let echecs = 0;

for (const [nom, methode, url, entetes, corps, attendu, controle] of verifications) {
  let statut;
  let texte = "";
  let ok = false;
  try {
    const reponse = await fetch(url, { method: methode, headers: entetes, body: corps === undefined ? undefined : JSON.stringify(corps) });
    statut = reponse.status;
    texte = await reponse.text();
    let contenu = null;
    try { contenu = texte ? JSON.parse(texte) : null; } catch { /* corps non JSON */ }
    ok = statut === attendu && (!controle || Boolean(controle(contenu, reponse.headers)));
    const violations = reponse.headers.get("sl-violations");
    ecrire(`${ok ? "✓" : "✗"} ${nom}`);
    ecrire(`  ${methode} ${url.replace(/^http:\/\/127\.0\.0\.1:/, ":")}${entetes.Prefer ? `  [Prefer: ${entetes.Prefer}]` : ""}`);
    ecrire(`  → ${statut} (attendu ${attendu})${violations ? `  sl-violations: ${violations}` : ""}`);
    if (texte) ecrire(`  ${texte.replace(/\s+/g, " ").slice(0, 300)}`);
  } catch (e) {
    ecrire(`✗ ${nom}\n  ${url} injoignable : lancez « npm run mocks » dans un autre terminal (${e.cause?.code ?? e.message})`);
  }
  if (!ok) echecs++;
}

ecrire();
ecrire(echecs ? `${echecs} vérification(s) en échec sur ${verifications.length}.` : `Les ${verifications.length} vérifications passent.`);
mkdirSync("securite/sorties", { recursive: true });
writeFileSync("securite/sorties/verification-prism.txt", lignes.join("\n") + "\n");
process.exit(echecs ? 1 : 0);
