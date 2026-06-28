/**
 * V2 compliance report — built on @react-pdf/renderer + bundled
 * Inter Tight (three static weights) + JetBrains Mono.
 *
 * Layout philosophy: paragraph-style. Each violation reads as prose
 * — rule code on top, severity tag at the right of that row, then
 * citation in muted Inter Tight, then description in body Inter
 * Tight, then optional suggested-fix steps. No tabular columns.
 *
 * Font registration note (the bug from the previous attempt):
 *   @react-pdf/font 4.x has incomplete variable-font support. We
 *   register three static-weight TTFs as three families
 *   (InterTight-Regular / -Medium / -SemiBold) so each style
 *   maps 1:1 to a real glyph set. No OpenType wght axis lookup
 *   is ever needed, no italic lookup ever fires. Each family has
 *   exactly one registered style ("normal"); if react-pdf ever
 *   asks for italic, the FontFamily.resolve call will throw —
 *   which is exactly what we want, since the route's catch block
 *   surfaces the real error.
 */
import * as React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Font,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { ComplianceCheck, Violation, User } from "@/types/database";
import { existsSync } from "node:fs";
import { join } from "node:path";

// ── Font loading ────────────────────────────────────────────────
// TTF files live at public/fonts/. We resolve them to absolute
// filesystem paths so fontkit can read them at render time
// regardless of Next.js dev vs prod vs serverless.
const FONTS_DIR = join(process.cwd(), "public", "fonts");

function fontPath(name: string): string {
  const p = join(FONTS_DIR, name);
  if (!existsSync(p)) {
    throw new Error(
      `PDF font missing: ${p}. ` +
        `Expected at ${FONTS_DIR}. ` +
        `Restore public/fonts/ to fix.`,
    );
  }
  return p;
}

const interTightRegularPath = fontPath("InterTight-Regular.ttf");
const interTightMediumPath = fontPath("InterTight-Medium.ttf");
const interTightSemiBoldPath = fontPath("InterTight-SemiBold.ttf");
const jetbrainsRegularPath = fontPath("JetBrainsMono-Regular.ttf");
const jetbrainsMediumPath = fontPath("JetBrainsMono-Medium.ttf");

// Three static-weight Inter Tight families + two JetBrains Mono
// weights. Each registration has exactly one (family, style)
// combination so react-pdf's lookup never falls through.
Font.register({
  family: "InterTight-Regular",
  src: interTightRegularPath,
  fontStyle: "normal",
});
Font.register({
  family: "InterTight-Medium",
  src: interTightMediumPath,
  fontStyle: "normal",
});
Font.register({
  family: "InterTight-SemiBold",
  src: interTightSemiBoldPath,
  fontStyle: "normal",
});
Font.register({
  family: "JetBrainsMono",
  src: jetbrainsRegularPath,
  fontStyle: "normal",
});
Font.register({
  family: "JetBrainsMono-Medium",
  src: jetbrainsMediumPath,
  fontStyle: "normal",
});

// ── Design tokens ──────────────────────────────────────────────
// Single-ink palette: graphite on white, with one warm grey for
// muted text and one softer warm grey for hairlines.
const ink = "#1A1816";
const muted = "#6E695F";
const eyebrow = "#8A8478";
const rule = "#C9C2B5";

