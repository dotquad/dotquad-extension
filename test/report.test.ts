import { describe, expect, it } from "vitest";
import { reportParts, reportSummary } from "../lib/report";
import type { Finding, Report, ReportSection } from "../lib/types";

const finding = (level: Finding["level"], title: string): Finding => ({
  id: title,
  level,
  title,
  detail: "",
  points: 0,
});
const section = (
  id: ReportSection["id"],
  grade: ReportSection["grade"],
  findings: Finding[] = [],
  status: ReportSection["status"] = "ok",
): ReportSection => ({ id, title: id, status, grade, summary: "", findings });
const report = (grade: Report["grade"], problems: number, sections: ReportSection[]): Report => ({
  domain: "example.com",
  grade,
  score: null,
  sections,
  problems,
  checked_at: "",
});

describe("reportSummary", () => {
  it("leads with the worst finding", () => {
    const sections = [
      section("web", "A", [finding("warn", "No CSP")]),
      section("email", "D", [finding("fail", "No DMARC record")]),
    ];
    expect(reportSummary(report("D", 2, sections))).toBe("2 problems. First: No DMARC record");
    expect(reportSummary(report("D", 1, sections))).toBe("1 problem: No DMARC record");
  });

  it("says so when there's nothing wrong, and when there's no grade", () => {
    expect(reportSummary(report("A+", 0, [section("web", "A+")]))).toBe("No problems found.");
    expect(reportSummary(report(null, 0, []))).toContain("Couldn't grade");
  });
});

describe("reportParts", () => {
  it("names every part and says what a missing grade means", () => {
    const sections = [
      section("web", "A"),
      section("registration", "A+"),
      section("dnssec", null, [], "unavailable"),
      section("email", null, [], "not_applicable"),
    ];
    expect(reportParts(report("A", 0, sections))).toBe(
      "HTTPS A · Registration A+ · DNSSEC not checked · Email doesn't apply",
    );
  });
});
