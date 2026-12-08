import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// CSP stricte : uniquement des ressources de la même origine, aucune police
// ni script externe. Posée sur le build (en développement, Vite injecte les
// styles par JavaScript, ce qu'une CSP stricte interdirait). En production,
// le back PharmaRelais doit aussi l'envoyer en en-tête HTTP.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

const cspStricte = {
  name: "csp-stricte",
  apply: "build",
  transformIndexHtml: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" },
  ],
};

export default defineConfig({
  plugins: [vue(), cspStricte],
  server: {
    // F12 : le navigateur croit que l'API est sur la même origine que le front ;
    // le cookie SESSION part avec chaque requête, sans réglage CORS.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4010",
        // Si Prism n'est pas lancé : une erreur problem+json lisible au lieu d'un 500 vide.
        configure: (proxy) => {
          proxy.on("error", (_erreur, _req, res) => {
            if (res.headersSent || typeof res.writeHead !== "function") return;
            res.writeHead(502, { "Content-Type": "application/problem+json" });
            res.end(
              JSON.stringify({
                type: "/erreurs/serveur-simule",
                title: "Le serveur simulé ne répond pas sur le port 4010 : lancez « npm run mock:comptoir ».",
                status: 502,
              }),
            );
          });
        },
      },
    },
  },
  test: {
    environment: "jsdom",
  },
});
