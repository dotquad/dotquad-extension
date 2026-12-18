import { createApp } from "vue";
import "../../assets/main.css";
import { PASSPORT } from "../../lib/edition";
import App from "./App.vue";
import PassportApp from "./PassportApp.vue";

createApp(PASSPORT ? PassportApp : App).mount("#app");
