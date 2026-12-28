import type { Report, ReportSection } from "./types";

/** The report card in the popup's few lines: what's wrong first, then each part's grade. */

const NAMES: Partial<Record<ReportSection["id"], string>> = {
  web: "HTTPS",
  email: "Email",
  dns: "DNS",
  dnssec: "DNSSEC",
  registration: "Registration",
};

/** "2 problems. First: No DMARC record." */
export function reportSummary(report: Report): string {
  if (!report.grade) return "Couldn't grade this site. That isn't a warning on its own.";
  const findings = report.sections.flatMap((s) => s.findings);
  const worst =
    findings.find((f) => f.level === "fail") ?? findings.find((f) => f.level === "warn");
  const n = report.problems;
  if (!n) return worst ? `No problems. One thing to improve: ${worst.title}` : "No problems found.";
  const count = n === 1 ? "1 problem" : `${n} problems`;
  if (!worst) return `${count}.`;
  return n === 1 ? `${count}: ${worst.title}` : `${count}. First: ${worst.title}`;
}

/** "HTTPS A · Email D · DNSSEC not checked". */
export function reportParts(report: Report): string {
  return report.sections
    .map((s) => {
      const name = NAMES[s.id] ?? s.title;
      if (s.grade) return `${name} ${s.grade}`;
      return `${name} ${s.status === "not_applicable" ? "doesn't apply" : "not checked"}`;
    })
    .join(" · ");
}
