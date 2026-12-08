<script setup>
// Écran 3 · le comptoir. Seule porte d'entrée : connaître le code.
// Pas de liste « En attente à Lyon » (F14) : aucune route de liste n'est appelée.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { rechercher } from "../api.js";
import { afficher, estComplet, nettoyer, LONGUEUR_CODE } from "../code.js";
import { garder, oublier } from "../memoire.js";

const router = useRouter();
const champ = ref(null);
const code = ref("");
const message = ref("");
const enCours = ref(false);
const attente = ref(0); // secondes restantes après un 429
const modeScan = ref(false);
let minuteur = null;

const affiche = computed(() => afficher(code.value));
const boutonActif = computed(() => estComplet(code.value) && !enCours.value && attente.value === 0);

onMounted(() => {
  oublier(); // revenir à l'écran 3 efface l'ordonnance précédente
  champ.value?.focus();
});
onBeforeUnmount(() => clearInterval(minuteur));

function saisir(evenement) {
  code.value = nettoyer(evenement.target.value);
  evenement.target.value = afficher(code.value); // reformate tout de suite
  message.value = "";
}

function scanner() {
  // La douchette se comporte comme un clavier : elle « tape » le contenu du
  // QR code puis Entrée dans le champ qui a le focus.
  code.value = "";
  message.value = "";
  modeScan.value = true;
  champ.value?.focus();
}

function bloquer(secondes) {
  clearInterval(minuteur);
  attente.value = secondes;
  minuteur = setInterval(() => {
    attente.value -= 1;
    if (attente.value <= 0) {
      attente.value = 0;
      clearInterval(minuteur);
    }
  }, 1000);
}

async function chercher() {
  if (!boutonActif.value) return;
  enCours.value = true;
  modeScan.value = false;
  message.value = "";
  const envoye = code.value; // version sans espace
  const r = await rechercher(envoye);
  enCours.value = false;

  if (r.ok) {
    garder(r.donnees, envoye);
    code.value = "";
    router.push({ name: "ordonnance" });
    return;
  }
  if (r.status === 401) {
    router.replace({ name: "connexion" });
    return;
  }
  message.value = r.probleme.title;
  if (r.status === 429) bloquer(r.retryAfter);
}
</script>

<template>
  <section class="carte">
    <h1>Retrouver une ordonnance</h1>
    <form class="recherche" novalidate @submit.prevent="chercher">
      <label for="code">Code de l'ordonnance</label>
      <div class="ligne">
        <input
          id="code"
          ref="champ"
          class="champ-code"
          :value="affiche"
          type="text"
          inputmode="text"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          :maxlength="LONGUEUR_CODE + 2"
          placeholder="ex. K7QM 3XWP 9TDA"
          aria-describedby="aide-code message-code"
          @input="saisir"
          @blur="modeScan = false"
        />
        <button type="submit" class="bouton principal" :disabled="!boutonActif">
          {{ attente > 0 ? `Rechercher (${attente} s)` : "Rechercher" }}
        </button>
      </div>
      <button type="button" class="bouton" :disabled="attente > 0" @click="scanner">Scanner le QR code</button>
      <p id="aide-code" class="aide">
        <template v-if="modeScan">Visez le QR code du patient avec la douchette.</template>
        <template v-else>12 caractères, comme sur l'écran du patient (sans 0, O, 1 ni I).</template>
      </p>
      <p id="message-code" class="erreur" role="alert" aria-live="assertive">
        <template v-if="message">{{ message }}</template>
        <template v-if="attente > 0"> Réessayez dans {{ attente }} s.</template>
      </p>
    </form>
  </section>
</template>
