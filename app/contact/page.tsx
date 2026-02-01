import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact Nozel | Sales, Support & Partnership Inquiries",
  description:
    "Get in touch with Nozel's team for payroll compliance questions, enterprise sales, technical support, or partnership opportunities. We respond within 1 business day.",
};

const contacts = [
  {
    label: "Email",
    value: "srijan@nozel.in",
    href: "mailto:srijan@nozel.in",
    helper: "We aim to respond within 1 business day.",
  },
  {
    label: "Phone",
    value: "+91 8851604504",
    href: "tel:+918851604504",
    helper: "Mon–Fri, 9:00–18:00 IST",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12 space-y-10">
      <div className="space-y-2">
        <p className="text-sm uppercase tracking-wide text-muted-foreground">
          We would love to talk
        </p>
        <h1 className="text-3xl font-bold">Contact Nozel</h1>
        <p className="text-muted-foreground">
          Nozel, Inc. builds AI-native compliance tooling to help HR managers
          stay ahead of payroll regulations. Reach out for support, sales, or
          partnerships.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {contacts.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-border/60 bg-card/70 p-4 shadow-sm"
          >
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {item.label}
            </p>
            <Link
              href={item.href}
              className="text-lg font-semibold text-foreground underline"
            >
              {item.value}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">{item.helper}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2 rounded-lg border border-border/60 bg-card/70 p-4 shadow-sm">
        <p className="text-sm uppercase tracking-wide text-muted-foreground">
          Company
        </p>
        <p className="text-lg font-semibold text-foreground">Nozel, Inc.</p>
        <p className="text-sm text-muted-foreground">Founder: Srijan Krishan</p>
        <p className="text-sm text-muted-foreground">
          AI-native compliance for HR and payroll teams.
        </p>
      </div>
    </div>
  );
}
