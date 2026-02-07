"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Copy,
  CheckCircle,
  FileSpreadsheet,
  Download,
  ArrowRight,
  ArrowLeft,
  Layers,
  Table,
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
  language,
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
      // Fallback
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
      <pre className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 overflow-x-auto">
        <code className="text-sm text-zinc-300 font-mono whitespace-pre">
          {code}
        </code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, section)}
        className="absolute top-2 right-2 p-2 rounded-md bg-zinc-800 hover:bg-zinc-700 transition-colors opacity-0 group-hover:opacity-100"
      >
        {copiedSection === section ? (
          <CheckCircle className="h-4 w-4 text-green-400" />
        ) : (
          <Copy className="h-4 w-4 text-zinc-400" />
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
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b">
        <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/docs">
              <Button variant="ghost" size="sm" className="gap-1">
                <ArrowLeft className="h-4 w-4" />
                API Docs
              </Button>
            </Link>
            <Separator orientation="vertical" className="h-6" />
            <h1 className="font-semibold">Correction Files</h1>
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

      <div className="max-w-4xl mx-auto px-6 py-12">
        {/* ─── Section 1: Hero ────────────────────────────────────────────── */}
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <FileSpreadsheet className="h-10 w-10 text-blue-500" />
            <div>
              <h1 className="text-3xl font-bold">Correction Files</h1>
              <p className="text-muted-foreground">
                Export payroll correction CSVs formatted for your payroll system
              </p>
            </div>
          </div>

          <p className="text-muted-foreground mb-6 leading-relaxed">
            When Nozel detects compliance violations, it generates actionable
            payroll corrections — back-wages, premiums, and adjustments — ready
            to import into your payroll system. Choose from five supported
            formats: Gusto, Rippling, ADP, QuickBooks, or a universal Generic
            format.
          </p>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <Layers className="h-8 w-8 mb-2 text-blue-500" />
                <h3 className="font-semibold mb-1">5 Payroll Formats</h3>
                <p className="text-sm text-muted-foreground">
                  Gusto, Rippling, ADP, QuickBooks, and Generic
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <Shield className="h-8 w-8 mb-2 text-green-500" />
                <h3 className="font-semibold mb-1">15 Earning Types</h3>
                <p className="text-sm text-muted-foreground">
                  Overtime, premiums, back wages, and more
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <Workflow className="h-8 w-8 mb-2 text-purple-500" />
                <h3 className="font-semibold mb-1">Batch & Single</h3>
                <p className="text-sm text-muted-foreground">
                  Consolidated or per-file ZIP for batch exports
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 2: Supported Payroll Systems ──────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Supported Payroll Systems</h2>
          <p className="text-muted-foreground mb-6">
            Each adapter transforms violation corrections into a CSV format
            native to the target payroll system. Select a system to see its
            column structure and sample output.
          </p>

          {/* System Selector Tabs */}
          <div className="flex flex-wrap gap-2 mb-6">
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
                <CardTitle>{sys.name} Format</CardTitle>
                <CardDescription>{sys.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Row Format</h4>
                  <Badge variant="secondary">{sys.format}</Badge>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Columns</h4>
                  <div className="flex flex-wrap gap-2">
                    {sys.columns.map((col) => (
                      <Badge key={col} variant="outline">
                        {col}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Sample CSV Output</h4>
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
                      Download Sample
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 3: Earning Code Reference ─────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Earning Code Reference</h2>
          <p className="text-muted-foreground mb-6">
            Nozel maps 15 canonical earning types to system-specific codes. This
            table shows how each earning type translates across all five payroll
            systems.
          </p>

          <div className="border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-semibold">Earning Type</th>
                  <th className="text-left p-3 font-semibold">Gusto</th>
                  <th className="text-left p-3 font-semibold">Rippling</th>
                  <th className="text-left p-3 font-semibold">ADP</th>
                  <th className="text-left p-3 font-semibold">QuickBooks</th>
                  <th className="text-left p-3 font-semibold">Generic</th>
                </tr>
              </thead>
              <tbody>
                {EARNING_CODE_TABLE.map((row, i) => (
                  <tr
                    key={row.earningType}
                    className={i % 2 === 0 ? "bg-background" : "bg-muted/20"}
                  >
                    <td className="p-3 font-medium">{row.earningType}</td>
                    <td className="p-3">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {row.gusto}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {row.rippling}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {row.adp}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {row.quickbooks}
                      </code>
                    </td>
                    <td className="p-3">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {row.generic}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 4: Upload Guides ──────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Upload Guides</h2>
          <p className="text-muted-foreground mb-6">
            Step-by-step instructions for importing correction CSVs into each
            payroll system.
          </p>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Gusto
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>
                    Navigate to <strong>Payroll → Run Payroll</strong> in your
                    Gusto dashboard.
                  </li>
                  <li>
                    Click <strong>Import Hours</strong> and select the
                    downloaded CSV file.
                  </li>
                  <li>
                    Map columns: Employee Name, Regular Hours, Overtime Hours,
                    etc.
                  </li>
                  <li>
                    Review the imported data and verify totals match the Nozel
                    summary.
                  </li>
                  <li>Submit the payroll run with the corrections applied.</li>
                </ol>
                <div className="mt-4 rounded-lg overflow-hidden border border-zinc-800">
                  <Image
                    src="/images/docs/corrections/gusto-import.svg"
                    alt="Gusto payroll import screen showing CSV column mapping for Employee Name, Regular Hours, Overtime Hours, and other correction fields"
                    width={800}
                    height={400}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Rippling
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>
                    Go to <strong>Pay → Payroll → Batch Import</strong> in
                    Rippling.
                  </li>
                  <li>
                    Upload the CSV file and select &quot;Earning
                    Adjustment&quot; as the import type.
                  </li>
                  <li>
                    Verify the earning codes (REG, OT, MEAL_PREM, etc.) are
                    recognized.
                  </li>
                  <li>
                    Confirm employee IDs match your Rippling employee records.
                  </li>
                  <li>Approve the batch import to apply corrections.</li>
                </ol>
                <div className="mt-4 rounded-lg overflow-hidden border border-zinc-800">
                  <Image
                    src="/images/docs/corrections/rippling-import.svg"
                    alt="Rippling batch import screen showing earning code mapping for REG, OT, MEAL_PREM, and BACKWAGES codes"
                    width={800}
                    height={400}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  ADP
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>
                    Open{" "}
                    <strong>
                      ADP Workforce Now → Payroll → Batch Processing
                    </strong>
                    .
                  </li>
                  <li>
                    Select <strong>Import &gt; Batch Adjustments</strong> and
                    upload the CSV.
                  </li>
                  <li>
                    ADP will auto-map EmployeeID, EarningCode, Hours, Rate,
                    Amount, and CheckDate.
                  </li>
                  <li>
                    Review the preview for any unmapped earning codes (REG, OT,
                    OT2, MISC, BONUS).
                  </li>
                  <li>Submit the batch for processing.</li>
                </ol>
                <div className="mt-4 rounded-lg overflow-hidden border border-zinc-800">
                  <Image
                    src="/images/docs/corrections/adp-import.svg"
                    alt="ADP Workforce Now batch processing screen showing EmployeeID, EarningCode, Hours, Rate, Amount, and CheckDate columns"
                    width={800}
                    height={400}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  QuickBooks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>
                    Navigate to{" "}
                    <strong>Payroll → Employees → Import Time Data</strong> in
                    QuickBooks.
                  </li>
                  <li>
                    Upload the CSV and map Employee, Item Name, Hours, Rate, and
                    Amount.
                  </li>
                  <li>
                    Ensure the Item Names (Regular Pay, Overtime Pay, Premium
                    Pay, Adjustment) exist in your payroll items list.
                  </li>
                  <li>Review the Memo column for audit trail details.</li>
                  <li>Process the payroll with corrections applied.</li>
                </ol>
                <div className="mt-4 rounded-lg overflow-hidden border border-zinc-800">
                  <Image
                    src="/images/docs/corrections/quickbooks-import.svg"
                    alt="QuickBooks import time data screen showing Employee, Item Name, Hours, Rate, Amount, and Memo columns"
                    width={800}
                    height={400}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Generic (Manual Import)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>
                    Open the Generic CSV in Excel or Google Sheets to review all
                    correction details.
                  </li>
                  <li>
                    All 12 columns are included: Employee ID, Employee Name, Pay
                    Type, Earning Type, Hours, Hourly Rate, Amount, Pay Period,
                    Reason, Violation Type, Severity, and Law Citation.
                  </li>
                  <li>
                    Map the relevant columns to your payroll system&apos;s
                    import template manually.
                  </li>
                  <li>
                    Use the Violation Type and Law Citation columns for audit
                    documentation.
                  </li>
                </ol>
                <div className="mt-4 rounded-lg overflow-hidden border border-zinc-800">
                  <Image
                    src="/images/docs/corrections/generic-import.svg"
                    alt="Generic CSV opened in a spreadsheet showing all 12 columns including Employee ID, Pay Type, Earning Type, Violation Type, Severity, and Law Citation"
                    width={800}
                    height={400}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 5: API Endpoint ───────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">API Endpoint</h2>

          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge className="bg-green-500/20 text-green-400">POST</Badge>
                <code className="text-sm font-mono">
                  /api/corrections/generate
                </code>
              </div>
              <CardDescription>
                Generate payroll correction CSVs from compliance analysis
                results
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Request Body */}
              <div>
                <h4 className="font-semibold mb-2">Request Body</h4>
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
                <h4 className="font-semibold mb-2">Parameters</h4>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-3">Parameter</th>
                        <th className="text-left p-3">Type</th>
                        <th className="text-left p-3">Required</th>
                        <th className="text-left p-3">Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="p-3">
                          <code className="text-xs">analysisId</code>
                        </td>
                        <td className="p-3">string</td>
                        <td className="p-3">
                          <Badge variant="secondary">One of</Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          Single compliance check ID
                        </td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-3">
                          <code className="text-xs">batchId</code>
                        </td>
                        <td className="p-3">string</td>
                        <td className="p-3">
                          <Badge variant="secondary">One of</Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          Batch upload ID for multi-file corrections
                        </td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-3">
                          <code className="text-xs">payrollSystem</code>
                        </td>
                        <td className="p-3">string</td>
                        <td className="p-3">
                          <Badge variant="destructive">Required*</Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          Target payroll system: gusto, rippling, adp,
                          quickbooks, generic
                        </td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-3">
                          <code className="text-xs">preview</code>
                        </td>
                        <td className="p-3">boolean</td>
                        <td className="p-3">
                          <Badge variant="outline">Optional</Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          If true, returns JSON summary instead of CSV
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3">
                          <code className="text-xs">mode</code>
                        </td>
                        <td className="p-3">string</td>
                        <td className="p-3">
                          <Badge variant="outline">Optional</Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          Batch only: &quot;consolidated&quot; (single CSV) or
                          &quot;separate&quot; (ZIP with per-file CSVs)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  * Required for CSV generation; not required when{" "}
                  <code>preview: true</code>
                </p>
              </div>

              {/* Response: CSV */}
              <div>
                <h4 className="font-semibold mb-2">Response — CSV (200 OK)</h4>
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
                    <code className="text-xs bg-muted px-1 py-0.5 rounded">
                      X-Corrections-Count
                    </code>{" "}
                    and{" "}
                    <code className="text-xs bg-muted px-1 py-0.5 rounded">
                      X-Total-Amount
                    </code>{" "}
                    for quick summary access.
                  </p>
                </div>
              </div>

              {/* Response: Preview JSON */}
              <div>
                <h4 className="font-semibold mb-2">
                  Response — Preview JSON (200 OK)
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
                <h4 className="font-semibold mb-2">
                  Response — ZIP (Separate Mode, 200 OK)
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  When{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    mode: &quot;separate&quot;
                  </code>{" "}
                  is set for batch requests, the response is a ZIP archive
                  containing one CSV per source file. Content-Type is{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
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
                <h4 className="font-semibold mb-2">cURL Example</h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.in/api/corrections/generate \\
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
                <h4 className="font-semibold mb-2">JavaScript Example</h4>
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

// ─── Preview mode ───────────────────────────────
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

        <Separator className="mb-12" />

        {/* ─── Section 6: Workflow Diagram ────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">How It Works</h2>
          <p className="text-muted-foreground mb-6">
            The correction pipeline transforms compliance violations into
            payroll-ready CSV files in four stages.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-blue-500 font-bold">1</span>
                </div>
                <h4 className="font-semibold mb-1">Analyze</h4>
                <p className="text-xs text-muted-foreground">
                  Upload payroll data and run compliance analysis
                </p>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-green-500 font-bold">2</span>
                </div>
                <h4 className="font-semibold mb-1">Transform</h4>
                <p className="text-xs text-muted-foreground">
                  Violations → canonical PayrollCorrection objects
                </p>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-purple-500 font-bold">3</span>
                </div>
                <h4 className="font-semibold mb-1">Adapt</h4>
                <p className="text-xs text-muted-foreground">
                  Map corrections to system-specific CSV format
                </p>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center mx-auto mb-3">
                  <span className="text-orange-500 font-bold">4</span>
                </div>
                <h4 className="font-semibold mb-1">Import</h4>
                <p className="text-xs text-muted-foreground">
                  Upload CSV into your payroll system
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-500 mt-0.5" />
              <div>
                <p className="text-sm font-semibold mb-1">
                  Violation → Correction Mapping
                </p>
                <p className="text-sm text-muted-foreground">
                  Each violation type maps to a specific earning type. For
                  example,{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    minimum_wage
                  </code>{" "}
                  →{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    BACK_WAGES
                  </code>
                  ,{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    meal_rest_break
                  </code>{" "}
                  →{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    MEAL_BREAK_PREMIUM
                  </code>
                  ,{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    overtime
                  </code>{" "}
                  →{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    OVERTIME
                  </code>
                  . Corrections are aggregated by employee and earning type
                  before export.
                </p>
              </div>
            </div>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 7: Best Practices ─────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Best Practices</h2>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Always Preview Before Downloading
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Use{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    preview: true
                  </code>{" "}
                  to get a JSON summary of corrections before generating the
                  CSV. This lets you verify the total adjustment amount,
                  employee count, and severity breakdown without downloading a
                  file.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Review the CSV Header Block
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Every generated CSV starts with a comment header containing
                  the generation timestamp, analysis/batch ID, payroll system,
                  and total corrections count. Use this for audit traceability.
                  Note: some payroll systems may skip comment lines
                  automatically; others may require you to remove them before
                  import.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Use Generic Format for Audits
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  The Generic format includes all 12 columns — including
                  Violation Type, Severity, and Law Citation — making it ideal
                  for compliance audit documentation. Download both your
                  payroll-specific CSV and a Generic CSV for record-keeping.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Use Separate Mode for Large Batches
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  When exporting corrections for a batch with many source files,
                  use{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    mode: &quot;separate&quot;
                  </code>{" "}
                  to get a ZIP with one CSV per source file. This makes it
                  easier to review and import corrections per pay period or
                  department.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Verify Employee ID Matching
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Correction CSVs use derived employee IDs from the analyzed
                  payroll data. Before importing, verify that employee IDs or
                  names in the CSV match your payroll system&apos;s records. ADP
                  and Rippling use ID-based matching; Gusto and QuickBooks use
                  name-based matching.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 8: Error Codes ────────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Error Responses</h2>
          <p className="text-muted-foreground mb-6">
            The corrections endpoint returns standard HTTP error codes with
            descriptive messages.
          </p>

          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3">Status</th>
                  <th className="text-left p-3">Error</th>
                  <th className="text-left p-3">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="p-3">
                    <Badge className="bg-red-500/20 text-red-400">401</Badge>
                  </td>
                  <td className="p-3">Unauthorized</td>
                  <td className="p-3 text-muted-foreground">
                    Missing or invalid Clerk session
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="p-3">
                    <Badge className="bg-yellow-500/20 text-yellow-400">
                      400
                    </Badge>
                  </td>
                  <td className="p-3">Missing analysisId/batchId</td>
                  <td className="p-3 text-muted-foreground">
                    Must provide exactly one of analysisId or batchId
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="p-3">
                    <Badge className="bg-yellow-500/20 text-yellow-400">
                      400
                    </Badge>
                  </td>
                  <td className="p-3">Invalid payroll system</td>
                  <td className="p-3 text-muted-foreground">
                    payrollSystem must be one of: gusto, rippling, adp,
                    quickbooks, generic
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="p-3">
                    <Badge className="bg-yellow-500/20 text-yellow-400">
                      400
                    </Badge>
                  </td>
                  <td className="p-3">Batch still processing</td>
                  <td className="p-3 text-muted-foreground">
                    Cannot generate corrections while batch is processing
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="p-3">
                    <Badge className="bg-red-500/20 text-red-400">404</Badge>
                  </td>
                  <td className="p-3">Not found</td>
                  <td className="p-3 text-muted-foreground">
                    Analysis or batch not found, or access denied
                  </td>
                </tr>
                <tr>
                  <td className="p-3">
                    <Badge className="bg-red-500/20 text-red-400">429</Badge>
                  </td>
                  <td className="p-3">Rate limit exceeded</td>
                  <td className="p-3 text-muted-foreground">
                    Too many requests — check X-RateLimit-Reset header
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* ─── Section 9: Need Help ──────────────────────────────────────── */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Need Help?</h2>
          <p className="text-muted-foreground mb-6">
            For questions about correction file formats, payroll system
            compatibility, or integration assistance:
          </p>

          <div className="flex gap-3">
            <Link href="/contact">
              <Button className="gap-2">
                Contact Support
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/docs">
              <Button variant="outline" className="gap-2">
                <Code className="h-4 w-4" />
                API Documentation
              </Button>
            </Link>
          </div>
        </section>

        <div className="py-8">
          <p className="text-xs text-muted-foreground text-center">
            Last updated: February 2025 | Corrections API v1.0
          </p>
        </div>
      </div>
    </main>
  );
}
