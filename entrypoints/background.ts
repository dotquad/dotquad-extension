import { gradeTone } from "@dotquad/net";
import { colors } from "@dotquad/tokens";
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { api } from "../lib/api";
import { getSettings } from "../lib/settings";
import { appStatus, vpnDropped } from "../lib/native";
import { PASSPORT } from "../lib/edition";
import { siteDomain } from "../lib/site";

/**
 * Right-click menus, the side panel, and the opt-in "Grade on the icon". Nothing here sends
 * anything on its own except that last one, which is off until the user turns it on. In Safari
 * on the Mac with Pro, the icon also warns when the app sees the VPN drop; that asks the app
 * on this device, never the network.
 */
export default defineBackground(() => {
  // Safari on iPhone and iPad has no right-click menus.
  const menus = browser.contextMenus as typeof browser.contextMenus | undefined;
  browser.runtime.onInstalled.addListener(() => {
    if (!menus) return;
    menus.create({
      id: "link",
      title: "Is this link safe?",
      contexts: ["link"],
      targetUrlPatterns: ["http://*/*", "https://*/*"],
    });
    // Passport's edition keeps to "Is this link safe?".
    if (PASSPORT) return;
    menus.create({
      id: "email",
      title: "Is this email address safe?",
      contexts: ["link"],
      targetUrlPatterns: ["mailto:*"],
    });
    menus.create({
      id: "lookup",
      title: "Look up “%s” on Dotquad",
      contexts: ["selection"],
    });
  });

  menus?.onClicked.addListener((info, tab) => {
    // Open the panel first: browsers allow it only while handling the click.
    openPanel(tab?.windowId);
    // A mailto: link's address goes the way a selected address does.
    const request =
      info.menuItemId === "link"
        ? { kind: "link", value: info.linkUrl ?? "" }
        : info.menuItemId === "email"
          ? { kind: "selection", value: info.linkUrl ?? "" }
          : { kind: "selection", value: info.selectionText ?? "" };
    void browser.storage.session.set({ request: { ...request, at: Date.now() } });
  });

  browser.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.status === "complete") {
      void gradeTab(tabId, tab.url);
      void vpnBadge();
    }
  });
  browser.tabs.onActivated.addListener(async ({ tabId }) => {
    const tab = await browser.tabs.get(tabId).catch(() => null);
    if (tab) void gradeTab(tabId, tab.url);
    void vpnBadge();
  });
});

function openPanel(windowId: number | undefined) {
  if (import.meta.env.SAFARI) {
    // Safari has no side panel: the same page opens in a tab.
    void browser.tabs.create({ url: browser.runtime.getURL("/sidepanel.html") });
  } else if (import.meta.env.FIREFOX) {
    (browser as unknown as { sidebarAction: { open(): Promise<void> } }).sidebarAction.open();
  } else if (windowId !== undefined) {
    void browser.sidePanel.open({ windowId });
  }
}

/**
 * Safari: "VPN" on the icon, for every tab, while the VPN is off after dropping. A tab's grade
 * letter, set per tab, still shows on its own tab.
 */
async function vpnBadge() {
  // Passport's edition has no VPN-drop alert (a Net Pro feature on the Mac).
  if (!import.meta.env.SAFARI || PASSPORT) return;
  const status = await appStatus();
  const dropped = vpnDropped(status);
  await browser.action.setBadgeText({ text: dropped ? "VPN" : "" }).catch(() => {});
  await browser.action
    .setTitle({ title: dropped ? "Dotquad: your VPN disconnected" : "Dotquad" })
    .catch(() => {});
  if (dropped)
    await browser.action.setBadgeBackgroundColor({ color: BADGE_COLORS.flag }).catch(() => {});
}

const BADGE_COLORS = {
  ok: colors.light.signal,
  neutral: colors.light.quiet,
  flag: colors.light.flag,
} as const;

/** "Grade on the icon": the tab's grade letter, from a report card cached a day per domain. */
async function gradeTab(tabId: number, url: string | undefined) {
  const { gradeOnIcon } = await getSettings();
  if (!gradeOnIcon || !(await browser.permissions.contains({ permissions: ["tabs"] }))) return;
  const domain = siteDomain(url);
  try {
    const report = domain ? await api.check(domain) : null;
    const grade = report?.grade ?? null;
    await browser.action.setBadgeText({ tabId, text: grade ?? "" });
    if (grade)
      await browser.action.setBadgeBackgroundColor({
        tabId,
        color: BADGE_COLORS[gradeTone(grade)],
      });
  } catch {
    // Over the limit or offline: leave the icon plain rather than show a stale grade.
    await browser.action.setBadgeText({ tabId, text: "" }).catch(() => {});
  }
}
