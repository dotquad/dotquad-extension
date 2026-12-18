import { describe, expect, it } from "vitest";
import { assessEmail, editDistance, mailFrom, type Mail } from "../lib/email";
import { classify } from "../lib/selection";
import shared from "./email-cases.json";

interface Case {
  text: string;
  mail?: Mail;
  ageDays?: number;
  level: "ok" | "caution" | "risky" | null;
  signals?: string[];
}

// The same cases the Dotquad app runs (DotquadKitTests/EmailAddressCheckTests.swift).
describe("assessEmail", () => {
  for (const c of shared.cases as Case[]) {
    it(c.text, () => {
      const result = assessEmail(c.text, c.mail ?? null, c.ageDays ?? null);
      if (c.level === null) return expect(result).toBeNull();
      expect(result?.level).toBe(c.level);
      expect(result?.signals.map((s) => s.id)).toEqual(c.signals ?? []);
    });
  }

  it("names a free provider", () => {
    expect(assessEmail("jane@icloud.com")?.provider).toBe("iCloud Mail");
  });
});

describe("mailFrom", () => {
  it("reads whether a domain takes mail", () => {
    expect(mailFrom([{ exchange: "" }], [])).toBe("refuses");
    expect(mailFrom([{ exchange: "mx.example.com" }], [])).toBe("accepts");
    expect(mailFrom([], ["192.0.2.1"])).toBe("addressOnly");
    expect(mailFrom([], [])).toBe("none");
  });
});

describe("editDistance", () => {
  it("counts a swap of neighbours as one", () => {
    expect(editDistance("gmial", "gmail")).toBe(1);
    expect(editDistance("yahooo", "yahoo")).toBe(1);
  });
});

describe("classify an email", () => {
  it("finds an address in a selection or a mailto: link", () => {
    expect(classify(" Jane@Example.org ")).toEqual({ kind: "email", value: "Jane@example.org" });
    expect(classify("mailto:help@paypal-security.com?subject=x")).toEqual({
      kind: "email",
      value: "help@paypal-security.com",
    });
  });
});
