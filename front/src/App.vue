<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { lireMoi } from "./api.js";
import { moi, oublier } from "./memoire.js";

const router = useRouter();
const erreurServeur = ref("");

onMounted(async () => {
  const r = await lireMoi();
  if (r.ok) moi.value = r.donnees;
  else if (r.status === 401) {
    oublier();
    router.replace({ name: "connexion" });
  } else erreurServeur.value = r.probleme.title;
});

const libelleRole = { PHARMACIEN: "pharmacien", PREPARATEUR: "préparateur" };
</script>

<template>
  <header class="barre">
    <span class="marque">PharmaRelais</span>
    <span v-if="moi" class="officine">{{ moi.pharmacie }}</span>
    <span v-if="moi" class="utilisateur">{{ moi.nom }} · {{ libelleRole[moi.role] ?? moi.role }}</span>
  </header>
  <main class="contenu">
    <div v-if="erreurServeur" class="bandeau erreur" role="alert">
      <p class="fort">{{ erreurServeur }}</p>
    </div>
    <RouterView />
  </main>
</template>
