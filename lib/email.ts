import lists from "./email-lists.json";

/**
 * Is an email address risky? The same rules as the Dotquad app's (`EmailAddressCheck` in
 * DotquadKit), with the same test cases (`test/email-cases.json`): keep them in step. The app
 * bundles `email-lists.json` and the cases with its `scripts/email-lists.mjs`.
 *
 * Everything here runs in the browser. Whether the domain takes mail, and how old it is, come
 * from the caller (`mail`, `ageDays`), which asks Dotquad's DNS and WHOIS for the domain only.
 */
export type EmailLevel = "ok" | "caution" | "risky";

export type Mail = "accepts" | "addressOnly" | "refuses" | "none" | "noSuchDomain" | "unknown";

export interface EmailSignal {
  id: string;
  level: EmailLevel;
  title: string;
  detail: string;
}

export interface EmailResult {
  address: string;
  domain: string;
  level: EmailLevel;
  signals: EmailSignal[];
  /** "Gmail", for a free provider's address. */
  provider: string | null;
  mail: Mail | null;
}

interface Brand {
  name: string;
  token: string;
  domain: string;
}

const disposable = new Set<string>(lists.disposable);
const freeProviders = lists.freeProviders as Record<string, string>;
const brands = lists.brands as Brand[];
const typoEndings = new Set<string>(lists.typoEndings);
const riskyEndings = new Set<string>(lists.riskyEndings);
const staffWords = new Set<string>(lists.staffWords);
const brandDomains = new Set<string>([...brands.map((b) => b.domain), ...lists.lookalikeTargets]);
const ORDER: Record<EmailLevel, number> = { ok: 0, caution: 1, risky: 2 };

/** The address in `text`: plain, `mailto:` (without its query) or `Name <a@b.com>`. */
export function parseAddress(text: string): { local: string; domain: string } | null {
  let v = text.trim();
  const open = v.lastIndexOf("<");
  const close = v.lastIndexOf(">");
  if (open >= 0 && close > open) v = v.slice(open + 1, close);
  if (/^mailto:/i.test(v)) v = v.slice(7);
  const q = v.indexOf("?");
  if (q >= 0) v = v.slice(0, q);
  try {
    v = decodeURIComponent(v);
  } catch {
    /* keep it as it was */
  }
  v = v.replace(/^["'()[\]<>.,;: \n\t]+|["'()[\]<>.,;: \n\t]+$/g, "");
  const at = v.lastIndexOf("@");
  if (v.length > 254 || at < 0) return null;
  const local = v.slice(0, at);
  const domain = v
    .slice(at + 1)
    .toLowerCase()
    .replace(/^\.+|\.+$/g, "");
  if (!local || local.length > 64 || /[\s@]/.test(local)) return null;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return null;
  const labels = domain.split(".");
  if (labels.length < 2) return null;
  const okLabel = (l: string) =>
    l.length > 0 &&
    l.length <= 63 &&
    !l.startsWith("-") &&
    !l.endsWith("-") &&
    /^[\p{L}\p{N}-]+$/u.test(l);
  if (!labels.every(okLabel)) return null;
  const tld = labels[labels.length - 1] ?? "";
  if (!((tld.length >= 2 && /^\p{L}+$/u.test(tld)) || tld.startsWith("xn--"))) return null;
  return { local, domain };
}

export const looksLikeAddress = (text: string) => parseAddress(text) !== null;

/** Words in a name: split at anything that isn't a letter. */
export const tokens = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);

/** Optimal string alignment distance: an insert, delete, change or swap of neighbours is one. */
export function editDistance(a: string, b: string): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const w = b.length + 1;
  const d = new Array<number>((a.length + 1) * w).fill(0);
  const at = (i: number, j: number) => d[i * w + j] ?? 0;
  for (let i = 0; i <= a.length; i++) d[i * w] = i;
  for (let j = 0; j <= b.length; j++) d[j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, at(i - 2, j - 2) + 1);
      d[i * w + j] = v;
    }
  }
  return at(a.length, b.length);
}

const unconfused = (name: string) =>
  [
    ["rn", "m"],
    ["vv", "w"],
    ["0", "o"],
    ["1", "l"],
    ["3", "e"],
    ["5", "s"],
    ["7", "t"],
    ["@", "a"],
  ].reduce((text, [from = "", to = ""]) => text.split(from).join(to), name);

/** The well-known domain `domain` imitates: paypa1.com, gmial.com, gmail.co. */
export function lookalikeTarget(domain: string): string | null {
  const labels = domain.split(".");
  if (labels.length < 2) return null;
  const name = labels[labels.length - 2] ?? "";
  const tld = labels[labels.length - 1] ?? "";
  for (const target of lists.lookalikeTargets) {
    const [targetName = "", targetTld = ""] = target.split(".");
    if (name === targetName) {
      if (tld !== targetTld && typoEndings.has(tld)) return target;
      continue;
    }
    if (unconfused(name) === targetName) return target;
    if (
      targetName.length >= 5 &&
      editDistance(name, targetName) === 1 &&
      (tld === targetTld || typoEndings.has(tld))
    )
      return target;
  }
  return null;
}

