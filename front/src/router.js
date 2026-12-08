import { createRouter, createWebHistory } from "vue-router";
import Comptoir from "./vues/Comptoir.vue";
import Ordonnance from "./vues/Ordonnance.vue";
import Connexion from "./vues/Connexion.vue";
import { ordonnanceCourante } from "./memoire.js";

export const routes = [
  { path: "/", redirect: "/comptoir" },
  { path: "/comptoir", name: "comptoir", component: Comptoir },
  {
    // Aucune donnée d'ordonnance dans l'adresse (F16). Mémoire vide (rechargement) : retour à l'écran 3.
    path: "/comptoir/ordonnance",
    name: "ordonnance",
    component: Ordonnance,
    beforeEnter: () => (ordonnanceCourante.value ? true : { name: "comptoir" }),
  },
  { path: "/connexion", name: "connexion", component: Connexion },
  // /ordonnances/3187 et toute autre adresse n'existent plus.
  { path: "/:autre(.*)*", redirect: "/comptoir" },
];

export const creerRouteur = (historique = createWebHistory()) => createRouter({ history: historique, routes });
