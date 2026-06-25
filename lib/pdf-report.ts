/**
 * V2 compliance report — built on jsPDF + bundled Inter Tight + JetBrains Mono.
 *
 * Why we moved off @react-pdf/renderer:
 *   react-pdf's layout engine asks its font store for the italic variant
 *   of every registered family, even when no italic is used. With our
 *   InterTight.ttf (upright only), the lookup falls through and throws
 *   "Could not resolve font for InterTight, fontWeight 400, fontStyle
 *   italic" from FontFamily.resolve. Adding fontStyle: "normal" to the
 *   registration didn't help in our Next.js dev environment, suggesting
 *   a stale module-cache interaction with server-only modules. jsPDF
 *   has no such (weight, style) matrix — it stores each registration as
 *   a glyph map keyed by family name. No italics. No variable-font axis.
 *   Pure, deterministic, server-side PDF.
 *
 * Visual language mirrors the on-screen results page:
 *   • White paper, dark graphite ink
 *   • Inter Tight for headings + body
 *   • JetBrains Mono for numerics, citations, file names, footer wordmark
 *   • Single-ink severity, weight gradient on a small "fill bar"
 *   • At-a-glance 2x2 card with hairline border
 *   • Grouped-by-employee violations
 *   • Footer with hairline + product URL on every page
 */
import jsPDF from "jspdf";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { ComplianceCheck, Violation, User } from "@/types/database";

// ── Font loading ────────────────────────────────────────────────
// Load the TTF files once at module init. The combined weight is
// < 1MB and only read from disk the first time this module is
// imported on the server. Subsequent PDF exports re-use the
// in-memory base64 strings via addFileToVFS().
//
// Inter Tight is a variable font (one TTF covers Regular through
// SemiBold), so we register the same file under three style names
// in the jsPDF VFS. jsPDF treats each registration as a distinct
// font with its own glyph map and embeds all three in the output
// PDF — the reader picks the right one per text run.
//
// JetBrains Mono ships as separate Regular and Medium TTFs.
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

const INTER_TIGHT_TTF = readFileSync(fontPath("InterTight.ttf"));
const JETBRAINS_REGULAR_TTF = readFileSync(fontPath("JetBrainsMono-Regular.ttf"));
const JETBRAINS_MEDIUM_TTF = readFileSync(fontPath("JetBrainsMono-Medium.ttf"));

const INTER_TIGHT_B64 = INTER_TIGHT_TTF.toString("base64");
const JETBRAINS_REGULAR_B64 = JETBRAINS_REGULAR_TTF.toString("base64");
const JETBRAINS_MEDIUM_B64 = JETBRAINS_MEDIUM_TTF.toString("base64");

// ── Design tokens ──────────────────────────────────────────────
// Same values as app/globals.css (light side) but as raw hex
// strings for jsPDF.
const INK = "#1A1816"; // primary graphite
const MUTED = "#6E695F"; // warm grey
const EYEBROW = "#928C82"; // a touch lighter than muted
const RULE = "#D8D1C5"; // hairline
const CARD_BORDER = "#E4DED3"; // card border
const PAPER = "#FFFFFF";

// ── Page geometry ──────────────────────────────────────────────
// US Letter at 72dpi. Points are jsPDF's default unit.
const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_RESERVED = 48; // bottom area reserved for footer + hairline