// ── Stylesheet ─────────────────────────────────────────────────
const s = StyleSheet.create({
  page: {
    backgroundColor: "#FFFFFF",
    paddingTop: 60,
    paddingBottom: 72, // room for footer
    paddingHorizontal: 54,
    fontFamily: "InterTight-Regular",
    color: ink,
    fontSize: 10,
  },

  // ── Cover ───────────────────────────────────────────────────
  coverHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  eyebrowLeft: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 7.5,
    color: eyebrow,
    letterSpacing: 1.4,
  },
  fileName: {
    fontFamily: "InterTight-SemiBold",
    fontSize: 22,
    color: ink,
    marginTop: 4,
    marginBottom: 12,
  },
  idRow: {
    fontFamily: "JetBrainsMono",
    fontSize: 8.5,
    color: muted,
    marginBottom: 14,
  },
  hairline: {
    borderBottomWidth: 0.5,
    borderBottomColor: rule,
    marginBottom: 18,
  },

  // ── At a glance card ────────────────────────────────────────
  card: {
    borderWidth: 0.5,
    borderColor: rule,
    marginBottom: 32,
  },
  cardHeader: {
    borderBottomWidth: 0.5,
    borderBottomColor: rule,
    paddingVertical: 8,
    paddingHorizontal: 14,
    height: 30,
    justifyContent: "center",
  },
  cardHeaderLabel: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 8,
    color: eyebrow,
    letterSpacing: 1.6,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    height: 120, // Explicit height to prevent react-pdf from collapsing layout
  },
  cardCell: {
    width: "50%",
    height: 60, // Explicit cell height to prevent rendering engine overlapping collapse
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: rule,
  },
  cardCellRight: { borderRightWidth: 0 },
  cardCellBottom: { borderBottomWidth: 0 },
  cardCellEyebrow: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 7.5,
    color: eyebrow,
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  cardCellValue: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 20,
    color: ink,
  },
  cardCellValueText: {
    fontFamily: "InterTight-SemiBold",
    fontSize: 14,
    color: ink,
  },
  cardCellSub: {
    fontFamily: "InterTight-Regular",
    fontSize: 8.5,
    color: muted,
    marginTop: 4,
  },

  // ── Violations section ──────────────────────────────────────
  sectionHeader: {
    fontFamily: "InterTight-SemiBold",
    fontSize: 13,
    color: ink,
    marginBottom: 14,
  },
  emptyState: {
    fontFamily: "InterTight-Regular",
    fontSize: 10,
    color: muted,
    marginBottom: 16,
  },

  // ── Employee group ──────────────────────────────────────────
  // Each employee block can split across pages — only the
  // individual violation rows are pinned to a single page.
  employeeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingTop: 18,
    paddingBottom: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: rule,
  },
  employeeName: {
    fontFamily: "InterTight-SemiBold",
    fontSize: 11,
    color: ink,
  },
  employeeSummary: {
    fontFamily: "JetBrainsMono",
    fontSize: 7.5,
    color: muted,
  },

  // ── Violation block (paragraph) ─────────────────────────────
  // wrap={false} so the entire violation stays on one page;
  // if it doesn't fit, the layout engine pushes it to the next
  // page in full. paddingBottom is generous so hairlines from
  // adjacent violations don't sit on top of the description.
  violationBlock: {
    paddingTop: 16,
    paddingBottom: 22,
    borderBottomWidth: 0.5,
    borderBottomColor: rule,
  },
  violationTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  violationTopLeft: {
    flexDirection: "row",
    alignItems: "baseline",
    flexShrink: 1,
    flexWrap: "wrap",
  },
  violationSeverity: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 8.5,
    color: ink,
    letterSpacing: 1.4,
    marginRight: 14,
  },
  violationRuleCode: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 9.5,
    color: ink,
    letterSpacing: 0.6,
  },
  violationAmount: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 10,
    color: ink,
    marginLeft: 12,
  },
  violationCitation: {
    fontFamily: "InterTight-Regular",
    fontSize: 8.5,
    color: muted,
    marginBottom: 8,
    lineHeight: 1.45,
  },
  violationDescription: {
    fontFamily: "InterTight-Regular",
    fontSize: 9.5,
    color: ink,
    lineHeight: 1.5,
    marginBottom: 4,
  },
  fixHeader: {
    fontFamily: "JetBrainsMono-Medium",
    fontSize: 7.5,
    color: eyebrow,
    letterSpacing: 1.4,
    marginTop: 16,
    marginBottom: 8,
  },
  fixStep: {
    fontFamily: "InterTight-Regular",
    fontSize: 9,
    color: ink,
    lineHeight: 1.55,
    marginBottom: 2,
  },

  // ── Footer ──────────────────────────────────────────────────
  footer: {
    position: "absolute",
    bottom: 28,
    left: 54,
    right: 54,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: rule,
  },
  footerText: {
    fontFamily: "JetBrainsMono",
    fontSize: 7,
    color: muted,
    letterSpacing: 1.2,
  },
});

