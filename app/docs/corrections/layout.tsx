import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Correction Files Documentation | Nozel",
  description:
    "Export payroll correction CSVs formatted for Gusto, Rippling, ADP, QuickBooks, or Generic systems. Learn about earning codes, upload guides, and the corrections API.",
};

export default function CorrectionsDocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