// ── Font registration ──────────────────────────────────────────
// jsPDF's signature: addFileToVFS(filename, base64) puts the TTF
// into the in-doc VFS. addFont(filename, family, style[, fontStyle,
// fontWeight]) registers it for text runs. We register the same
// Inter Tight TTF three times under different style names so the
// doc can switch weights with doc.setFont("InterTight", "500").
function makeDoc(): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "letter" });

  // Register fonts. jsPDF's 3-arg addFont signature is in the
  // bundled types; the runtime also supports a 5-arg form
  // `(file, family, style, fontStyle, fontWeight)` that lets us
  // register the same TTF under multiple style names without
  // duplicating it on disk. We cast through `unknown` to a typed
  // local signature so TypeScript stays happy without losing
  // the runtime behavior we need.
  type FontRegistrar = (
    file: string,
    family: string,
    style: string,
    fontStyle: "normal" | "italic",
    fontWeight: 400 | 500 | 600 | 700,
  ) => string;
  const addFontFull = (doc.addFont as unknown as FontRegistrar).bind(doc);

  doc.addFileToVFS("InterTight.ttf", INTER_TIGHT_B64);
  doc.addFont("InterTight.ttf", "InterTight", "normal");
  addFontFull("InterTight.ttf", "InterTight", "medium", "normal", 500);
  addFontFull("InterTight.ttf", "InterTight", "semibold", "normal", 600);

  doc.addFileToVFS("JetBrainsMono-Regular.ttf", JETBRAINS_REGULAR_B64);
  doc.addFileToVFS("JetBrainsMono-Medium.ttf", JETBRAINS_MEDIUM_B64);
  doc.addFont("JetBrainsMono-Regular.ttf", "JetBrainsMono", "normal");
  addFontFull(
    "JetBrainsMono-Medium.ttf",
    "JetBrainsMono",
    "medium",
    "normal",
    500,
  );

  return doc;
}

// ── Severity helpers ───────────────────────────────────────────
type Severity = "critical" | "high" | "medium" | "low";
const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low"];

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
  if (score === null) return "Pending";
  if (score > 50) return `${score}% compliant`;
  if (score > 0) return "At risk";
  return "High risk";
}

// ── Draw primitives ────────────────────────────────────────────
// jsPDF draws on a single coordinate system per page; (0,0) is the
// top-left. We maintain `cursorY` as a vertical pen position and
// advance it after each text or shape call. When cursorY would run
// past the page bottom (minus the footer reservation), we addPage().
interface DrawCtx {
  doc: jsPDF;
  cursorY: number;
}

function newPage(ctx: DrawCtx): void {
  ctx.doc.addPage();
  ctx.cursorY = MARGIN;
}

function ensureSpace(ctx: DrawCtx, needed: number): void {
  if (ctx.cursorY + needed > PAGE_H - MARGIN - FOOTER_RESERVED) {
    newPage(ctx);
  }
}

function setTextColor(doc: jsPDF, hex: string): void {
  // jsPDF accepts "#RRGGBB" via setTextColor, but the type is
  // channel-typed — use the convenience overload that parses hex.
  doc.setTextColor(hex);
}

function setDrawColor(doc: jsPDF, hex: string): void {
  doc.setDrawColor(hex);
}

function setFillColor(doc: jsPDF, hex: string): void {
  doc.setFillColor(hex);
}

// Draw a single line of text and return the post-draw cursorY.
function drawText(
  ctx: DrawCtx,
  text: string,
  x: number,
  opts: {
    font?: "InterTight" | "JetBrainsMono";
    style?: "normal" | "medium" | "semibold";
    size?: number;
    color?: string;
    align?: "left" | "right" | "center";
  } = {},
): void {
  const {
    font = "InterTight",
    style = "normal",
    size = 10,
    color = INK,
    align = "left",
  } = opts;
  const doc = ctx.doc;
  doc.setFont(font, style);
  doc.setFontSize(size);
  setTextColor(doc, color);
  doc.text(text, x, ctx.cursorY, { align });
}

// jsPDF's text() doesn't auto-advance cursorY — we add the line
// height ourselves based on font size + a multiplier. 1.4 is a
// comfortable line-height for both Inter Tight and JetBrains Mono
// at body sizes.
function lineHeight(size: number): number {
  return size * 1.4;
}

function advance(ctx: DrawCtx, size: number, multiplier = 1.4): void {
  ctx.cursorY += lineHeight(size);
}