function brandInName(domain: string): Brand | null {
  const labels = domain.split(".");
  const words = labels.slice(0, -1).flatMap(tokens);
  if (words.length <= 1 && labels.length <= 2) return null;
  return brands.find((b) => words.includes(b.token) && !domain.endsWith(b.domain)) ?? null;
}

/** The address's signals and level, from the address, `mail` (DNS) and the domain's age. */
export function assessEmail(
  text: string,
  mail: Mail | null = null,
  ageDays: number | null = null,
): EmailResult | null {
  const parsed = parseAddress(text);
  if (!parsed) return null;
  const { local, domain } = parsed;
  const signals: EmailSignal[] = [];
  const provider = freeProviders[domain] ?? null;
  const labels = domain.split(".");
  const tld = labels[labels.length - 1] ?? "";
  const known = provider !== null || brandDomains.has(domain);

  if (disposable.has(domain) || disposable.has(labels.slice(-2).join("."))) {
    signals.push({
      id: "disposable",
      level: "risky",
      title: "A throwaway address",
      detail: `${domain} gives out addresses that last minutes or hours. People use them to sign up without being traced, and scammers use them so you can't write back.`,
    });
  }
  const target = known ? null : lookalikeTarget(domain);
  const brand = known || target ? null : brandInName(domain);
  if (target) {
    signals.push({
      id: "lookalike",
      level: "risky",
      title: `Looks like ${target}`,
      detail: `${domain} is one or two letters away from ${target}. Scammers register names like this so a quick look misses the difference.`,
    });
  } else if (brand) {
    // With "security", "login" or "billing" beside it, it's posing as the brand.
    const posing = labels
      .slice(0, -1)
      .flatMap(tokens)
      .some((w) => staffWords.has(w));
    signals.push({
      id: "brand-domain",
      level: posing ? "risky" : "caution",
      title: `Uses ${brand.name}'s name`,
      detail: `${domain} isn't ${brand.name}'s. ${brand.name} writes from ${brand.domain}.`,
    });
  }
  if (domain.includes("xn--") || /[^\x00-\x7F]/.test(domain)) {
    signals.push({
      id: "idn",
      level: "caution",
      title: "Letters from another alphabet",
      detail:
        "The domain uses letters that can look like ordinary ones, such as a Cyrillic а for a Latin a.",
    });
  }
  if (riskyEndings.has(tld)) {
    signals.push({
      id: "tld",
      level: "caution",
      title: "An ending often used for spam",
      detail: `Many .${tld} names are cheap and used for spam and scams. Plenty are fine, so look at the rest.`,
    });
  }
  if (provider) {
    const words = tokens(local);
    const b = brands.find((x) => words.includes(x.token));
    if (b) {
      signals.push({
        id: "brand-free-mail",
        level: "risky",
        title: `${b.name} on a free address`,
        detail: `${b.name} writes from ${b.domain}, not from ${provider}. Anyone can make an address like this.`,
      });
    } else if (words.some((w) => staffWords.has(w))) {
      signals.push({
        id: "staff-free-mail",
        level: "caution",
        title: "Support from a free address",
        detail: `Companies' support and billing teams write from their own domain, not from ${provider}.`,
      });
    }
  }
  switch (mail) {
    case "noSuchDomain":
      signals.push({
        id: "no-domain",
        level: "risky",
        title: "The domain doesn't exist",
        detail: `Nobody has registered ${domain}, so mail to this address can't arrive, and mail from it is forged.`,
      });
      break;
    case "refuses":
      signals.push({
        id: "no-mail",
        level: "risky",
        title: "This domain takes no mail",
        detail: `${domain} says it never receives email, so a reply can't arrive.`,
      });
      break;
    case "none":
      signals.push({
        id: "no-mail",
        level: "risky",
        title: "This domain can't receive mail",
        detail: `${domain} has no mail servers, so a reply can't arrive.`,
      });
      break;
    case "addressOnly":
      signals.push({
        id: "no-mx",
        level: "caution",
        title: "No mail servers listed",
        detail: `${domain} lists no mail servers. Mail may still arrive, but real companies set them up.`,
      });
      break;
  }
  if (!known && ageDays !== null) {
    if (ageDays < 30)
      signals.push({
        id: "young",
        level: "risky",
        title:
          ageDays < 1
            ? "Registered today"
            : `Registered ${ageDays} ${ageDays === 1 ? "day" : "days"} ago`,
        detail: "Most scam domains are only days or weeks old.",
      });
    else if (ageDays < 180)
      signals.push({
        id: "young",
        level: "caution",
        title: "Registered under six months ago",
        detail: "Young domains are more often used for scams. Check who you're dealing with.",
      });
  }
  const level = signals.reduce<EmailLevel>(
    (w, s) => (ORDER[s.level] > ORDER[w] ? s.level : w),
    "ok",
  );
  return { address: `${local}@${domain}`, domain, level, signals, provider, mail };
}

/** Whether a domain takes mail, from its MX and address records. */
export function mailFrom(mx: { exchange: string }[], addresses: string[]): Mail {
  if (mx.length === 1 && (mx[0]?.exchange ?? "").replace(/\.+$/, "") === "") return "refuses";
  if (mx.length) return "accepts";
  return addresses.length ? "addressOnly" : "none";
}

/** Free providers and brands' own domains: no need to ask how old they are. */
export const isKnownDomain = (domain: string) =>
  domain in freeProviders || brandDomains.has(domain);
