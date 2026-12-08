<script setup>
// Écran 4 · l'ordonnance en pharmacie.
// N'affiche QUE des champs de la réponse de recherche (F17) : ni téléphone, ni motif,
// ni identifiant, ni code. Le bouton dépend du rôle lu sur /moi (F18), mais c'est le
// back qui protège : chaque refus (403, 409, 410…) est affiché (F19).
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { delivrer, demanderValidation, lireMoi } from "../api.js";
import { aujourdhuiIso, dateFr, dateHeureFr } from "../dates.js";
import { moi, ordonnanceCourante, oublier } from "../memoire.js";
import { etatRenouvellement } from "../renouvellement.js";

const router = useRouter();
const { ordonnance: ord, code } = ordonnanceCourante.value;

const role = ref(null);
const enCours = ref(false);
const boutonRetire = ref(false);
const badge = ref("À délivrer");
const bandeau = ref(null); // { genre: "succes" | "info" | "alerte" | "erreur", titre, detail? }
const attente = ref(0);
let minuteur = null;

const renouv = computed(() => etatRenouvellement(ord.renouvellement, aujourdhuiIso()));
const estPharmacien = computed(() => role.value === "PHARMACIEN");
const boutonVisible = computed(
  () => (role.value === "PHARMACIEN" || role.value === "PREPARATEUR") && !boutonRetire.value && renouv.value.possible,
);
const libelleBouton = computed(() =>
  estPharmacien.value ? `Délivrer${renouv.value.suffixeBouton}` : "Demander la validation",
);

onMounted(async () => {
  if (renouv.value.tropTot) badge.value = "Pas encore";
  // Plusieurs personnes se relaient sur le poste : on relit le rôle à l'ouverture (F18).
  const r = await lireMoi();
  if (r.ok) {
    moi.value = r.donnees;
    role.value = r.donnees.role;
  } else if (r.status === 401) {
    allerConnexion();
  } else {
    bandeau.value = { genre: "erreur", titre: r.probleme.title };
  }
});
onBeforeUnmount(() => clearInterval(minuteur));

function allerConnexion() {
  oublier();
  router.replace({ name: "connexion" });
}

function retour() {
  oublier();
  router.push({ name: "comptoir" });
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

function messageDelivrance(d) {
  const { date, heure, minute } = dateHeureFr(d.delivreeLe);
  if (!renouv.value.renouvelable) {
    return { badge: "Délivrée", titre: `Délivrée le ${date} à ${heure} h ${minute}` };
  }
  const suite =
    d.restantes > 0
      ? ` Reste ${d.restantes} délivrance(s)${d.prochaineDes ? `, la prochaine à partir du ${dateFr(d.prochaineDes)}` : ""}.`
      : " C'était la dernière délivrance.";
  return {
    badge: d.restantes > 0 ? `Délivrance ${d.numero}/${renouv.value.total} enregistrée` : "Délivrée",
    titre: `Délivrance ${d.numero} enregistrée le ${date} ${heure}:${minute}.${suite}`,
  };
}

function traiterRefus(r) {
  const p = r.probleme;
  switch (r.status) {
    case 401:
      allerConnexion();
      return;
    case 403:
      boutonRetire.value = true;
      bandeau.value = { genre: "erreur", titre: p.title, detail: p.detail };
      return;
    case 409:
      boutonRetire.value = true;
      badge.value = p.type === "/erreurs/trop-tot" ? "Pas encore" : "Déjà délivrée";
      bandeau.value = { genre: p.type === "/erreurs/trop-tot" ? "alerte" : "erreur", titre: p.title, detail: p.detail };
      return;
    case 410:
      // On lit le type, jamais le texte (F23).
      boutonRetire.value = true;
      badge.value = p.type === "/erreurs/annulee" ? "Annulée" : "Bloquée";
      bandeau.value = { genre: "erreur", titre: p.title, detail: p.detail };
      return;
    case 429:
      bandeau.value = { genre: "erreur", titre: p.title, detail: p.detail };
      bloquer(r.retryAfter);
      return;
    default:
      bandeau.value = { genre: "erreur", titre: p.title, detail: p.detail };
  }
}

async function agir() {
  if (enCours.value || attente.value > 0) return;
  enCours.value = true;
  bandeau.value = null;
  const r = estPharmacien.value ? await delivrer(ord.id, code) : await demanderValidation(ord.id, code);
  enCours.value = false;

  if (r.status === 200 && estPharmacien.value) {
    const m = messageDelivrance(r.donnees);
    boutonRetire.value = true;
    badge.value = m.badge;
    bandeau.value = { genre: "succes", titre: m.titre };
  } else if (r.status === 202) {
    boutonRetire.value = true;
    badge.value = "Validation demandée";
    bandeau.value = { genre: "info", titre: "Demande envoyée au pharmacien" };
  } else if (!r.ok) {
    traiterRefus(r);
  }
}
</script>

<template>
  <section class="carte">
    <div class="entete-ordonnance">
      <h1>Ordonnance</h1>
      <span class="badge" :data-badge="badge">{{ badge }}</span>
    </div>

    <div class="blocs">
      <div class="bloc">
        <p class="etiquette">Patient</p>
        <p class="fort" data-test="patient">{{ ord.patient.prenom }} {{ ord.patient.nom }}</p>
        <p>né(e) le {{ dateFr(ord.patient.dateNaissance) }}</p>
      </div>
      <div class="bloc">
        <p class="etiquette">Prescripteur</p>
        <p class="fort" data-test="prescripteur">{{ ord.prescripteur.nom }} · {{ ord.prescripteur.specialite }}</p>
        <p>RPPS {{ ord.prescripteur.rpps }}</p>
        <p data-test="dates">
          Émise le {{ dateFr(ord.emiseLe) }} · valable jusqu'au {{ dateFr(ord.valableJusquAu) }}
        </p>
      </div>
    </div>

    <table class="lignes">
      <thead>
        <tr>
          <th scope="col">Médicament</th>
          <th scope="col">Posologie</th>
          <th scope="col">Durée</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(ligne, i) in ord.lignes" :key="i">
          <td>{{ ligne.medicament }}</td>
          <td>{{ ligne.posologie }}</td>
          <td>{{ ligne.duree }}</td>
        </tr>
      </tbody>
    </table>

    <div v-if="renouv.renouvelable" class="renouvellement" data-test="renouvellement">
      <progress :value="renouv.effectuees" :max="renouv.total">
        {{ renouv.effectuees }} sur {{ renouv.total }}
      </progress>
      <p v-if="!renouv.tropTot">{{ renouv.message }}</p>
    </div>

    <div v-if="renouv.tropTot && !bandeau" class="bandeau alerte" role="status" data-test="trop-tot">
      <p class="fort">{{ renouv.message }}</p>
      <p>Délivrance {{ renouv.rang }} sur {{ renouv.total }} : le renouvellement suivant n'est pas encore possible.</p>
    </div>

    <div v-if="bandeau" class="bandeau" :class="bandeau.genre" role="alert" data-test="bandeau">
      <p class="fort">{{ bandeau.titre }}</p>
      <p v-if="bandeau.detail">{{ bandeau.detail }}</p>
      <p v-if="attente > 0">Réessayez dans {{ attente }} s.</p>
    </div>

    <div class="actions">
      <button type="button" class="bouton" @click="retour">Retour</button>
      <button
        v-if="boutonVisible"
        type="button"
        class="bouton principal"
        data-test="action"
        :disabled="enCours || attente > 0"
        @click="agir"
      >
        {{ libelleBouton }}
      </button>
    </div>
  </section>
</template>
