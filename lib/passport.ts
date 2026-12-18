import { gradeTone, type Grade } from "@dotquad/net";

/** Plain words for the Passport edition, which is for people new to networking. */
export interface Words {
  title: string;
  detail: string;
  tone: "ok" | "neutral" | "flag";
}

/** What a site's grade means for someone about to type a password or card number. */
export function siteSafety(grade: Grade | null): Words {
  const tone = grade ? gradeTone(grade) : "neutral";
  if (!grade)
    return {
      title: "Couldn't grade this site",
      detail: "Dotquad couldn't check its protections. That isn't a warning on its own.",
      tone,
    };
  if (tone === "ok")
    return {
      title: "Looks well set up",
      detail: "It uses encryption and the other protections Dotquad checks for.",
      tone,
    };
  if (tone === "neutral")
    return {
      title: "Some protections missing",
      detail: "Fine for browsing. Take a moment before you enter a password or card number.",
      tone,
    };
  return {
    title: "Many protections missing",
    detail:
      "Be careful entering passwords or card numbers here, and check it's the site you meant to visit.",
    tone,
  };
}

/** A link check's verdict, as the side panel says it. */
export function linkWords(verdict: "warning_signs" | "caution" | "no_warning_signs"): Words {
  if (verdict === "no_warning_signs")
    return {
      title: "No warning signs",
      detail: "That isn't a guarantee, so still take care with what you share.",
      tone: "ok",
    };
  if (verdict === "caution")
    return {
      title: "Be careful",
      detail: "Something about this link is unusual. Check where it goes before you trust it.",
      tone: "neutral",
    };
  return {
    title: "Warning signs",
    detail: "Don't enter passwords or card numbers on this site unless you're sure it's real.",
    tone: "flag",
  };
}

/**
 * A pasted link, made ready to check: a bare "example.com/x" gets https://. Null for anything
 * that isn't a web link.
 */
export function pastedLink(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The VPN line: what sites see. Null when the app couldn't tell. */
export function vpnWords(on: boolean | null): Words | null {
  if (on === null) return null;
  return on
    ? { title: "VPN on", detail: "Sites see your VPN's address, not your network's.", tone: "ok" }
    : {
        title: "VPN off",
        detail: "Sites see your network's address. On public Wi‑Fi, a VPN adds privacy.",
        tone: "neutral",
      };
}
