import { defineConfig } from "wxt";

// Manifest V3 for Chrome and Edge, Firefox and Safari, from one codebase. Safari's build goes
// into the Dotquad Apple app (dotquad/apple), which ships it on Mac, iPhone and iPad.
// No content scripts and no <all_urls>: the API host is the only site it can reach.
export default defineConfig({
  modules: ["@wxt-dev/module-vue"],
  imports: false,
  // Manifest V3 everywhere, Firefox included (the action and session storage APIs it uses).
  manifestVersion: 3,
  hooks: {
    // Passport's edition has its own icon, the app's ONLINE stamp (made in the brand repo by
    // `npm run passport-extension-icon`): its files in public-passport/ take icon/'s place.
    "build:publicAssets": (_wxt, files) => {
      if (_wxt.config.mode !== "passport") return;
      for (const file of files)
        if ("absoluteSrc" in file && file.relativeDest.startsWith("icon/"))
          file.absoluteSrc = `${_wxt.config.root}/public-passport/${file.relativeDest}`;
    },
    // `wxt dev` adds "tabs" to the required permissions for reloading, and Chrome warns when a
    // permission is both required and optional. Drop the optional copy when that happens.
    "build:manifestGenerated": (_wxt, manifest) => {
      const required = new Set(manifest.permissions ?? []);
      manifest.optional_permissions = manifest.optional_permissions?.filter(
        (p) => !required.has(p),
      );
      // The popup's <title> sets the toolbar button's name, so Passport's edition renames it here.
      if (_wxt.config.mode === "passport" && manifest.action)
        manifest.action.default_title = "Dotquad Passport";
      // Safari has no side panel: its page opens in a tab instead (background.ts).
      if (_wxt.config.browser === "safari") {
        delete manifest.side_panel;
        manifest.permissions = manifest.permissions?.filter((p) => p !== "sidePanel");
      }
    },
  },
  // `--mode passport` builds Dotquad Passport's edition, for Safari only (lib/edition.ts).
  manifest: ({ browser, mode }) => ({
    name: mode === "passport" ? "Dotquad Passport" : "Dotquad",
    // Safari caps the description at 112 characters (App Store Connect rejects the app
    // otherwise); the other stores take this one, which is their listing's summary too.
    description:
      mode === "passport"
        ? "See if your VPN is on, check a link before you open it, and see how well a site is protected."
        : browser === "safari"
          ? "Grade the site you're on, check links before you click, look up any IP or domain, see your IP and VPN status."
          : "Grade the site you're on, check links before you click them, look up any IP or domain, and see your IP and VPN status.",
    homepage_url:
      mode === "passport"
        ? "https://dotquad.app/?ref=passport-extension"
        : "https://dotquad.app/?ref=extension",
    permissions: [
      "activeTab",
      "contextMenus",
      "storage",
      // The side panel (not in Firefox or Safari), and Safari's line to the Apple app.
      ...(browser === "firefox" ? [] : browser === "safari" ? ["nativeMessaging"] : ["sidePanel"]),
    ],
    // Only for "Grade on the icon", asked for when it's turned on.
    optional_permissions: ["tabs"],
    host_permissions: ["https://api.dotquad.app/*"],
    action: { default_title: "Dotquad" },
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "extension@dotquad.app",
              // Firefox 140 (the 140 ESR too) is the first to show the data consent below at
              // install. Older versions would need a consent screen of our own.
              strict_min_version: "140.0",
              // What leaves the browser, as addons.mozilla.org asks: the domains you grade and
              // the links you check (and, only with "Grade on the icon", every site you open).
              data_collection_permissions: { required: ["browsingActivity"] },
            },
          },
        }
      : {}),
  }),
});
