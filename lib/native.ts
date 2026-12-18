import type { Lookup } from "@dotquad/net";
import { browser } from "wxt/browser";
import { PASSPORT } from "./edition";

/**
 * Safari only: the Dotquad app the extension ships in. Its native handler checks Dotquad Pro
 * through the App Store and, with Pro, looks addresses up with privacy detection. The
 * extension never sees the purchase; it gets an answer or null. Every other browser, and
 * Safari without Pro, uses the free routes.
 */
type NativeReply = { ok: true; lookup: Lookup } | { ok: false; reason: string };

// Safari sends native messages to the containing app whatever the ID says.
const APP_ID = PASSPORT ? "app.dotquad.Passport" : "app.dotquad.DotquadNet";

export async function proLookup(ip: string): Promise<Lookup | null> {
  if (!import.meta.env.SAFARI || PASSPORT) return null;
  try {
    const reply = (await browser.runtime.sendNativeMessage(APP_ID, {
      kind: "ip",
      ip,
    })) as NativeReply | undefined;
    return reply?.ok ? reply.lookup : null;
  } catch {
    // No app handler (an old app version) or the app couldn't answer: the free lookup still works.
    return null;
  }
}

/** The Mac app's network watch, through the App Group (Safari on the Mac, with Pro). */
export interface AppStatus {
  vpnOn: boolean;
  /** When the VPN last dropped, in ms since 1970, or null while it's on or never dropped. */
  vpnDroppedAt: number | null;
}

type StatusReply =
  { ok: true; vpnOn: boolean; vpnDroppedAt: number | null } | { ok: false; reason: string };

/** Null outside Safari, without Pro, on iPhone and iPad, or with an older app. */
export async function appStatus(): Promise<AppStatus | null> {
  if (!import.meta.env.SAFARI || PASSPORT) return null;
  try {
    const reply = (await browser.runtime.sendNativeMessage(APP_ID, { kind: "status" })) as
      StatusReply | undefined;
    if (!reply?.ok) return null;
    return {
      vpnOn: reply.vpnOn,
      vpnDroppedAt: reply.vpnDroppedAt == null ? null : reply.vpnDroppedAt * 1000,
    };
  } catch {
    return null;
  }
}

/** Whether the toolbar should warn: the VPN is off now, after dropping. */
export const vpnDropped = (
  status: AppStatus | null,
): status is AppStatus & { vpnDroppedAt: number } =>
  status !== null && !status.vpnOn && status.vpnDroppedAt !== null;

/** Adds a site to the Mac app's certificate expiry watch. True when it's on the list. */
export async function watchCertificate(host: string): Promise<boolean> {
  if (!import.meta.env.SAFARI || PASSPORT) return false;
  try {
    const reply = (await browser.runtime.sendNativeMessage(APP_ID, { kind: "watch", host })) as
      { ok: boolean } | undefined;
    return reply?.ok === true;
  } catch {
    return false;
  }
}

/**
 * Passport only: whether this device's traffic goes through a VPN, read by Dotquad Passport on
 * the device (free, as safety is). Null outside Passport's Safari extension or when it can't tell.
 */
export async function deviceVpn(): Promise<boolean | null> {
  if (!import.meta.env.SAFARI || !PASSPORT) return null;
  try {
    const reply = (await browser.runtime.sendNativeMessage(APP_ID, { kind: "vpn" })) as
      { ok: true; vpnOn: boolean } | { ok: false } | undefined;
    return reply?.ok ? reply.vpnOn : null;
  } catch {
    return null;
  }
}
