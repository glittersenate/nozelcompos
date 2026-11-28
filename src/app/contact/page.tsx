import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact | Nozel",
  description:
    "Get in touch with the Nozel team for payroll compliance questions, sales, or technical support. We respond within one business day.",
};

const contacts = [
  {
    label: "Email",
    value: "srijan@nozel.in",
    href: "mailto:srijan@nozel.in",
    helper: "We aim to respond within one business day.",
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
    <div className="mx-auto max-w-3xl px-6 py-16 space-y-12">
      <div className="space-y-3 border-b border-border pb-8">
        <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Contact
        </p>
        <h1 className="text-3xl font-medium text-foreground tracking-tight">
          Get in touch
        </h1>
        <p className="text-muted-foreground max-w-xl">
          Nozel helps payroll teams across India stay ahead of statutory
          compliance — PF, ESI, TDS, gratuity, bonus, and minimum wages.
          Reach out for sales, support, or partnership questions.
        </p>
      </div>

      <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2">
        {contacts.map((item) => (
          <div key={item.label} className="bg-card p-5 space-y-2">
            <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              {item.label}
            </p>
            <Link
              href={item.href}
              className="block text-base font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
            >
              {item.value}
            </Link>
            <p className="text-sm text-muted-foreground">{item.helper}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2 rounded-md border border-border bg-card p-5">
        <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Company
        </p>
        <p className="text-base font-medium text-foreground">Nozel, Inc.</p>
        <p className="text-sm text-muted-foreground">Founder: Srijan Krishan</p>
        <p className="text-sm text-muted-foreground">
          Payroll compliance, checked before it becomes expensive.
        </p>
      </div>
    </div>
  );
}