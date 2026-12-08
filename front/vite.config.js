import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// API simulée par Prism (étape 2). Le navigateur croit que l'API est sur la même
// origine que le front : le cookie SESSION part avec chaque requête, sans CORS.
const API = "http://127.0.0.1:4010";

// CSP stricte : tout vient de notre origine (scripts, styles, polices, appels).
// Posée seulement sur la version compilée : en développement, Vite injecte ses
// styles à la volée et ouvre un websocket, ce qu'une CSP stricte bloquerait.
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
  "frame-ancestors 'none'",
].join("; ");

const ENTETES_SECURITE = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

function cspDansLaPage() {
  return {
    name: "csp-dans-la-page",
    apply: "build",
    transformIndexHtml(html) {
      // frame-ancestors n'est pas pris en compte dans une balise meta : il est
      // envoyé en en-tête par `vite preview` (et par le vrai serveur).
      const meta = CSP.replace("; frame-ancestors 'none'", "");
      return html.replace(
        "<!-- CSP -->",
        `<meta http-equiv="Content-Security-Policy" content="${meta}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [vue(), cspDansLaPage()],
  server: {
    proxy: { "/api": API },
  },
  preview: {
    proxy: { "/api": API },
    headers: ENTETES_SECURITE,
  },
  build: {
    sourcemap: false,
  },
  test: {
    environment: "node",
  },
});
