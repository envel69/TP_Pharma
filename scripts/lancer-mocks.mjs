// Lance les trois serveurs simulés Prism : comptoir 4010, partenaire 4011, médecin 4012.
// Option --zap : le comptoir écoute sur toutes les interfaces (pour le conteneur ZAP).
// Arrêt : Ctrl+C.
import { spawn } from "node:child_process";

const zap = process.argv.includes("--zap");
const serveurs = [
  { nom: "comptoir  ", port: 4010, contrat: "pharmarelais-comptoir.openapi.json", hote: zap ? "0.0.0.0" : "127.0.0.1" },
  { nom: "partenaire", port: 4011, contrat: "medislot-partenaire.openapi.json", hote: "127.0.0.1" },
  { nom: "medecin   ", port: 4012, contrat: "medislot-medecin.openapi.json", hote: "127.0.0.1" },
];

const enfants = serveurs.map(({ nom, port, contrat, hote }) => {
  const enfant = spawn("npx", ["prism", "mock", "-h", hote, "-p", String(port), contrat], {
    shell: process.platform === "win32",
  });
  const prefixer = (flux) => (donnees) =>
    String(donnees).split("\n").filter(Boolean).forEach((ligne) => flux.write(`[${nom}] ${ligne}\n`));
  enfant.stdout.on("data", prefixer(process.stdout));
  enfant.stderr.on("data", prefixer(process.stderr));
  enfant.on("exit", (code) => console.log(`[${nom}] arrêté (${code})`));
  return enfant;
});

const arreter = () => {
  enfants.forEach((e) => e.kill());
  process.exit(0);
};
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);
