<script setup>
import { onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { etat } from "./etat.js";
import { lireMoi, ErreurApi } from "./api.js";

const routeur = useRouter();
const libelleRole = computed(() =>
  etat.moi ? (etat.moi.role === "PHARMACIEN" ? "pharmacien" : "préparateur") : "",
);

onMounted(async () => {
  try {
    etat.moi = await lireMoi();
  } catch (e) {
    // Pas de session (401) ou serveur injoignable : l'écran de connexion explique quoi faire.
    if (e instanceof ErreurApi) routeur.replace({ name: "connexion" });
  }
});
</script>

<template>
  <header class="barre">
    <span class="marque">PharmaRelais</span>
    <span v-if="etat.moi" class="officine">{{ etat.moi.pharmacie }}</span>
    <span v-if="etat.moi" class="personne">{{ etat.moi.nom }} · {{ libelleRole }}</span>
  </header>
  <main class="contenu">
    <RouterView />
  </main>
</template>
