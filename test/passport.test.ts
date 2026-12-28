import { describe, expect, it } from "vitest";
import { linkWords, pastedLink, siteSafety, vpnWords } from "../lib/passport";

describe("siteSafety", () => {
  it("says what a grade means in plain words", () => {
    expect(siteSafety("A+").tone).toBe("ok");
    expect(siteSafety("A").title).toBe("Looks well set up");
    expect(siteSafety("B").title).toBe("Some protections missing");
    expect(siteSafety("C").tone).toBe("neutral");
    expect(siteSafety("D").title).toBe("Many protections missing");
    expect(siteSafety("F").tone).toBe("flag");
  });

  it("doesn't warn when there's no grade", () => {
    expect(siteSafety(null)).toMatchObject({ title: "Couldn't grade this site", tone: "neutral" });
  });
});

describe("vpnWords", () => {
  it("says what sites see", () => {
    expect(vpnWords(true)?.title).toBe("VPN on");
    expect(vpnWords(false)?.title).toBe("VPN off");
    expect(vpnWords(null)).toBeNull();
  });
});

describe("pastedLink", () => {
  it("accepts web links, with or without https://", () => {
    expect(pastedLink(" https://example.com/a?b=1 ")).toBe("https://example.com/a?b=1");
    expect(pastedLink("example.com/login")).toBe("https://example.com/login");
    expect(pastedLink("http://shop.example.co.uk")).toBe("http://shop.example.co.uk/");
  });

  it("refuses anything else", () => {
    expect(pastedLink("")).toBeNull();
    expect(pastedLink("hello there")).toBeNull();
    expect(pastedLink("mailto:a@example.com")).toBeNull();
    expect(pastedLink("localhost")).toBeNull();
  });
});

describe("linkWords", () => {
  it("matches the side panel's verdicts", () => {
    expect(linkWords("no_warning_signs").title).toBe("No warning signs");
    expect(linkWords("caution")).toMatchObject({ title: "Be careful", tone: "flag" });
    expect(linkWords("warning_signs").tone).toBe("flag");
  });
});
