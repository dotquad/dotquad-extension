# Changelog

## [Unreleased]

## [0.3.0] - 2026-12-28

### Changed

- New colors, matching dotquad.app: pale green paper with navy ink in light mode, navy with a softer green in dark. The layout is the same.

## [0.2.0] - 2026-12-28

### Fixed

- "Grade on the icon" no longer looks on after you refuse the browser's permission. The setting itself was off.
- When a lookup fails, the side panel says what it couldn't check and offers **Try again**, for email addresses and for a domain's age.
- After grading, keyboard focus and screen readers go to the grade.

### Changed

- The popup leads with what's wrong ("2 problems. First: No DMARC record"), spells out each part, and says "not checked" or "doesn't apply" in place of a dash.
- Your IP says "Not a known VPN or datacenter address" when nothing was found, "VPN not checked" when nothing was checked, and names a relay such as iCloud Private Relay. Your own address is checked for a VPN with an API key too.
- Warnings, focus rings and field edges are easier to see in light mode (`@dotquad/tokens` 0.2.0).
- Settings shows problems in amber, and says what is sent while the icon grade is on.
- Safari on iPhone and iPad: the popup fills the width it has, with larger buttons.
- The popup, side panel and settings take the look of dotquad.app and Dotquad Net: two teal glows over a dot grid, with each section on glass. The Passport edition keeps its own look.

### Added

- Safari: a Dotquad Passport edition (`npm run build:passport`), for the Passport app: what sites see of you, with your VPN status from the app, how well the site you're on is protected, and "Is this link safe?", all in plain words. Free, with no lookups or API key.
- Safari: a build for the Dotquad Apple app (`npm run build:safari`), which ships it on Mac, iPhone and iPad. Right-click results open in a tab, since Safari has no side panel, and iPhone and iPad Safari have no right-click menus. With Dotquad Pro in the app, lookups add privacy detection.
- Safari: a shorter description (109 characters), since App Store Connect rejects one over 112. The other browsers keep theirs.
- Safari on the Mac, with Dotquad Pro: "VPN" on the icon and a notice in the popup when the app sees your VPN drop, and **Watch this certificate** to add the site to the app's certificate expiry watch.
- "Look up on Dotquad" on a domain warns when the domain is under six months old, as "Is this link safe?" already does.
- Email addresses: select one and choose "Look up on Dotquad", or right-click an email link and choose **Is this email address safe?**. The side panel flags throwaway providers, domains made to look like well-known ones, look-alike letters, endings often used for spam, a company writing from free mail, domains that can't receive mail, and young domains. The address is read in the browser; only its domain is sent, for its mail servers and age. The Dotquad app runs the same rules, from the same lists (`lib/email-lists.json`) and test cases.

## [0.1.2] - 2026-11-27

### Changed

- Firefox: needs Firefox 140 or later, the first version that shows the data collection consent at install, as addons.mozilla.org requires.

## [0.1.1] - 2026-11-24

### Changed

- New icon: a globe with an orange location dot on a dark rounded square, in place of the Dotquad "d".

## [0.1.0] - 2026-11-23

### Added

- Popup: your IP, where it appears to be, its network and a VPN, proxy, Tor or hosting badge; "Grade this site" for the current tab, with the grade, its five sections and the network and country it's hosted in.
- "Is this link safe?" on a link's right-click menu, and "Look up on Dotquad" for selected IP addresses, domains, ASNs and CIDR ranges (CIDR math runs in the browser). Results open in Chrome's side panel or Firefox's sidebar.
- "Grade on the icon", off until turned on in Settings, which then asks for the `tabs` permission.
- An optional API key in Settings, so lookups run under the key's plan.
- Chrome, Edge and Firefox builds from one codebase (Manifest V3), with Firefox's data collection declaration.
- Tagged releases attach the Chrome, Firefox and sources zips to a GitHub release; store listing drafts in `store/listing.md`.
