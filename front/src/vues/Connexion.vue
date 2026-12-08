<script setup>
// Écran atteint sur un 401 : la session a expiré ou n'existe pas.
// Dans le TP, il n'y a pas de vrai écran de connexion : la session est un cookie
// posé par le back (en développement : document.cookie = "SESSION=essai").
const enDeveloppement = import.meta.env.DEV;

// Outil de développement seulement (retiré du build) : pose le cookie d'essai
// attendu par le serveur simulé, puis recharge l'application.
function ouvrirSessionEssai() {
  document.cookie = "SESSION=essai; path=/; SameSite=Strict";
  window.location.assign("/comptoir");
}
</script>

<template>
  <section class="carte">
    <h1>Reconnectez-vous</h1>
    <p>Votre session a expiré ou n'est pas ouverte sur ce poste.</p>
    <div class="actions-connexion">
      <button v-if="enDeveloppement" type="button" class="bouton principal" @click="ouvrirSessionEssai">
        Ouvrir une session d'essai (SESSION=essai)
      </button>
      <a class="bouton" href="/comptoir">Revenir au comptoir</a>
    </div>
    <p v-if="enDeveloppement" class="aide">
      Développement : équivaut à taper <code>document.cookie = "SESSION=essai"</code> dans la console.
    </p>
  </section>
</template>
