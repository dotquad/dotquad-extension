<script setup lang="ts">
import type { Lookup } from "@dotquad/net";
import { computed } from "vue";
import { placeName } from "../lib/site";

/** An address's place, network and privacy badge: the popup's "your IP" and side panel lookups. */
const { lookup } = defineProps<{ lookup: Lookup }>();

const place = computed(() => placeName(lookup.location));
/** `relay` names the service, such as iCloud Private Relay (@dotquad/net's types don't have it yet). */
const privacy = computed(
  () => lookup.privacy as (NonNullable<Lookup["privacy"]> & { relay?: string | null }) | null,
);
const badge = computed(() => {
  const p = privacy.value;
  if (!p) return null;
  if (p.relay) return { text: p.relay, tone: "neutral" };
  if (p.tor) return { text: "Tor", tone: "flag" };
  if (p.vpn) return { text: "VPN", tone: "flag" };
  if (p.proxy) return { text: "Proxy", tone: "flag" };
  if (p.hosting) return { text: "Hosting", tone: "flag" };
  return null;
});
/** No badge has to mean one thing: say whether nothing was found or nothing was checked. */
const plain = computed(() => {
  if (!privacy.value) return "VPN not checked";
  return badge.value ? null : "Not a known VPN or datacenter address";
});
</script>

<template>
  <p class="line">{{ place ? `Appears in ${place}` : "Location unknown" }}</p>
  <p class="line">
    <span>{{ lookup.network.org ?? "Unknown network" }}</span>
    <span v-if="lookup.network.asn" class="quiet mono"> · AS{{ lookup.network.asn }}</span>
    <span v-if="badge" class="badge" :class="badge.tone">{{ badge.text }}</span>
  </p>
  <p v-if="plain" class="line quiet">{{ plain }}</p>
</template>

<style scoped>
.line {
  margin: 2px 0 0;
}
.badge {
  margin-left: 6px;
}
</style>
