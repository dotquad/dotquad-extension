<script setup lang="ts">
import type { Lookup } from "@dotquad/net";
import { computed, nextTick, onMounted, ref } from "vue";
import { browser } from "wxt/browser";
import AddressSummary from "../../components/AddressSummary.vue";
import GradeBadge from "../../components/GradeBadge.vue";
import { api } from "../../lib/api";
import { links } from "../../lib/links";
import { errorMessage } from "../../lib/messages";
import { appStatus, vpnDropped, watchCertificate, type AppStatus } from "../../lib/native";
import { reportParts, reportSummary } from "../../lib/report";
import { placeName, siteDomain } from "../../lib/site";
import type { Report } from "../../lib/types";

type Load<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error"; message: string };

const me = ref<Load<Lookup>>({ status: "loading" });
const domain = ref<string | null>(null);
const report = ref<Load<Report>>({ status: "idle" });
/** "Hosted by …": the network and country of the first address the domain resolves to. */
const host = ref<{ ip: string; org: string | null; place: string | null } | null>(null);
const copied = ref(false);
/** Safari on the Mac with Pro: the app's network watch. Null everywhere else. */
const status = ref<AppStatus | null>(null);
const dropTime = computed(() =>
  vpnDropped(status.value)
    ? new Date(status.value.vpnDroppedAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : null,
);
const watch = ref<"idle" | "adding" | "added" | "failed">("idle");

const summary = computed(() =>
  report.value.status === "ok" ? reportSummary(report.value.data) : "",
);
const sections = computed(() =>
  report.value.status === "ok" ? reportParts(report.value.data) : "",
);
const result = ref<HTMLElement | null>(null);

onMounted(async () => {
  // activeTab: the current tab's address is readable only because the user opened the popup.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  domain.value = siteDomain(tab?.url);
  void appStatus().then((s) => (status.value = s));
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

async function grade() {
  if (!domain.value || report.value.status === "loading") return;
  report.value = { status: "loading" };
  host.value = null;
  try {
    report.value = { status: "ok", data: await api.check(domain.value) };
    // The button that had focus is gone: move it to the answer, which reads it out.
    void nextTick(() => result.value?.focus());
  } catch (err) {
    report.value = { status: "error", message: errorMessage(err) };
    return;
  }
  try {
    const dns = await api.dns(domain.value);
    const ip = dns.records.A[0]?.address ?? dns.records.AAAA[0]?.address;
    if (ip) {
      const where = await api.ip(ip);
      host.value = { ip, org: where.network.org, place: placeName(where.location) };
    }
  } catch {
    // The grade is the answer; the host line is a bonus.
  }
}

async function watchSite() {
  if (!domain.value || watch.value === "adding") return;
  watch.value = "adding";
  watch.value = (await watchCertificate(domain.value)) ? "added" : "failed";
}

const openSettings = () => browser.runtime.openOptionsPage();
</script>

<template>
  <main class="popup">
    <p v-if="dropTime" class="vpn-drop" role="alert">
      <strong>Your VPN disconnected at {{ dropTime }}.</strong> Your traffic now leaves from your
      own network's address.
    </p>
    <section class="block" aria-labelledby="me-h">
      <h1 id="me-h" class="label">Your IP</h1>
      <p v-if="me.status === 'loading'" class="quiet">Looking up your address…</p>
      <template v-else-if="me.status === 'error'">
        <p class="error" role="alert">{{ me.message }}</p>
        <button type="button" class="btn small again" @click="loadMe">Try again</button>
      </template>
      <template v-else-if="me.status === 'ok'">
        <div class="ip-row">
          <a :href="links.ip(me.data.ip)" target="_blank" class="ip mono">{{ me.data.ip }}</a>
          <button type="button" class="btn small" @click="copyIp">
            {{ copied ? "Copied" : "Copy" }}
          </button>
        </div>
        <AddressSummary :lookup="me.data" />
      </template>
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
          @click="grade"
        >
          {{ report.status === "loading" ? "Grading…" : "Grade this site" }}
        </button>
        <p v-if="report.status === 'error'" class="error" role="alert">{{ report.message }}</p>
        <div v-if="report.status === 'ok'" ref="result" class="result" tabindex="-1">
          <GradeBadge :grade="report.data.grade" />
          <div>
            <p class="summary">{{ summary }}</p>
            <p class="quiet">{{ sections }}</p>
            <p v-if="host" class="quiet">
              Hosted by {{ host.org ?? "an unknown network"
              }}<template v-if="host.place">, {{ host.place }}</template>
            </p>
          </div>
        </div>
        <a v-if="report.status === 'ok'" :href="links.report(domain)" target="_blank" class="more"
          >Full report on dotquad.app →</a
        >
        <!-- Safari on the Mac with Pro: the app's certificate expiry watch. -->
        <p v-if="status" class="watch">
          <button
            v-if="watch !== 'added'"
            type="button"
            class="link-btn"
            :disabled="watch === 'adding'"
            @click="watchSite"
          >
            Watch this certificate
          </button>
          <span v-else class="quiet"
            >Watching. Dotquad warns you 14 and 3 days before it expires.</span
          >
          <span v-if="watch === 'failed'" class="error" role="alert">
            Couldn't add it. Open Dotquad Net and try again.</span
          >
        </p>
      </template>
      <p v-else class="quiet">Open a website to grade it.</p>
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
  color: var(--text);
  text-decoration: none;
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
.summary {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}
.again {
  margin-top: 8px;
}
.result .quiet {
  margin: 4px 0 0;
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
}
.vpn-drop {
  margin: 0;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--flag-tint);
  color: var(--flag-tint-text);
  font-size: 13px;
}
.watch {
  margin: 10px 0 0;
  font-size: 13px;
}
</style>