// ── Severity helpers ───────────────────────────────────────────
type Severity = "critical" | "high" | "medium" | "low";

interface SeverityBreakdown {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

function computeBreakdown(violations: Violation[]): SeverityBreakdown {
  return {
    critical: violations.filter((v) => v.severity === "critical").length,
    high: violations.filter((v) => v.severity === "high").length,
    medium: violations.filter((v) => v.severity === "medium").length,
    low: violations.filter((v) => v.severity === "low").length,
  };
}

function complianceLabel(score: number | null): string {
  if (score === null) return "Pending review";
  if (score > 75) return `${score}% compliant`;
  if (score > 50) return `${score}% — review`;
  if (score > 0) return "At risk";
  return "High risk";
}

function breakdownInline(b: SeverityBreakdown, total: number): string {
  if (total === 0) return "No issues found in this pay run";
  const parts: string[] = [];
  if (b.critical > 0) parts.push(`${b.critical} critical`);
  if (b.high > 0) parts.push(`${b.high} high`);
  if (b.medium > 0) parts.push(`${b.medium} medium`);
  if (b.low > 0) parts.push(`${b.low} low`);
  return parts.join(" · ");
}

// ── Cover ──────────────────────────────────────────────────────
const Cover: React.FC<{ check: ComplianceCheck }> = ({ check }) => {
  const date = formatDate(new Date(check.created_at));
  return (
    <View>
      <View style={s.coverHeaderRow}>
        <Text style={s.eyebrowLeft}>COMPLIANCE REPORT</Text>
        <Text style={s.eyebrowLeft}>{date.toUpperCase()}</Text>
      </View>
      <Text style={s.fileName}>{check.file_name}</Text>
      <Text style={s.idRow}>ID  {check.id}</Text>
      <View style={s.hairline} />
    </View>
  );
};

function formatDate(d: Date): string {
  const datePart = d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const timePart = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .toLowerCase();
  return `${datePart} · ${timePart}`;
}

// ── At-a-glance card ───────────────────────────────────────────
const AtAGlance: React.FC<{
  check: ComplianceCheck;
  breakdown: SeverityBreakdown;
  totalViolations: number;
}> = ({ check, breakdown, totalViolations }) => {
  const cells = [
    {
      eyebrow: "EMPLOYEES",
      value: String(check.total_employees ?? 0),
      sub: "in this pay run",
      textValue: false,
    },
    {
      eyebrow: "ISSUES",
      value: String(totalViolations),
      sub: breakdownInline(breakdown, totalViolations),
      textValue: false,
    },
    {
      eyebrow: "POSTURE",
      value: complianceLabel(check.compliance_score),
      sub: "overall compliance",
      textValue: true,
    },
    {
      eyebrow: "PROCESSED IN",
      value: `${check.processing_time_seconds ?? 0}s`,
      sub: "check duration",
      textValue: false,
    },
  ];

  return (
    <View style={s.card} wrap={false}>
      <View style={s.cardHeader}>
        <Text style={s.cardHeaderLabel}>AT A GLANCE</Text>
      </View>
      <View style={s.cardGrid}>
        {cells.map((c, i) => {
          const extra: any[] = [];
          if (i % 2 === 1) extra.push(s.cardCellRight);
          if (i >= 2) extra.push(s.cardCellBottom);
          return (
            <View key={c.eyebrow} style={[s.cardCell, ...extra]}>
              <Text style={s.cardCellEyebrow}>{c.eyebrow}</Text>
              <Text
                style={c.textValue ? s.cardCellValueText : s.cardCellValue}
              >
                {c.value}
              </Text>
              <Text style={s.cardCellSub}>{c.sub}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

// ── Violations ─────────────────────────────────────────────────
const ViolationsSection: React.FC<{ violations: Violation[] }> = ({
  violations,
}) => {
  if (violations.length === 0) {
    return (
      <View>
        <Text style={s.sectionHeader}>Detailed violations</Text>
        <Text style={s.emptyState}>
          No violations detected in this pay run.
        </Text>
      </View>
    );
  }

  const groups = groupByEmployee(violations);
  return (
    <View>
      <Text style={s.sectionHeader}>Detailed violations</Text>
      {groups.map((group, gIdx) => (
        <EmployeeBlock key={`${group.employeeName}-${gIdx}`} group={group} />
      ))}
    </View>
  );
};

interface EmployeeGroup {
  employeeName: string;
  violations: Violation[];
  severityCounts: SeverityBreakdown;
}

function groupByEmployee(violations: Violation[]): EmployeeGroup[] {
  const map = new Map<string, Violation[]>();
  for (const v of violations) {
    const key = (v.employee_name ?? "Unknown").trim() || "Unknown";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(v);
  }
  return Array.from(map, ([employeeName, vs]) => ({
    employeeName,
    violations: vs,
    severityCounts: computeBreakdown(vs),
  }));
}

const EmployeeBlock: React.FC<{ group: EmployeeGroup }> = ({ group }) => {
  const sevSummary = breakdownInline(group.severityCounts, group.violations.length);
  const countLabel = `${group.violations.length} issue${group.violations.length === 1 ? "" : "s"}`;
  return (
    // EmployeeBlock itself can split across pages. The header
    // pins to the top of the section; each ViolationBlock below
    // it is its own page-break candidate (wrap={false} on the
    // violation view forces a whole-row page-break if it doesn't
    // fit). The header's wrap={false} keeps the name + summary
    // on the same page as the first violation.
    <View>
      <View wrap={false} style={s.employeeHeader}>
        <Text style={s.employeeName}>
          {group.employeeName}  ·  {countLabel}
        </Text>
        {sevSummary !== "No issues found in this pay run" && (
          <Text style={s.employeeSummary}>{sevSummary}</Text>
        )}
      </View>
      {group.violations.map((v, vIdx) => (
        <ViolationBlock key={`${group.employeeName}-${vIdx}`} v={v} />
      ))}
    </View>
  );
};

const ViolationBlock: React.FC<{ v: Violation }> = ({ v }) => {
  const sev = ((v.severity ?? "low") as Severity).toUpperCase();
  const code = ruleCode(v);
  const amount = formatAmount(parsePenaltyEstimate(v.penalty_estimate));
  const citation = citationLabel(v);
  const desc = (v.description ?? "").toString().trim();

  return (
    <View style={s.violationBlock} wrap={false}>
      <View style={s.violationTopRow}>
        <View style={s.violationTopLeft}>
          <Text style={s.violationSeverity}>{sev}</Text>
          <Text style={s.violationRuleCode}>{code}</Text>
        </View>
        <Text style={s.violationAmount}>{amount}</Text>
      </View>
      {citation && <Text style={s.violationCitation}>{citation}</Text>}
      {desc && <Text style={s.violationDescription}>{desc}</Text>}
    </View>
  );
};

function citationLabel(v: Violation): string {
  const c = v.law_citation;
  if (typeof c === "string" && c.trim().length > 0) return c.trim();
  return "";
}

function parsePenaltyEstimate(s: string | null): number {
  if (!s) return 0;
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (cleaned === "") return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formatAmount(n: number): string {
  if (n === 0) return "—";
  return `$${n.toFixed(2)}`;
}

// Map violation_type snake_case to a short readable rule code.
function ruleCode(v: Violation): string {
  const explicit = (v as any).violation_code;
  if (typeof explicit === "string" && explicit.trim().length > 0) {
    return explicit.trim().toUpperCase().slice(0, 20);
  }
  const type = (v.violation_type ?? "").toLowerCase();
  switch (type) {
    case "overtime_unauthorized":
    case "overtime":
      return "OVERTIME";
    case "minimum_wage_below":
    case "minimum_wage":
    case "minimum_wage_violation":
      return "MINIMUM WAGE";
    case "second_meal_premium":
    case "meal_period_premium":
    case "meal_rest_break":
      return "MEAL REST BREAK";
    case "paystub_itemization":
    case "paystub_violation":
      return "PAYSTUB";
    case "final_paycheck":
    case "final_wage":
      return "FINAL PAY";
    case "misclassification":
    case "exempt_misclassification":
      return "MISCLASSIFIED";
    case "wage_reporting":
    case "wage_statement":
      return "WAGE STMT";
    case "sick_leave":
    case "paid_sick_leave":
      return "SICK LEAVE";
    case "child_labor":
      return "CHILD LABOR";
    default: {
      const cleaned = type.replace(/_/g, " ").trim().toUpperCase();
      return cleaned === "" ? "RULE" : cleaned.slice(0, 20);
    }
  }
}

// Parse the suggested_fix column into a list of clean step strings.
// The DB stores it as a multi-line string with each step on its
// own line. We trim bullet characters and number prefixes so
// the renderer can re-number them consistently.
function parseFixSteps(raw: any): string[] {
  if (!raw) return [];
  const text = String(raw).trim();
  if (text === "") return [];
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  // Strip leading "1.", "•", "-" markers so we can re-number.
  const stripped = lines.map((l) =>
    l.replace(/^(?:\d+[.)]\s*|[-•*]\s*)/, ""),
  );
  return stripped;
}

// ── Footer (fixed on every page) ───────────────────────────────
const Footer: React.FC<{ checkId: string }> = ({ checkId }) => (
  <View fixed style={s.footer}>
    <Text style={s.footerText}>
      NOZEL  ·  CALIFORNIA PAYROLL COMPLIANCE  ·  {checkId}
    </Text>
    <Text
      style={s.footerText}
      render={({ pageNumber, totalPages }) =>
        `${pageNumber} / ${totalPages}`
      }
    />
  </View>
);

// ── Document ───────────────────────────────────────────────────
const ReportDocument: React.FC<{
  check: ComplianceCheck;
  violations: Violation[];
  user: User;
}> = ({ check, violations, user: _user }) => {
  const breakdown = computeBreakdown(violations);
  const totalViolations =
    breakdown.critical + breakdown.high + breakdown.medium + breakdown.low;

  // Extract unique recommendations across all violations
  const allFixSteps = new Set<string>();
  violations.forEach((v) => {
    parseFixSteps((v as any).suggested_fix).forEach((step) => {
      // Clean and normalize recommend text
      const cleanStep = step.trim();
      if (cleanStep) {
        allFixSteps.add(cleanStep);
      }
    });
  });
  const consolidatedRecommendations = Array.from(allFixSteps);

  return (
    <Document
      title={`Nozel — California payroll compliance report — ${check.file_name}`}
      author="Nozel"
      subject="California payroll compliance check"
    >
      <Page size="LETTER" style={s.page} wrap>
        {/* Body content — the layout engine treats this as one
            content stream. The footer is `fixed` + `absolute`
            so it overlays the bottom of every page rather than
            being part of the flow. Page paddingBottom (72pt)
            reserves space for it. */}
        <View>
          <Cover check={check} />
          <AtAGlance
            check={check}
            breakdown={breakdown}
            totalViolations={totalViolations}
          />
          
          {/* Consolidated Company-wide recommendations section */}
          {consolidatedRecommendations.length > 0 && (
            <View style={{ marginBottom: 28, padding: 14, borderWidth: 0.5, borderColor: rule, backgroundColor: "#FAF9F6" }} wrap={false}>
              <Text style={[s.sectionHeader, { marginBottom: 10, color: ink, fontSize: 10, fontFamily: "JetBrainsMono-Medium", letterSpacing: 1.2 }]}>
                COMPANY-WIDE COMPLIANCE RECOMMENDATIONS
              </Text>
              {consolidatedRecommendations.map((recommendation, idx) => (
                <Text key={idx} style={[s.fixStep, { fontSize: 8.5, marginBottom: 5 }]}>
                  {idx + 1}. {recommendation}
                </Text>
              ))}
            </View>
          )}

          <ViolationsSection violations={violations} />
        </View>
        <Footer checkId={check.id} />
      </Page>
    </Document>
  );
};

// ── Entry point ────────────────────────────────────────────────
export async function renderComplianceReportBuffer(
  check: ComplianceCheck,
  violations: Violation[],
  user: User,
): Promise<Buffer> {
  const doc = <ReportDocument check={check} violations={violations} user={user} />;
  return await renderToBuffer(doc);
}