/**
 * Which app's extension this build is. The default build is Dotquad's, for every browser and
 * for Safari inside Dotquad Net. `npm run build:passport` builds Dotquad Passport's, for Safari
 * only: safety in plain words (your IP and VPN, Is this link safe?, the site's grade), with no
 * lookups, API key or Pro features. It's the same code, so a fix reaches both.
 */
export const PASSPORT = import.meta.env.MODE === "passport";
