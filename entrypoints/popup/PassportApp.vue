<script setup lang="ts">
import type { Lookup } from "@dotquad/net";
import { computed, nextTick, onMounted, ref } from "vue";
import { browser } from "wxt/browser";
import GradeBadge from "../../components/GradeBadge.vue";
import { api } from "../../lib/api";
import { links } from "../../lib/links";
import { errorMessage } from "../../lib/messages";
import { deviceVpn } from "../../lib/native";
import { linkWords, pastedLink, siteSafety, vpnWords } from "../../lib/passport";
import { placeName, siteDomain } from "../../lib/site";
import type { LinkCheck, Report } from "../../lib/types";

/**
 * Dotquad Passport's popup: safety only, in plain words. What sites see of you (your IP, where
 * it appears to be, your internet provider, and whether a VPN is on, read by the app on this
 * device), and how well the site you're on is protected. No lookups, no Pro.
 */
type Load<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error"; message: string };

const me = ref<Load<Lookup>>({ status: "loading" });
const vpn = ref<boolean | null>(null);
const domain = ref<string | null>(null);
const report = ref<Load<Report>>({ status: "idle" });
const copied = ref(false);
/** Is this link safe?, pasted: Safari on iPhone and iPad has no menus on links. */
const linkText = ref("");
const link = ref<Load<LinkCheck>>({ status: "idle" });
const linkNote = ref<string | null>(null);
const linkVerdict = computed(() =>
  link.value.status === "ok" ? linkWords(link.value.data.verdict) : null,
);
const LEVEL_ORDER = { danger: 0, warning: 1, info: 2, good: 3 } as const;
const linkSignals = computed(() =>
  link.value.status === "ok"
    ? [...link.value.data.signals]
        .filter((s) => s.level === "danger" || s.level === "warning")
        .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
        .slice(0, 3)
    : [],
);

const result = ref<HTMLElement | null>(null);
const vpnLine = computed(() => vpnWords(vpn.value));
const safety = computed(() =>
  report.value.status === "ok" ? siteSafety(report.value.data.grade) : null,
);

onMounted(async () => {
  // activeTab: the current tab's address is readable only because the user opened the popup.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  domain.value = siteDomain(tab?.url);
  void deviceVpn().then((on) => (vpn.value = on));
  await loadMe();
});

async function loadMe() {
  me.value = { status: "loading" };
  try {
    me.value = { status: "ok", data: await api.me() };
  } catch (err) {
    me.value = { status: "error", message: errorMessage(err) };
  }
}

async function copyIp() {
  if (me.value.status !== "ok") return;
  await navigator.clipboard.writeText(me.value.data.ip);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1600);
}

async function check() {
  if (!domain.value || report.value.status === "loading") return;
  report.value = { status: "loading" };
  try {
    report.value = { status: "ok", data: await api.check(domain.value) };
    // The button that had focus is gone: move it to the answer, which reads it out.
    void nextTick(() => result.value?.focus());
  } catch (err) {
    report.value = { status: "error", message: errorMessage(err) };
  }
}

async function checkLink() {
  const url = pastedLink(linkText.value);
  linkNote.value = null;
  if (!url) {
    linkNote.value = "Paste a web link, starting with https:// or a site's name.";
    return;
  }
  link.value = { status: "loading" };
  try {
    link.value = { status: "ok", data: await api.link(url) };
  } catch (err) {
    link.value = { status: "error", message: errorMessage(err) };
  }
}

const openSettings = () => browser.runtime.openOptionsPage();
</script>

