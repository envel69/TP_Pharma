<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { etat, oublierOrdonnance } from "../etat.js";
import { lireMoi, ErreurApi } from "../api.js";

const routeur = useRouter();
const message = ref("");
const enDeveloppement = import.meta.env.DEV;

oublierOrdonnance();
etat.moi = null;

async function reessayer() {
  message.value = "";
  try {
    etat.moi = await lireMoi();
    routeur.replace({ name: "comptoir" });
  } catch (e) {
    if (!(e instanceof ErreurApi)) {
      message.value = "Erreur inattendue.";
    } else if (e.statut === 401) {
      message.value = "Toujours pas de session : cliquez sur « Se connecter (démo) ».";
    } else if (enDeveloppement && (e.statut === 0 || e.statut >= 500)) {
      message.value = "Le serveur simulé ne répond pas. Dans un Terminal, à la racine du TP, lancez « npm run mocks » puis réessayez.";
    } else {
      message.value = e.title;
    }
  }
}

// Développement seulement : pose le faux cookie de session attendu par Prism,
// sans passer par la console. Absent de la version compilée.
function connexionDemo() {
  if (!enDeveloppement) return;
  document.cookie = "SESSION=essai; path=/; SameSite=Strict";
  reessayer();
}
</script>

<template>
  <section class="carte">
    <h1>Reconnectez-vous</h1>
    <p>Votre session a expiré ou n'existe pas. Connectez-vous au poste du comptoir pour continuer.</p>
    <p v-if="message" class="message erreur" role="alert">{{ message }}</p>
    <div class="actions">
      <button type="button" class="bouton secondaire" @click="reessayer">Réessayer</button>
      <button v-if="enDeveloppement" type="button" class="bouton" @click="connexionDemo">
        Se connecter (démo)
      </button>
    </div>
    <p v-if="enDeveloppement" class="aide">
      Mode développement : le bouton pose le cookie <code>SESSION=essai</code> attendu par le serveur simulé.
    </p>
  </section>
</template>
