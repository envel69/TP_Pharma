import { createRouter, createWebHistory } from "vue-router";
import { etat } from "./etat.js";
import Comptoir from "./vues/Comptoir.vue";
import Ordonnance from "./vues/Ordonnance.vue";
import Connexion from "./vues/Connexion.vue";

// Aucune adresse ne contient d'identifiant ni de code (F16).
export const routes = [
  { path: "/", redirect: "/comptoir" },
  { path: "/comptoir", name: "comptoir", component: Comptoir },
  {
    path: "/comptoir/ordonnance",
    name: "ordonnance",
    component: Ordonnance,
    // Mémoire vide (rechargement, adresse tapée) : retour à l'écran 3.
    beforeEnter: () => (etat.ordonnance ? true : { name: "comptoir" }),
  },
  { path: "/connexion", name: "connexion", component: Connexion },
  { path: "/:pathMatch(.*)*", redirect: "/comptoir" },
];

export const routeur = createRouter({ history: createWebHistory(), routes });
