import { createApp } from "vue";
import App from "./App.vue";
import { creerRouteur } from "./router.js";
import "./style.css";

createApp(App).use(creerRouteur()).mount("#app");