// Hairline rule across the content area.
function drawRule(ctx: DrawCtx, gapBefore = 12, gapAfter = 12): void {
  ctx.cursorY += gapBefore;
  setDrawColor(ctx.doc, RULE);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.line(MARGIN, ctx.cursorY, MARGIN + CONTENT_W, ctx.cursorY);
  ctx.cursorY += gapAfter;
}

// ── Cover header ───────────────────────────────────────────────
function drawCover(ctx: DrawCtx, check: ComplianceCheck): void {
  const date = new Date(check.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Eyebrow — JetBrainsMono, uppercase, tracked
  drawText(ctx, `COMPLIANCE CHECK  ·  ${date.toUpperCase()}`, MARGIN, {
    font: "JetBrainsMono",
    style: "medium",
    size: 7.5,
    color: EYEBROW,
  });
  advance(ctx, 7.5, 1.6);

  // File name — Inter Tight semibold, 20pt
  drawText(ctx, check.file_name, MARGIN, {
    font: "InterTight",
    style: "semibold",
    size: 20,
    color: INK,
  });
  advance(ctx, 20, 1.2);

  // Check ID — JetBrainsMono, 8pt muted
  drawText(ctx, check.id, MARGIN, {
    font: "JetBrainsMono",
    style: "normal",
    size: 8,
    color: MUTED,
  });
  advance(ctx, 8, 1.6);

  drawRule(ctx, 4, 16);
}

// ── At-a-glance card (2x2) ─────────────────────────────────────
// Same four KPIs as the on-screen page (employees / issues /
// posture / processed-in). Drawn as a bordered rectangle with
// vertical + horizontal hairlines inside.
function drawAtAGlance(
  ctx: DrawCtx,
  check: ComplianceCheck,
  breakdown: SeverityBreakdown,
  totalViolations: number,
): void {
  // Card outer rectangle — start drawing right at the current
  // cursorY; reserve vertical room for both rows + padding.
  const cardX = MARGIN;
  const cardW = CONTENT_W;
  const rowH = 64;
  const colW = cardW / 2;
  const headerH = 22;
  const cellPadX = 14;
  const cellPadY = 12;
  const cardH = headerH + rowH * 2;

  // Reserve space — if the card won't fit on this page, push to next.
  ensureSpace(ctx, cardH + 16);

  // Header strip background (very subtle — same paper, hairline below)
  setDrawColor(ctx.doc, CARD_BORDER);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.rect(cardX, ctx.cursorY, cardW, cardH);

  // Header label
  drawText(ctx, "AT A GLANCE", cardX + cellPadX, {
    font: "JetBrainsMono",
    style: "medium",
    size: 7.5,
    color: EYEBROW,
  });
  // Vertical offset for header — manually place the eyebrow baseline
  // 14pt below the card top.
  ctx.doc.setFont("JetBrainsMono", "medium");
  ctx.doc.setFontSize(7.5);
  setTextColor(ctx.doc, EYEBROW);
  ctx.doc.text(
    "AT A GLANCE",
    cardX + cellPadX,
    ctx.cursorY + 14,
  );

  // Header bottom hairline
  setDrawColor(ctx.doc, RULE);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.line(
    cardX,
    ctx.cursorY + headerH,
    cardX + cardW,
    ctx.cursorY + headerH,
  );

  // Internal dividers — one vertical down the middle, one horizontal
  // splitting the rows.
  setDrawColor(ctx.doc, CARD_BORDER);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.line(
    cardX + colW,
    ctx.cursorY + headerH,
    cardX + colW,
    ctx.cursorY + cardH,
  );
  ctx.doc.line(
    cardX,
    ctx.cursorY + headerH + rowH,
    cardX + cardW,
    ctx.cursorY + headerH + rowH,
  );

  // Cell content positions
  const cells = [
    {
      x: cardX + cellPadX,
      y: ctx.cursorY + headerH + cellPadY,
      col: 0,
      row: 0,
      eyebrow: "EMPLOYEES",
      value: String(check.total_employees ?? 0),
      sub: "in this pay run",
      mono: true,
      size: 22,
    },
    {
      x: cardX + colW + cellPadX,
      y: ctx.cursorY + headerH + cellPadY,
      col: 1,
      row: 0,
      eyebrow: "ISSUES",
      value: String(totalViolations),
      sub: breakdownInline(breakdown, totalViolations),
      mono: true,
      size: 22,
    },
    {
      x: cardX + cellPadX,
      y: ctx.cursorY + headerH + rowH + cellPadY,
      col: 0,
      row: 1,
      eyebrow: "POSTURE",
      value: complianceLabel(check.compliance_score),
      sub: "overall compliance",
      mono: false,
      size: 18,
    },
    {
      x: cardX + colW + cellPadX,
      y: ctx.cursorY + headerH + rowH + cellPadY,
      col: 1,
      row: 1,
      eyebrow: "PROCESSED IN",
      value: `${check.processing_time_seconds ?? 0}s`,
      sub: "check duration",
      mono: true,
      size: 22,
    },
  ];

  for (const c of cells) {
    // Eyebrow
    ctx.doc.setFont("JetBrainsMono", "medium");
    ctx.doc.setFontSize(7.5);
    setTextColor(ctx.doc, EYEBROW);
    ctx.doc.text(c.eyebrow, c.x, c.y);

    // Value
    ctx.doc.setFont(
      c.mono ? "JetBrainsMono" : "InterTight",
      c.mono ? "medium" : "semibold",
    );
    ctx.doc.setFontSize(c.size);
    setTextColor(ctx.doc, INK);
    ctx.doc.text(c.value, c.x, c.y + c.size * 1.1);

    // Sub label
    ctx.doc.setFont("InterTight", "normal");
    ctx.doc.setFontSize(8.5);
    setTextColor(ctx.doc, MUTED);
    ctx.doc.text(c.sub, c.x, c.y + c.size * 1.1 + 11);
  }

  ctx.cursorY += cardH + 24;
}

function breakdownInline(b: SeverityBreakdown, total: number): string {
  if (total === 0) return "No issues found";
  const parts: string[] = [];
  if (b.critical > 0) parts.push(`${b.critical} critical`);
  if (b.high > 0) parts.push(`${b.high} high`);
  if (b.medium > 0) parts.push(`${b.medium} medium`);
  if (b.low > 0) parts.push(`${b.low} low`);
  return parts.join(" · ");
}

// ── Severity fill bar ──────────────────────────────────────────
// Inline 4-cell "fill bar" rendered as four small rectangles, with
// the first `count` filled graphite and the rest outlined. Visually
// reads as [▮▮▮▯] in a font, but as actual PDF shapes.
function drawSeverityBar(
  ctx: DrawCtx,
  x: number,
  y: number,
  active: number,
  total = 4,
  cellW = 4,
  cellH = 7,
  gap = 1.5,
): void {
  setFillColor(ctx.doc, INK);
  setDrawColor(ctx.doc, INK);
  ctx.doc.setLineWidth(0.5);
  for (let i = 0; i < total; i++) {
    const cellX = x + i * (cellW + gap);
    if (i < active) {
      ctx.doc.rect(cellX, y, cellW, cellH, "F");
    } else {
      ctx.doc.rect(cellX, y, cellW, cellH, "S");
    }
  }
}

// ── Violations section ─────────────────────────────────────────
// Grouped by employee_name (mirrors on-screen grouping in
// violations-table). Each employee group draws:
//   1. Employee name (Inter Tight medium 9.5pt) + count of issues
//   2. Severity count summary line (JetBrainsMono 7.5pt muted)
//   3. One line per violation: severity chip + code + amount + citation
function drawViolations(
  ctx: DrawCtx,
  violations: Violation[],
): void {
  // Section header
  ensureSpace(ctx, 36);
  drawText(ctx, "Detailed violations", MARGIN, {
    font: "InterTight",
    style: "semibold",
    size: 11,
    color: INK,
  });
  advance(ctx, 11, 1.5);

  if (violations.length === 0) {
    drawText(
      ctx,
      "No violations found in this pay run.",
      MARGIN,
      {
        font: "InterTight",
        style: "normal",
        size: 10,
        color: MUTED,
      },
    );
    advance(ctx, 10, 1.6);
    return;
  }

  const groups = groupByEmployee(violations);
  for (let gIdx = 0; gIdx < groups.length; gIdx++) {
    const group = groups[gIdx];
    drawEmployeeGroup(ctx, group);
    if (gIdx < groups.length - 1) {
      ctx.cursorY += 8;
      drawRule(ctx, 0, 8);
    }
  }
}

interface EmployeeGroup {
  employeeName: string;
  violations: Violation[];
  severityCounts: SeverityBreakdown;
}

function groupByEmployee(violations: Violation[]): EmployeeGroup[] {
  const map = new Map<string, Violation[]>();
  for (const v of violations) {
    const key = v.employee_name ?? "Unknown";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(v);
  }
  const groups: EmployeeGroup[] = [];
  for (const [employeeName, vs] of map) {
    groups.push({
      employeeName,
      violations: vs,
      severityCounts: computeBreakdown(vs),
    });
  }
  return groups;
}

function drawEmployeeGroup(ctx: DrawCtx, group: EmployeeGroup): void {
  // Employee header
  ensureSpace(ctx, 32);
  const sevSummary = breakdownInline(group.severityCounts, group.violations.length);
  drawText(
    ctx,
    `${group.employeeName}  ·  ${group.violations.length} issue${group.violations.length === 1 ? "" : "s"}`,
    MARGIN,
    {
      font: "InterTight",
      style: "semibold",
      size: 10,
      color: INK,
    },
  );
  advance(ctx, 10, 1.3);

  if (sevSummary !== "No issues found") {
    drawText(ctx, sevSummary, MARGIN, {
      font: "JetBrainsMono",
      style: "normal",
      size: 7.5,
      color: MUTED,
    });
    advance(ctx, 7.5, 1.6);
  }

  // Violation lines
  for (let i = 0; i < group.violations.length; i++) {
    drawViolationLine(ctx, group.violations[i]);
  }
}

function drawViolationLine(ctx: DrawCtx, v: Violation): void {
  // Severity tag + code + amount + citation on a single line.
  // Worst-case width must fit within CONTENT_W. We split it across
  // two lines if the components don't all fit.
  ensureSpace(ctx, 30);

  const sev = (v.severity ?? "low") as Severity;
  const sevLabel = sev.toUpperCase();
  // Violation rows surface a short code for the rule (e.g. "OT",
  // "MIN_WAGE"). Some checks surface a richer violation_code via
  // metadata; fall back to the canonical violation_type.
  const code =
    (v as any).violation_code ??
    humanizeViolationType(v.violation_type) ??
    "—";
  // penalty_estimate is a string column on the violations table;
  // we parse it to a number for the right-aligned dollar amount.
  const amount = parsePenaltyEstimate(v.penalty_estimate);
  const amountStr = formatAmount(amount);
  const citation = citationLabel(v);

  // Row 1: severity tag + code + amount
  const row1Y = ctx.cursorY;

  // Severity chip — small uppercase mono label with a graphite bar
  // next to it. The bar's length is fixed; the label sits to its right.
  ctx.doc.setFont("JetBrainsMono", "medium");
  ctx.doc.setFontSize(7.5);
  setTextColor(ctx.doc, INK);
  ctx.doc.text(sevLabel, MARGIN, row1Y);

  // Code (right of severity tag)
  const sevTagW = ctx.doc.getTextWidth(sevLabel) + 8;
  ctx.doc.setFont("JetBrainsMono", "normal");
  ctx.doc.setFontSize(8.5);
  setTextColor(ctx.doc, INK);
  ctx.doc.text(code, MARGIN + sevTagW, row1Y);

  // Amount (right-aligned)
  ctx.doc.setFont("JetBrainsMono", "medium");
  ctx.doc.setFontSize(9);
  setTextColor(ctx.doc, INK);
  ctx.doc.text(amountStr, MARGIN + CONTENT_W, row1Y, { align: "right" });

  advance(ctx, 9, 1.4);

  // Row 2: citation (e.g. "Labor Code §510(a)")
  if (citation) {
    drawText(ctx, citation, MARGIN, {
      font: "InterTight",
      style: "normal",
      size: 8.5,
      color: MUTED,
    });
    advance(ctx, 8.5, 1.5);
  }

  // Row 3: brief description (if present)
  const desc = (v.description ?? "").toString().trim();
  if (desc) {
    drawText(ctx, desc, MARGIN, {
      font: "InterTight",
      style: "normal",
      size: 8.5,
      color: INK,
    });
    advance(ctx, 8.5, 1.5);
  }

  // Small bottom gap between violations in the same employee group
  ctx.cursorY += 4;
}

function citationLabel(v: Violation): string {
  // The DB stores `law_citation` as a string like "Labor Code
  // §510(a)" or null. Fall back to a generic "Compliance rule"
  // string if missing.
  const c = v.law_citation;
  if (typeof c === "string" && c.trim().length > 0) return c.trim();
  return "California payroll rule";
}

function parsePenaltyEstimate(s: string | null): number {
  if (!s) return 0;
  // The column stores strings like "$612.00", "1,234.50", or just
  // "500". Strip everything except digits and a decimal point.
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (cleaned === "") return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formatAmount(n: number): string {
  if (n === 0) return "$0.00";
  return `$${n.toFixed(2)}`;
}

function humanizeViolationType(t: string): string {
  // The DB stores snake_case types like "minimum_wage" or
  // "overtime_unauthorized". Render as a short uppercase code
  // for the PDF row — fits the compact monospace row layout.
  if (!t) return "—";
  return t
    .split("_")
    .filter(Boolean)
    .map((w) => w.slice(0, 4).toUpperCase())
    .join(" ");
}

// ── Footer (drawn on every page) ───────────────────────────────
function drawFooter(
  doc: jsPDF,
  checkId: string,
  pageNumber: number,
  totalPages: number,
): void {
  const footerY = PAGE_H - 32;

  setDrawColor(doc, RULE);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, footerY - 12, MARGIN + CONTENT_W, footerY - 12);

  // Left: wordmark
  doc.setFont("JetBrainsMono", "medium");
  doc.setFontSize(6.5);
  setTextColor(doc, MUTED);
  doc.text(
    `NOZEL  ·  CALIFORNIA PAYROLL COMPLIANCE  ·  ${checkId}`,
    MARGIN,
    footerY,
  );

  // Right: page number
  doc.text(`${pageNumber} / ${totalPages}`, MARGIN + CONTENT_W, footerY, {
    align: "right",
  });
}

// ── Entry point ────────────────────────────────────────────────
export function renderComplianceReportBuffer(
  check: ComplianceCheck,
  violations: Violation[],
  _user: User,
): Buffer {
  const doc = makeDoc();
  const ctx: DrawCtx = { doc, cursorY: MARGIN };

  const breakdown = computeBreakdown(violations);
  const totalViolations =
    breakdown.critical + breakdown.high + breakdown.medium + breakdown.low;

  drawCover(ctx, check);
  drawAtAGlance(ctx, check, breakdown, totalViolations);
  drawViolations(ctx, violations);

  // Draw footer on every page after the body is laid out, so we
  // know the final page count.
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, check.id, i, totalPages);
  }

  // jsPDF returns an ArrayBuffer when called with "arraybuffer".
  // We wrap in a Node Buffer to keep the route handler portable.
  const ab = doc.output("arraybuffer") as ArrayBuffer;
  return Buffer.from(new Uint8Array(ab));
}