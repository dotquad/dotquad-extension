import { createApp } from "vue";
import "../../assets/main.css";
import { PASSPORT } from "../../lib/edition";
import App from "./App.vue";

// Dotquad's edition takes Lab's look, as Dotquad Net and dotquad.app do; Passport keeps its own.
if (!PASSPORT) document.documentElement.classList.add("lab");
if (PASSPORT) document.title = "Dotquad Passport settings";
createApp(App).mount("#app");
