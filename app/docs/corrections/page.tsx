"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Copy,
  Check,
  FileSpreadsheet,
  Download,
  ArrowRight,
  ArrowLeft,
  Layers,
  Upload,
  Code,
  Shield,
  Workflow,
  Info,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

// ─── CodeBlock Component ──────────────────────────────────────────────────────

function CodeBlock({
  code,
  section,
}: {
  code: string;
  language: string;
  section: string;
}) {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const copyToClipboard = async (text: string, sectionId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSection(sectionId);
      setTimeout(() => setCopiedSection(null), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedSection(sectionId);
      setTimeout(() => setCopiedSection(null), 2000);
    }
  };

  return (
    <div className="relative group">
      <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto">
        <code className="text-xs font-mono whitespace-pre text-foreground">
          {code}
        </code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, section)}
        className="absolute top-2 right-2 p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors opacity-0 group-hover:opacity-100"
        aria-label="Copy to clipboard"
      >
        {copiedSection === section ? (
          <Check className="h-4 w-4" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}

// ─── Sample CSV Data ──────────────────────────────────────────────────────────

const SAMPLE_CSVS: Record<string, { columns: string; rows: string }> = {
  gusto: {
    columns:
      "Employee Name,Regular Hours,Overtime Hours,Double Time Hours,Hourly Rate,Bonus,Adjustment,Notes",
    rows: `Jane Smith,,,,,75.00,,"[Meal Break Premium] Missed meal break penalty - 1hr at regular rate"
John Doe,40,,,,,,\"[Back Wages] Paid $12.00/hr below CA minimum $16.00/hr for 40 hours\"
Maria Garcia,,5,,20.00,,,"[Overtime] 5 overtime hours unpaid at 1.5x rate"`,
  },
  rippling: {
    columns:
      "Employee ID,Employee Name,Earning Code,Hours,Rate,Amount,Pay Period Start,Pay Period End,Memo",
    rows: `jane_smith,Jane Smith,MEAL_PREM,1.00,25.00,25.00,01/01/2025,01/15/2025,Missed meal break penalty
john_doe,John Doe,BACKWAGES,40.00,4.00,160.00,01/01/2025,01/15/2025,Minimum wage shortfall $12 vs $16/hr
maria_garcia,Maria Garcia,OT,5.00,30.00,150.00,01/01/2025,01/15/2025,Unpaid overtime at 1.5x`,
  },
  adp: {
    columns: "EmployeeID,EarningCode,Hours,Rate,Amount,CheckDate",
    rows: `jane_smith,BONUS,1.00,25.00,25.00,01/15/2025
john_doe,REG,40.00,4.00,160.00,01/15/2025
maria_garcia,OT,5.00,30.00,150.00,01/15/2025`,
  },
  quickbooks: {
    columns: "Employee,Item Name,Hours,Rate,Amount,Memo",
    rows: `Jane Smith,Premium Pay,1.00,25.00,25.00,Meal Break Premium: Missed meal break penalty
John Doe,Adjustment,,,,\"Back Wages: Paid $12.00/hr below CA minimum $16.00/hr\"
Maria Garcia,Overtime Pay,5.00,30.00,150.00,Overtime: 5 overtime hours unpaid at 1.5x rate`,
  },
  generic: {
    columns:
      "Employee ID,Employee Name,Pay Type,Earning Type,Hours,Hourly Rate,Amount,Pay Period,Reason,Violation Type,Severity,Law Citation",
    rows: `jane_smith,Jane Smith,Meal Break Premium,MEAL_BREAK_PREMIUM,1.00,25.00,25.00,,Missed meal break penalty,meal_rest_break,high,CA Labor Code §512
john_doe,John Doe,Back Wages,BACK_WAGES,40.00,4.00,160.00,,Paid $12.00/hr below CA minimum $16.00/hr,minimum_wage,critical,CA Labor Code §1182.12
maria_garcia,Maria Garcia,Overtime Pay,OVERTIME,5.00,30.00,150.00,,5 overtime hours unpaid at 1.5x rate,overtime,high,CA Labor Code §510`,
  },
};

// ─── Earning Code Tables ──────────────────────────────────────────────────────

interface EarningCodeRow {
  earningType: string;
  gusto: string;
  rippling: string;
  adp: string;
  quickbooks: string;
  generic: string;
}

const EARNING_CODE_TABLE: EarningCodeRow[] = [
  {
    earningType: "Regular Pay",
    gusto: "Regular Hours",
    rippling: "REG",
    adp: "REG",
    quickbooks: "Regular Pay",
    generic: "Regular Pay",
  },
  {
    earningType: "Overtime",
    gusto: "Overtime Hours",
    rippling: "OT",
    adp: "OT",
    quickbooks: "Overtime Pay",
    generic: "Overtime Pay",
  },
  {
    earningType: "Double Overtime",
    gusto: "Double Time Hours",
    rippling: "DT",
    adp: "OT2",
    quickbooks: "Double Overtime",
    generic: "Double Overtime Pay",
  },
  {
    earningType: "Adjustment",
    gusto: "Adjustment",
    rippling: "ADJ",
    adp: "MISC",
    quickbooks: "Adjustment",
    generic: "Adjustment",
  },
  {
    earningType: "Meal Break Premium",
    gusto: "Bonus",
    rippling: "MEAL_PREM",
    adp: "BONUS",
    quickbooks: "Premium Pay",
    generic: "Meal Break Premium",
  },
  {
    earningType: "Split Shift Premium",
    gusto: "Bonus",
    rippling: "SPLIT_PREM",
    adp: "BONUS",
    quickbooks: "Premium Pay",
    generic: "Split Shift Premium",
  },
  {
    earningType: "Rest Break Premium",
    gusto: "Bonus",
    rippling: "REST_PREM",
    adp: "BONUS",
    quickbooks: "Premium Pay",
    generic: "Rest Break Premium",
  },
  {
    earningType: "Reporting Time Pay",
    gusto: "Bonus",
    rippling: "REPORT_PAY",
    adp: "MISC",
    quickbooks: "Premium Pay",
    generic: "Reporting Time Pay",
  },
  {
    earningType: "Spread of Hours Pay",
    gusto: "Bonus",
    rippling: "SPREAD_PAY",
    adp: "MISC",
    quickbooks: "Premium Pay",
    generic: "Spread of Hours Pay",
  },
  {
    earningType: "On-Call Pay",
    gusto: "Bonus",
    rippling: "ONCALL",
    adp: "MISC",
    quickbooks: "Premium Pay",
    generic: "On-Call Pay",
  },
  {
    earningType: "Call-In Pay",
    gusto: "Bonus",
    rippling: "CALLIN",
    adp: "MISC",
    quickbooks: "Premium Pay",
    generic: "Call-In Pay",
  },
  {
    earningType: "Final Wages Penalty",
    gusto: "Adjustment",
    rippling: "FINAL_PEN",
    adp: "MISC",
    quickbooks: "Adjustment",
    generic: "Final Wages Penalty",
  },
  {
    earningType: "Sick Leave Pay",
    gusto: "Adjustment",
    rippling: "SICK",
    adp: "MISC",
    quickbooks: "Adjustment",
    generic: "Sick Leave Pay",
  },
  {
    earningType: "Vacation Payout",
    gusto: "Adjustment",
    rippling: "VAC",
    adp: "MISC",
    quickbooks: "Adjustment",
    generic: "Vacation Payout",
  },
  {
    earningType: "Back Wages",
    gusto: "Adjustment",
    rippling: "BACKWAGES",
    adp: "REG",
    quickbooks: "Adjustment",
    generic: "Back Wages",
  },
];

// ─── Payroll System Info ──────────────────────────────────────────────────────

const PAYROLL_SYSTEMS = [
  {
    id: "gusto",
    name: "Gusto",
    description:
      "Aggregated employee rows with Regular Hours, Overtime Hours, Double Time, Bonus, and Adjustment columns.",
    columns: [
      "Employee Name",
      "Regular Hours",
      "Overtime Hours",
      "Double Time Hours",
      "Hourly Rate",
      "Bonus",
      "Adjustment",
      "Notes",
    ],
    format: "One row per employee (aggregated)",
  },
  {
    id: "rippling",
    name: "Rippling",
    description:
      "One row per correction with system-specific earning codes (REG, OT, DT, MEAL_PREM, etc.) and pay period dates.",
    columns: [
      "Employee ID",
      "Employee Name",
      "Earning Code",
      "Hours",
      "Rate",
      "Amount",
      "Pay Period Start",
      "Pay Period End",
      "Memo",
    ],
    format: "One row per correction",
  },
  {
    id: "adp",
    name: "ADP",
    description:
      "ID-based format with ADP earning codes (REG, OT, OT2, MISC, BONUS). No spaces in column headers.",
    columns: [
      "EmployeeID",
      "EarningCode",
      "Hours",
      "Rate",
      "Amount",
      "CheckDate",
    ],
    format: "One row per correction",
  },
  {
    id: "quickbooks",
    name: "QuickBooks",
    description:
      "Aggregated by employee and earning type with human-readable item names (Regular Pay, Overtime Pay, Premium Pay, etc.).",
    columns: ["Employee", "Item Name", "Hours", "Rate", "Amount", "Memo"],
    format: "Aggregated by employee + earning type",
  },
  {
    id: "generic",
    name: "Generic (All Fields)",
    description:
      "Maximally descriptive format with all correction fields. Suitable for manual import or audit documentation.",
    columns: [
      "Employee ID",
      "Employee Name",
      "Pay Type",
      "Earning Type",
      "Hours",
      "Hourly Rate",
      "Amount",
      "Pay Period",
      "Reason",
      "Violation Type",
      "Severity",
      "Law Citation",
    ],
    format: "One row per correction (all fields)",
  },
];

// ─── Page Component ───────────────────────────────────────────────────────────

export default function CorrectionsDocsPage() {
  const [activeSystem, setActiveSystem] = useState<string>("gusto");

  return (
    <main className="min-h-screen bg-background">
      {/* Sticky Nav Header */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/docs">
              <Button variant="ghost" size="sm" className="gap-1">
                <ArrowLeft className="h-4 w-4" />
                API docs
              </Button>
            </Link>
            <Separator orientation="vertical" className="h-6" />
            <h1 className="text-sm font-medium text-foreground">
              Correction files
            </h1>
          </div>
          <div className="flex gap-2">
            <Link href="/samples/gusto-sample.csv" download>
              <Button variant="outline" size="sm" className="gap-2">
                <Download className="h-4 w-4" />
                Sample CSVs
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-16 space-y-12">
        {/* ─── Section 1: Hero ────────────────────────────────────────────── */}
        <section className="space-y-4 border-b border-border pb-10">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Docs · Correction files
              </p>
              <h1 className="text-3xl font-medium text-foreground tracking-tight">
                Correction files
              </h1>
            </div>
          </div>

          <p className="text-muted-foreground max-w-2xl">
            When Nozel detects compliance violations, it generates actionable
            payroll corrections — back-wages, premiums, and adjustments —
            ready to import into your payroll system. Choose from five
            supported formats: Gusto, Rippling, ADP, QuickBooks, or a
            universal Generic format.
          </p>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3 mt-8">
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <Layers className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Five payroll formats
                </p>
                <p className="text-xs text-muted-foreground">
                  Gusto, Rippling, ADP, QuickBooks, and Generic.
                </p>
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <Shield className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Fifteen earning types
                </p>
                <p className="text-xs text-muted-foreground">
                  Overtime, premiums, back wages, and more.
                </p>
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <Workflow className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Batch & single
                </p>
                <p className="text-xs text-muted-foreground">
                  Consolidated or per-file ZIP for batch exports.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* ─── Section 2: Supported Payroll Systems ──────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Supported payroll systems
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Each adapter transforms violation corrections into a CSV format
            native to the target payroll system. Select a system to see its
            column structure and sample output.
          </p>

          {/* System Selector Tabs */}
          <div className="flex flex-wrap gap-2">
            {PAYROLL_SYSTEMS.map((sys) => (
              <Button
                key={sys.id}
                variant={activeSystem === sys.id ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveSystem(sys.id)}
              >
                {sys.name}
              </Button>
            ))}
          </div>

          {/* Active System Detail */}
          {PAYROLL_SYSTEMS.filter((s) => s.id === activeSystem).map((sys) => (
            <Card key={sys.id}>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  {sys.name} format
                </CardTitle>
                <CardDescription>{sys.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                    Row format
                  </h4>
                  <Badge variant="secondary" className="font-normal">
                    {sys.format}
                  </Badge>
                </div>

                <div>
                  <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                    Columns
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {sys.columns.map((col) => (
                      <Badge
                        key={col}
                        variant="outline"
                        className="font-mono text-xs"
                      >
                        {col}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                    Sample CSV output
                  </h4>
                  <CodeBlock
                    code={
                      SAMPLE_CSVS[sys.id].columns +
                      "\n" +
                      SAMPLE_CSVS[sys.id].rows
                    }
                    language="csv"
                    section={`sample-${sys.id}`}
                  />
                </div>

                <div className="flex gap-2">
                  <Link href={`/samples/${sys.id}-sample.csv`} download>
                    <Button variant="outline" size="sm" className="gap-2">
                      <Download className="h-4 w-4" />
                      Download sample
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        <Separator />

        {/* ─── Section 3: Earning Code Reference ─────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Earning code reference
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Nozel maps fifteen canonical earning types to system-specific
            codes. This table shows how each earning type translates across
            all five payroll systems.
          </p>

          <div className="rounded-md border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-card">
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Earning type
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Gusto
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Rippling
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    ADP
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    QuickBooks
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Generic
                  </th>
                </tr>
              </thead>
              <tbody>
                {EARNING_CODE_TABLE.map((row, i) => (
                  <tr
                    key={row.earningType}
                    className={
                      i % 2 === 0
                        ? "border-b border-border bg-background"
                        : "border-b border-border bg-muted/20"
                    }
                  >
                    <td className="p-3 font-medium text-foreground">
                      {row.earningType}
                    </td>
                    <td className="p-3">
                      <code className="text-xs rounded bg-muted px-1.5 py-0.5 font-mono">
                        {row.gusto}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs rounded bg-muted px-1.5 py-0.5 font-mono">
                        {row.rippling}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs rounded bg-muted px-1.5 py-0.5 font-mono">
                        {row.adp}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs rounded bg-muted px-1.5 py-0.5 font-mono">
                        {row.quickbooks}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs rounded bg-muted px-1.5 py-0.5 font-mono">
                        {row.generic}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Separator />

        {/* ─── Section 4: Upload Guides ──────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Upload guides
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Step-by-step instructions for importing correction CSVs into each
            payroll system.
          </p>

          <div className="space-y-px overflow-hidden rounded-md border border-border bg-border">
            {[
              {
                name: "Gusto",
                steps: [
                  "Navigate to Payroll → Run Payroll in your Gusto dashboard.",
                  "Click Import Hours and select the downloaded CSV file.",
                  "Map columns: Employee Name, Regular Hours, Overtime Hours, etc.",
                  "Review the imported data and verify totals match the Nozel summary.",
                  "Submit the payroll run with the corrections applied.",
                ],
                image: "/images/docs/corrections/gusto-import.svg",
                alt: "Gusto payroll import screen showing CSV column mapping for Employee Name, Regular Hours, Overtime Hours, and other correction fields",
              },
              {
                name: "Rippling",
                steps: [
                  "Go to Pay → Payroll → Batch Import in Rippling.",
                  "Upload the CSV file and select \"Earning Adjustment\" as the import type.",
                  "Verify the earning codes (REG, OT, MEAL_PREM, etc.) are recognized.",
                  "Confirm employee IDs match your Rippling employee records.",
                  "Approve the batch import to apply corrections.",
                ],
                image: "/images/docs/corrections/rippling-import.svg",
                alt: "Rippling batch import screen showing earning code mapping for REG, OT, MEAL_PREM, and BACKWAGES codes",
              },
              {
                name: "ADP",
                steps: [
                  "Open ADP Workforce Now → Payroll → Batch Processing.",
                  "Select Import > Batch Adjustments and upload the CSV.",
                  "ADP will auto-map EmployeeID, EarningCode, Hours, Rate, Amount, and CheckDate.",
                  "Review the preview for any unmapped earning codes (REG, OT, OT2, MISC, BONUS).",
                  "Submit the batch for processing.",
                ],
                image: "/images/docs/corrections/adp-import.svg",
                alt: "ADP Workforce Now batch processing screen showing EmployeeID, EarningCode, Hours, Rate, Amount, and CheckDate columns",
              },
              {
                name: "QuickBooks",
                steps: [
                  "Navigate to Payroll → Employees → Import Time Data in QuickBooks.",
                  "Upload the CSV and map Employee, Item Name, Hours, Rate, and Amount.",
                  "Ensure the Item Names (Regular Pay, Overtime Pay, Premium Pay, Adjustment) exist in your payroll items list.",
                  "Review the Memo column for audit trail details.",
                  "Process the payroll with corrections applied.",
                ],
                image: "/images/docs/corrections/quickbooks-import.svg",
                alt: "QuickBooks import time data screen showing Employee, Item Name, Hours, Rate, Amount, and Memo columns",
              },
              {
                name: "Generic (Manual Import)",
                steps: [
                  "Open the Generic CSV in Excel or Google Sheets to review all correction details.",
                  "All 12 columns are included: Employee ID, Employee Name, Pay Type, Earning Type, Hours, Hourly Rate, Amount, Pay Period, Reason, Violation Type, Severity, and Law Citation.",
                  "Map the relevant columns to your payroll system's import template manually.",
                  "Use the Violation Type and Law Citation columns for audit documentation.",
                ],
                image: "/images/docs/corrections/generic-import.svg",
                alt: "Generic CSV opened in a spreadsheet showing all 12 columns including Employee ID, Pay Type, Earning Type, Violation Type, Severity, and Law Citation",
              },
            ].map((guide) => (
              <Card key={guide.name} className="border-0 rounded-none bg-card">
                <CardHeader>
                  <CardTitle className="text-base font-medium flex items-center gap-2">
                    <Upload className="h-4 w-4 text-muted-foreground" />
                    {guide.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                    {guide.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                  <div className="rounded-md overflow-hidden border border-border">
                    <Image
                      src={guide.image}
                      alt={guide.alt}
                      width={800}
                      height={400}
                      className="w-full h-auto"
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        {/* ─── Section 5: API Endpoint ───────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            API endpoint
          </h2>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <code className="text-sm font-mono">
                  /api/corrections/generate
                </code>
              </div>
              <CardDescription>
                Generate payroll correction CSVs from compliance analysis
                results.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Request Body */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Request body
                </h4>
                <CodeBlock
                  code={`{
  // Single check mode
  "analysisId": "check_abc123",
  "payrollSystem": "gusto",

  // OR batch mode
  "batchId": "batch_xyz789",
  "payrollSystem": "rippling",

  // Optional
  "preview": false,
  "mode": "consolidated"  // "consolidated" | "separate"
}`}
                  language="json"
                  section="correction-request"
                />
              </div>

              {/* Parameters Table */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Parameters
                </h4>
                <div className="rounded-md border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-card">
                        <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          Parameter
                        </th>
                        <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          Type
                        </th>
                        <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          Required
                        </th>
                        <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          Description
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        {
                          name: "analysisId",
                          type: "string",
                          required: "One of",
                          desc: "Single compliance check ID",
                        },
                        {
                          name: "batchId",
                          type: "string",
                          required: "One of",
                          desc: "Batch upload ID for multi-file corrections",
                        },
                        {
                          name: "payrollSystem",
                          type: "string",
                          required: "Required*",
                          desc: "Target payroll system: gusto, rippling, adp, quickbooks, generic",
                        },
                        {
                          name: "preview",
                          type: "boolean",
                          required: "Optional",
                          desc: "If true, returns JSON summary instead of CSV",
                        },
                        {
                          name: "mode",
                          type: "string",
                          required: "Optional",
                          desc: 'Batch only: "consolidated" (single CSV) or "separate" (ZIP with per-file CSVs)',
                        },
                      ].map((row, i, arr) => (
                        <tr
                          key={row.name}
                          className={
                            i === arr.length - 1
                              ? "bg-background"
                              : "border-b border-border bg-background"
                          }
                        >
                          <td className="p-3">
                            <code className="text-xs font-mono">
                              {row.name}
                            </code>
                          </td>
                          <td className="p-3 text-foreground font-mono text-xs">
                            {row.type}
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                row.required === "Required*"
                                  ? "destructive"
                                  : row.required === "Optional"
                                    ? "outline"
                                    : "secondary"
                              }
                              className="font-normal"
                            >
                              {row.required}
                            </Badge>
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {row.desc}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  * Required for CSV generation; not required when{" "}
                  <code className="font-mono">preview: true</code>
                </p>
              </div>

              {/* Response: CSV */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response — CSV (200 OK)
                </h4>
                <CodeBlock
                  code={`# Nozel Payroll Corrections - Review before upload
# Generated: 2025-01-15T10:30:00.000Z
# Analysis ID: check_abc123
# Payroll System: gusto
# Total Corrections: 3

Employee Name,Regular Hours,Overtime Hours,...
Jane Smith,,,75.00,,...`}
                  language="csv"
                  section="correction-csv-response"
                />
                <div className="mt-2 text-sm text-muted-foreground">
                  <p>
                    Response headers include{" "}
                    <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                      X-Corrections-Count
                    </code>{" "}
                    and{" "}
                    <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                      X-Total-Amount
                    </code>{" "}
                    for quick summary access.
                  </p>
                </div>
              </div>

              {/* Response: Preview JSON */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response — preview JSON (200 OK)
                </h4>
                <CodeBlock
                  code={`{
  "success": true,
  "summary": {
    "total_employees": 3,
    "total_corrections": 5,
    "total_adjustment_amount": 1250.00,
    "by_earning_type": {
      "BACK_WAGES": { "count": 2, "amount": 800.00 },
      "OVERTIME": { "count": 1, "amount": 300.00 },
      "MEAL_BREAK_PREMIUM": { "count": 2, "amount": 150.00 }
    },
    "by_severity": {
      "critical": 1,
      "high": 3,
      "medium": 1,
      "low": 0
    },
    "employees_affected": [
      {
        "employee_id": "john_doe",
        "employee_name": "John Doe",
        "total_owed": 640.00,
        "pay_period": null
      }
    ]
  }
}`}
                  language="json"
                  section="correction-preview-response"
                />
              </div>

              {/* Response: ZIP */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response — ZIP (separate mode, 200 OK)
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  When{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                    mode: &quot;separate&quot;
                  </code>{" "}
                  is set for batch requests, the response is a ZIP archive
                  containing one CSV per source file. Content-Type is{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                    application/zip
                  </code>
                  .
                </p>
                <CodeBlock
                  code={`nozel-corrections-batch-gusto-2025-01-15.zip
├── nozel-corrections-payroll-jan-gusto-2025-01-15.csv
├── nozel-corrections-payroll-feb-gusto-2025-01-15.csv
└── nozel-corrections-payroll-mar-gusto-2025-01-15.csv`}
                  language="text"
                  section="correction-zip-structure"
                />
              </div>

              {/* cURL Example */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  cURL
                </h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.io/api/corrections/generate \\
  -H "Content-Type: application/json" \\
  -H "Cookie: __session=<clerk-session>" \\
  -d '{
    "analysisId": "check_abc123",
    "payrollSystem": "gusto"
  }' \\
  -o corrections.csv`}
                  language="bash"
                  section="correction-curl"
                />
              </div>

              {/* JavaScript Example */}
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  JavaScript
                </h4>
                <CodeBlock
                  code={`// Generate and download correction CSV
const response = await fetch('/api/corrections/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    analysisId: 'check_abc123',
    payrollSystem: 'gusto'
  })
});

// Download the CSV
const blob = await response.blob();
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = 'corrections.csv';
a.click();

// Preview mode
const preview = await fetch('/api/corrections/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    analysisId: 'check_abc123',
    preview: true
  })
});

const { summary } = await preview.json();
console.log(\`Total owed: $\${summary.total_adjustment_amount}\`);
console.log(\`Employees affected: \${summary.total_employees}\`);`}
                  language="javascript"
                  section="correction-javascript"
                />
              </div>
            </CardContent>
          </Card>
        </section>

        <Separator />

        {/* ─── Section 6: Workflow Diagram ────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            How it works
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            The correction pipeline transforms compliance violations into
            payroll-ready CSV files in four stages.
          </p>

          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
            {[
              {
                step: 1,
                title: "Analyze",
                body: "Upload payroll data and run compliance analysis.",
              },
              {
                step: 2,
                title: "Transform",
                body: "Violations → canonical PayrollCorrection objects.",
              },
              {
                step: 3,
                title: "Adapt",
                body: "Map corrections to system-specific CSV format.",
              },
              {
                step: 4,
                title: "Import",
                body: "Upload CSV into your payroll system.",
              },
            ].map((item) => (
              <Card key={item.step} className="border-0 rounded-none bg-card">
                <CardContent className="pt-6 space-y-2">
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    0{item.step}
                  </span>
                  <p className="text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="rounded-md border border-border bg-card p-4 flex items-start gap-3">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground mb-1">
                Violation → correction mapping
              </p>
              <p className="text-sm text-muted-foreground">
                Each violation type maps to a specific earning type. For
                example,{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  minimum_wage
                </code>{" "}
                →{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  BACK_WAGES
                </code>
                ,{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  meal_rest_break
                </code>{" "}
                →{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  MEAL_BREAK_PREMIUM
                </code>
                ,{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  overtime
                </code>{" "}
                →{" "}
                <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono">
                  OVERTIME
                </code>
                . Corrections are aggregated by employee and earning type
                before export.
              </p>
            </div>
          </div>
        </section>

        <Separator />

        {/* ─── Section 7: Best Practices ─────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Best practices
          </h2>

          <div className="space-y-px overflow-hidden rounded-md border border-border bg-border">
            {[
              {
                title: "Always preview before downloading",
                body: "Use preview: true to get a JSON summary of corrections before generating the CSV. This lets you verify the total adjustment amount, employee count, and severity breakdown without downloading a file.",
              },
              {
                title: "Review the CSV header block",
                body: "Every generated CSV starts with a comment header containing the generation timestamp, analysis/batch ID, payroll system, and total corrections count. Use this for audit traceability. Note: some payroll systems may skip comment lines automatically; others may require you to remove them before import.",
              },
              {
                title: "Use Generic format for audits",
                body: "The Generic format includes all 12 columns — including Violation Type, Severity, and Law Citation — making it ideal for compliance audit documentation. Download both your payroll-specific CSV and a Generic CSV for record-keeping.",
              },
              {
                title: "Use separate mode for large batches",
                body: 'When exporting corrections for a batch with many source files, use mode: "separate" to get a ZIP with one CSV per source file. This makes it easier to review and import corrections per pay period or department.',
              },
              {
                title: "Verify employee ID matching",
                body: "Correction CSVs use derived employee IDs from the analyzed payroll data. Before importing, verify that employee IDs or names in the CSV match your payroll system's records. ADP and Rippling use ID-based matching; Gusto and QuickBooks use name-based matching.",
              },
            ].map((item) => (
              <Card key={item.title} className="border-0 rounded-none bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-medium">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        {/* ─── Section 8: Error Codes ────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Error responses
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            The corrections endpoint returns standard HTTP error codes with
            descriptive messages.
          </p>

          <div className="rounded-md border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-card">
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Status
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Error
                  </th>
                  <th className="text-left p-3 text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Description
                  </th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    code: "401",
                    name: "Unauthorized",
                    desc: "Missing or invalid Clerk session",
                  },
                  {
                    code: "400",
                    name: "Missing analysisId/batchId",
                    desc: "Must provide exactly one of analysisId or batchId",
                  },
                  {
                    code: "400",
                    name: "Invalid payroll system",
                    desc: "payrollSystem must be one of: gusto, rippling, adp, quickbooks, generic",
                  },
                  {
                    code: "400",
                    name: "Batch still processing",
                    desc: "Cannot generate corrections while batch is processing",
                  },
                  {
                    code: "404",
                    name: "Not found",
                    desc: "Analysis or batch not found, or access denied",
                  },
                  {
                    code: "429",
                    name: "Rate limit exceeded",
                    desc: "Too many requests — check X-RateLimit-Reset header",
                  },
                ].map((row, i, arr) => (
                  <tr
                    key={i}
                    className={
                      i === arr.length - 1
                        ? "bg-background"
                        : "border-b border-border bg-background"
                    }
                  >
                    <td className="p-3">
                      <span className="font-mono text-sm tabular-nums text-foreground">
                        {row.code}
                      </span>
                    </td>
                    <td className="p-3 text-foreground">{row.name}</td>
                    <td className="p-3 text-muted-foreground">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Separator />

        {/* ─── Section 9: Need Help ──────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Need help?
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            For questions about correction file formats, payroll system
            compatibility, or integration assistance.
          </p>

          <div className="flex gap-3 flex-wrap">
            <Link href="/contact">
              <Button className="gap-2">
                Contact support
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/docs">
              <Button variant="outline" className="gap-2">
                <Code className="h-4 w-4" />
                API documentation
              </Button>
            </Link>
          </div>
        </section>

        <div className="py-8">
          <p className="text-xs text-muted-foreground text-center">
            Last updated · February 2025 · Corrections API v1.0
          </p>
        </div>
      </div>
    </main>
  );
}