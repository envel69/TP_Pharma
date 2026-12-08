<script setup>
// Écran 3 · le comptoir. La seule porte d'entrée : le code présenté par le patient.
// Pas de liste « En attente à Lyon » (F7, F14).
import { ref, computed, onBeforeUnmount, nextTick } from "vue";
import { useRouter } from "vue-router";
import { nettoyer, afficher, estComplet } from "../code.js";
import { rechercher, ErreurApi } from "../api.js";
import { etat, oublierOrdonnance } from "../etat.js";

const routeur = useRouter();
const champ = ref(null);
const code = ref("");
const message = ref("");
const detail = ref("");
const enCours = ref(false);
const attente = ref(0);
const modeScan = ref(false);
let minuteur = null;

oublierOrdonnance();

const affiche = computed(() => afficher(code.value));
const peutRechercher = computed(() => estComplet(code.value) && !enCours.value && attente.value === 0);

function surSaisie(evenement) {
  code.value = nettoyer(evenement.target.value);
  evenement.target.value = afficher(code.value);
  if (attente.value === 0) {
    message.value = "";
    detail.value = "";
  }
}

async function scanner() {
  // La douchette se comporte comme un clavier : elle « tape » le code puis Entrée.
  modeScan.value = true;
  code.value = "";
  await nextTick();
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
      message.value = "";
    }
  }, 1000);
}

async function lancerRecherche() {
  if (!peutRechercher.value) return;
  enCours.value = true;
  message.value = "";
  detail.value = "";
  try {
    const ordonnance = await rechercher(code.value);
    etat.ordonnance = ordonnance;
    etat.code = code.value;
    await routeur.push({ name: "ordonnance" });
  } catch (e) {
    if (!(e instanceof ErreurApi)) throw e;
    if (e.statut === 401) {
      routeur.push({ name: "connexion" });
      return;
    }
    message.value = e.title;
    detail.value = e.detail;
    if (e.statut === 429) bloquer(e.retryAfter ?? 60);
  } finally {
    enCours.value = false;
    modeScan.value = false;
  }
}

onBeforeUnmount(() => clearInterval(minuteur));
</script>

<template>
  <section class="carte">
    <h1>Retrouver une ordonnance</h1>

    <form class="recherche" novalidate @submit.prevent="lancerRecherche">
      <label for="code">Code de l'ordonnance</label>
      <div class="ligne-recherche">
        <input
          id="code"
          ref="champ"
          class="champ-code"
          type="text"
          inputmode="text"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          placeholder="ex. K7QM 3XWP 9TDA"
          aria-describedby="aide-code message-code"
          :value="affiche"
          @input="surSaisie"
        />
        <button type="submit" class="bouton" :disabled="!peutRechercher">
          {{ enCours ? "Recherche…" : attente > 0 ? `Rechercher (${attente} s)` : "Rechercher" }}
        </button>
      </div>
      <p id="aide-code" class="aide">
        12 caractères, comme sur l'écran de la patiente. Ni 0, ni O, ni 1, ni I.
      </p>
      <div id="message-code" aria-live="polite">
        <p v-if="message" class="message erreur" role="alert">
          {{ message }}<template v-if="attente > 0"> (encore {{ attente }} s)</template>
        </p>
        <p v-if="detail" class="message-detail">{{ detail }}</p>
      </div>
    </form>

    <button type="button" class="bouton secondaire" @click="scanner">Scanner le QR code</button>
    <p v-if="modeScan" class="aide">Passez la douchette sur le QR code de la patiente.</p>
  </section>
</template>
