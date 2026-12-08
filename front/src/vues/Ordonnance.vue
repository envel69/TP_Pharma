<script setup>
// Écran 4 · l'ordonnance en pharmacie.
// N'affiche que la réponse de la recherche (F17) : ni téléphone, ni motif, ni identifiant, ni code.
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import { etat, oublierOrdonnance } from "../etat.js";
import { lireMoi, delivrer, demanderValidation, ErreurApi } from "../api.js";
import { formaterDate, dateDuJour } from "../dates.js";
import { etatRenouvellement, messageApresDelivrance, apresDelivrance } from "../renouvellement.js";
import { interpreterRefus } from "../refus.js";

const routeur = useRouter();
const ordonnance = etat.ordonnance; // présent : garanti par la garde du routeur
const code = etat.code;

const moi = ref(etat.moi);
const renouvellement = ref(ordonnance.renouvellement);
const badge = ref("À délivrer");
const boutonVisible = ref(true);
const enCours = ref(false);
const attente = ref(0);
const bandeau = ref(null); // { ton: "succes" | "info" | "alerte" | "erreur", titre, detail }
let minuteur = null;

const aujourdHui = dateDuJour();
const suivi = computed(() => etatRenouvellement(renouvellement.value, aujourdHui));
const estPharmacien = computed(() => moi.value?.role === "PHARMACIEN");

// Bouton selon le rôle (F18). Le cacher n'est qu'un confort : le back renvoie 403 quoi qu'il arrive.
const action = computed(() => {
  if (!moi.value) return null;
  return estPharmacien.value
    ? { libelle: `Délivrer${suivi.value.suffixe}`, appel: delivrer }
    : { libelle: `Demander la validation${suivi.value.suffixe}`, appel: demanderValidation };
});
const afficherBouton = computed(
  () => boutonVisible.value && suivi.value.possible && action.value !== null,
);

onMounted(async () => {
  // F18 : le rôle est relu à l'ouverture de l'écran 4 (le poste a pu changer de main).
  try {
    moi.value = await lireMoi();
    etat.moi = moi.value;
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 401) routeur.push({ name: "connexion" });
    else bandeau.value = { ton: "erreur", titre: e.title ?? "Impossible de lire votre rôle.", detail: "" };
  }
});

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

async function agir() {
  if (!action.value || enCours.value || attente.value > 0) return;
  enCours.value = true;
  bandeau.value = null;
  try {
    const resultat = await action.value.appel(ordonnance.id, code);
    boutonVisible.value = false;
    if (resultat === null) {
      // 202 : demande transmise (préparateur)
      badge.value = "En attente de validation";
      bandeau.value = { ton: "info", titre: "Demande envoyée au pharmacien", detail: "" };
    } else {
      renouvellement.value = apresDelivrance(renouvellement.value, resultat);
      badge.value = resultat.statut === "A_RENOUVELER" ? "À renouveler" : "Délivrée";
      bandeau.value = { ton: "succes", titre: messageApresDelivrance(resultat), detail: "" };
    }
  } catch (e) {
    if (!(e instanceof ErreurApi)) throw e;
    if (e.statut === 401) {
      routeur.push({ name: "connexion" });
      return;
    }
    // F19, F23 : on affiche title et detail reçus ; on décide avec le code et le type.
    const refus = interpreterRefus(e.statut, e.type);
    if (refus.badge) badge.value = refus.badge;
    if (refus.retirerBouton) boutonVisible.value = false;
    if (e.statut === 429) bloquer(e.retryAfter ?? 60);
    bandeau.value = { ton: e.statut === 409 && e.type === "/erreurs/trop-tot" ? "alerte" : "erreur", titre: e.title, detail: e.detail };
  } finally {
    enCours.value = false;
  }
}

function retour() {
  oublierOrdonnance();
  routeur.push({ name: "comptoir" });
}

onBeforeUnmount(() => clearInterval(minuteur));
</script>

<template>
  <section class="carte">
    <div class="entete-ordonnance">
      <h1>Ordonnance</h1>
      <span class="badge" :class="`badge-${badge === 'Délivrée' || badge === 'À renouveler' ? 'ok' : badge === 'À délivrer' ? 'neutre' : 'ko'}`">
        {{ badge }}
      </span>
    </div>

    <div class="blocs">
      <div class="bloc">
        <h2>Patient</h2>
        <p class="fort">{{ ordonnance.patient.prenom }} {{ ordonnance.patient.nom }}</p>
        <p>né(e) le {{ formaterDate(ordonnance.patient.dateNaissance) }}</p>
      </div>
      <div class="bloc">
        <h2>Prescripteur</h2>
        <p class="fort">{{ ordonnance.prescripteur.nom }}, {{ ordonnance.prescripteur.specialite }}</p>
        <p>RPPS {{ ordonnance.prescripteur.rpps }}</p>
        <p>
          Émise le {{ formaterDate(ordonnance.emiseLe) }} · valable jusqu'au
          {{ formaterDate(ordonnance.valableJusquAu) }}
        </p>
      </div>
    </div>

    <table class="lignes">
      <thead>
        <tr><th scope="col">Médicament</th><th scope="col">Posologie</th><th scope="col">Durée</th></tr>
      </thead>
      <tbody>
        <tr v-for="(ligne, i) in ordonnance.lignes" :key="i">
          <td>{{ ligne.medicament }}</td>
          <td>{{ ligne.posologie }}</td>
          <td>{{ ligne.duree }}</td>
        </tr>
      </tbody>
    </table>

    <div v-if="suivi.multiple" class="renouvellement">
      <p class="fort">{{ suivi.titre }}</p>
      <progress :max="suivi.total" :value="suivi.effectuees" :aria-label="suivi.titre"></progress>
      <p v-if="suivi.message" :class="['message', suivi.ton === 'alerte' ? 'alerte' : '']">{{ suivi.message }}</p>
    </div>

    <div v-if="bandeau" class="bandeau" :class="`bandeau-${bandeau.ton}`" role="status">
      <p class="fort">{{ bandeau.titre }}</p>
      <p v-if="bandeau.detail">{{ bandeau.detail }}</p>
    </div>

    <div class="actions">
      <button type="button" class="bouton secondaire" @click="retour">Retour</button>
      <button
        v-if="afficherBouton"
        type="button"
        class="bouton"
        :disabled="enCours || attente > 0"
        @click="agir"
      >
        {{ enCours ? "Envoi…" : attente > 0 ? `${action.libelle} (${attente} s)` : action.libelle }}
      </button>
    </div>
  </section>
</template>
