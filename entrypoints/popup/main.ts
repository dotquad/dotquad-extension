import { createApp } from "vue";
import "../../assets/main.css";
import { PASSPORT } from "../../lib/edition";
import App from "./App.vue";
import PassportApp from "./PassportApp.vue";

// Dotquad's edition takes Lab's look, as Dotquad Net and dotquad.app do; Passport keeps its own.
if (!PASSPORT) document.documentElement.classList.add("lab");
// iPhone and iPad popups fill the width Safari gives them (assets/main.css).
if (import.meta.env.SAFARI) document.documentElement.classList.add("safari");
createApp(PASSPORT ? PassportApp : App).mount("#app");