<template>
  <main class="popup">
    <section class="block" aria-labelledby="me-h">
      <h1 id="me-h" class="label">What sites see</h1>
      <p v-if="me.status === 'loading'" class="quiet">Looking up your address…</p>
      <template v-else-if="me.status === 'error'">
        <p class="error" role="alert">{{ me.message }}</p>
        <button type="button" class="btn small again" @click="loadMe">Try again</button>
      </template>
      <template v-else-if="me.status === 'ok'">
        <div class="ip-row">
          <span class="ip mono">{{ me.data.ip }}</span>
          <button type="button" class="btn small" @click="copyIp">
            {{ copied ? "Copied" : "Copy" }}
          </button>
        </div>
        <dl class="rows">
          <div>
            <dt>IP appears to be in</dt>
            <dd>{{ placeName(me.data.location) ?? "Unknown" }}</dd>
          </div>
          <div>
            <dt>Internet provider</dt>
            <dd>{{ me.data.network.org ?? "Unknown" }}</dd>
          </div>
        </dl>
      </template>
      <p v-if="vpnLine" class="vpn" :class="vpnLine.tone">
        <strong>{{ vpnLine.title }}.</strong> {{ vpnLine.detail }}
      </p>
    </section>

    <section class="block" aria-labelledby="site-h">
      <h2 id="site-h" class="label">This site</h2>
      <template v-if="domain">
        <p class="domain mono">{{ domain }}</p>
        <button
          v-if="report.status !== 'ok'"
          type="button"
          class="btn btn-primary"
          :disabled="report.status === 'loading'"
          @click="check"
        >
          {{ report.status === "loading" ? "Checking…" : "How well is it protected?" }}
        </button>
        <p v-if="report.status === 'error'" class="error" role="alert">{{ report.message }}</p>
        <div v-if="report.status === 'ok' && safety" ref="result" class="result" tabindex="-1">
          <GradeBadge :grade="report.data.grade" />
          <div>
            <p class="title" :class="safety.tone">{{ safety.title }}</p>
            <p class="quiet">{{ safety.detail }}</p>
          </div>
        </div>
        <a v-if="report.status === 'ok'" :href="links.report(domain)" target="_blank" class="more"
          >See why on dotquad.app →</a
        >
      </template>
      <p v-else class="quiet">Open a website to check it.</p>
    </section>

    <section class="block" aria-labelledby="link-h">
      <h2 id="link-h" class="label">Is this link safe?</h2>
      <!-- novalidate: a bare "example.com" is fine, and checkLink says what isn't. -->
      <form class="link-row" novalidate @submit.prevent="checkLink">
        <input
          id="link"
          v-model="linkText"
          aria-label="Link to check"
          type="url"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          placeholder="Paste a link"
        />
        <button type="submit" class="btn" :disabled="link.status === 'loading'">
          {{ link.status === "loading" ? "Checking…" : "Check" }}
        </button>
      </form>
      <p v-if="linkNote" class="quiet" role="status">{{ linkNote }}</p>
      <p v-if="link.status === 'error'" class="error" role="alert">{{ link.message }}</p>
      <div v-if="link.status === 'ok' && linkVerdict" aria-live="polite">
        <p class="title" :class="linkVerdict.tone">{{ linkVerdict.title }}</p>
        <p class="quiet small">{{ linkVerdict.detail }}</p>
        <ul v-if="linkSignals.length" class="signals">
          <li v-for="s in linkSignals" :key="s.id">{{ s.title }}</li>
        </ul>
        <a :href="links.linkCheck(link.data.url)" target="_blank" class="more"
          >See why on dotquad.app →</a
        >
      </div>
    </section>

    <footer class="foot">
      <button type="button" class="link-btn" @click="openSettings">Settings</button>
      <a :href="links.privacy()" target="_blank" class="quiet">Privacy</a>
    </footer>
  </main>
</template>

<style scoped>
.block {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
}
.ip-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ip {
  font-size: 19px;
  font-weight: 600;
}
.rows {
  margin: 8px 0 0;
}
.rows div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
}
.rows dt {
  color: var(--quiet);
}
.rows dd {
  margin: 0;
  text-align: right;
}
.vpn {
  margin: 10px 0 0;
  font-size: 13px;
}
.vpn.ok strong,
.title.ok {
  color: var(--signal);
}
.title.flag {
  color: var(--flag);
}
.domain {
  margin: 0 0 10px;
  font-weight: 600;
}
.result {
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 4px 0 8px;
}
.result:focus {
  outline: none;
}
.result p {
  margin: 0;
}
.again {
  margin-top: 8px;
}
.title {
  font-weight: 600;
}
.result .quiet {
  margin-top: 2px;
  font-size: 13px;
}
.link-row {
  display: flex;
  gap: 8px;
}
.link-row input {
  flex: 1;
  min-width: 0;
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid var(--control-border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  font-size: 14px;
}
.small {
  margin: 2px 0 0;
  font-size: 13px;
}
.signals {
  margin: 6px 0;
  padding-left: 18px;
  font-size: 13px;
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
}
</style>
