"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { motion } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  submitBookDemo,
  type BookDemoFieldErrors,
  type BookDemoState,
} from "@/app/book-demo/actions";

const TOTAL_STEPS = 5;

const PAYROLL_OPTIONS = [
  { value: "adp", label: "ADP" },
  { value: "gusto", label: "Gusto" },
  { value: "quickbooks", label: "QuickBooks" },
  { value: "rippling", label: "Rippling" },
  { value: "other", label: "Other" },
];

const EMPLOYEE_OPTIONS = [
  { value: "lt25", label: "Fewer than 25" },
  { value: "25-100", label: "25 – 100" },
  { value: "100-500", label: "100 – 500" },
  { value: "500+", label: "500+" },
];

const COVERAGE_OPTIONS = [
  { value: "yes", label: "Yes — we have CA employees" },
  { value: "no", label: "No — pre-launching in CA" },
];

const INITIAL_STATE: BookDemoState = { status: "idle" };

type Values = {
  name: string;
  email: string;
  company: string;
  role: string;
  payrollProvider: string;
  employeeCount: string;
  caCoverage: string;
  notes: string;
};

const INITIAL_VALUES: Values = {
  name: "",
  email: "",
  company: "",
  role: "",
  payrollProvider: "",
  employeeCount: "",
  caCoverage: "",
  notes: "",
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="group">
      {pending ? "Sending…" : "Book demo"}
      {!pending && (
        <span
          aria-hidden
          className="ml-2 inline-block transition-transform group-hover:translate-x-0.5"
        >
          →
        </span>
      )}
    </Button>
  );
}

export function IntakeForm() {
  const [state, formAction] = useFormState(submitBookDemo, INITIAL_STATE);
  const [values, setValues] = React.useState<Values>(INITIAL_VALUES);
  const fieldErrors: BookDemoFieldErrors | undefined =
    state.status === "error" ? state.fieldErrors : undefined;

  const setField = <K extends keyof Values>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));

  const setSelect = <K extends keyof Values>(key: K) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));

  if (state.status === "ok") {
    return (
      <div className="rounded-lg border border-border bg-card">
        <SuccessPanel />
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {state.status === "error" ? "Please review" : "Demo request"}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          5 short steps
        </span>
      </div>

      <form action={formAction} className="px-6 py-8 sm:px-10 sm:py-10">
        {/* Hidden mirrors for the form. Radix Select doesn't expose `name` to
            FormData directly, so we mirror every controlled value into a
            hidden input. */}
        {Object.entries(values).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}

        <div className="space-y-14">
          <Step
            stepNumber={1}
            title="Who are we talking to?"
            hint="So we know how to address you on the call."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                name="name"
                label="Your name"
                placeholder="Alex Patel"
                value={values.name}
                onChange={setField("name")}
                error={fieldErrors?.name}
                required
              />
              <Field
                name="email"
                type="email"
                label="Work email"
                placeholder="alex@acmeroofing.com"
                value={values.email}
                onChange={setField("email")}
                error={fieldErrors?.email}
                required
              />
            </div>
          </Step>

          <Step
            stepNumber={2}
            title="Where do you work?"
            hint="Company and role help us route the demo to the right person."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                name="company"
                label="Company"
                placeholder="Acme Roofing"
                value={values.company}
                onChange={setField("company")}
                error={fieldErrors?.company}
                required
              />
              <Field
                name="role"
                label="Your role"
                placeholder="Payroll manager"
                value={values.role}
                onChange={setField("role")}
                error={fieldErrors?.role}
                required
              />
            </div>
          </Step>

          <Step
            stepNumber={3}
            title="What payroll provider do you use?"
            hint="We map columns for ADP, Gusto, QuickBooks, and Rippling natively."
          >
            <SelectField
              name="payrollProvider"
              label="Payroll provider"
              options={PAYROLL_OPTIONS}
              value={values.payrollProvider}
              onChange={setSelect("payrollProvider")}
              error={fieldErrors?.payrollProvider}
              required
            />
          </Step>

          <Step
            stepNumber={4}
            title="How big is your California team?"
            hint="Two quick answers. We use these to scope the demo dataset."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                name="employeeCount"
                label="Approx. CA employees"
                options={EMPLOYEE_OPTIONS}
                value={values.employeeCount}
                onChange={setSelect("employeeCount")}
                error={fieldErrors?.employeeCount}
                required
              />
              <SelectField
                name="caCoverage"
                label="California coverage today"
                options={COVERAGE_OPTIONS}
                value={values.caCoverage}
                onChange={setSelect("caCoverage")}
                error={fieldErrors?.caCoverage}
                required
              />
            </div>
          </Step>

          <Step
            stepNumber={5}
            title="Anything we should know?"
            hint="Optional. Pending audits, recent citations, a payroll quirk — anything that would make the demo more useful."
            isLast
          >
            <Textarea
              name="notes"
              placeholder="Optional."
              rows={4}
              className="resize-none"
              value={values.notes}
              onChange={setField("notes")}
            />
          </Step>
        </div>

        {state.status === "error" && (
          <p className="mt-10 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
            {state.error}
          </p>
        )}

        <div className="mt-10 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            ← Back to nozel.io
          </Link>
          <SubmitButton />
        </div>
      </form>
    </div>
  );
}

function SuccessPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="px-6 py-16 text-center sm:px-10"
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        Received
      </p>
      <h2 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
        Thanks — we'll be in touch within one business day.
      </h2>
      <p className="mx-auto mt-5 max-w-md text-sm text-muted-foreground">
        If it's urgent, email{" "}
        <a
          href="mailto:hello@nozel.io"
          className="underline-offset-4 hover:underline"
        >
          hello@nozel.io
        </a>{" "}
        and we'll reply same-day.
      </p>
      <div className="mt-10">
        <Link
          href="/"
          className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          ← Back to nozel.io
        </Link>
      </div>
    </motion.div>
  );
}

function Step({
  stepNumber,
  title,
  hint,
  children,
  isLast,
}: {
  stepNumber: number;
  title: string;
  hint: string;
  children: React.ReactNode;
  isLast?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[11px] text-muted-foreground">
          {String(stepNumber).padStart(2, "0")}
        </span>
        <h3 className="text-lg font-medium tracking-tight">{title}</h3>
      </div>
      <p className="-mt-2 pl-8 text-sm text-muted-foreground">{hint}</p>
      <div className="pl-0 sm:pl-8">{children}</div>
      {!isLast && <div className="border-t border-border pt-0" />}
    </div>
  );
}

function Field({
  name,
  label,
  type = "text",
  placeholder,
  value,
  onChange,
  error,
  required,
}: {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  required?: boolean;
}) {
  const id = `field-${name}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        aria-invalid={Boolean(error)}
      />
      {error && (
        <p className="text-xs text-destructive-foreground/90">{error}</p>
      )}
    </div>
  );
}

function SelectField({
  name,
  label,
  options,
  value,
  onChange,
  error,
  required,
}: {
  name: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
}) {
  const id = `field-${name}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} required={required}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Select…" />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p className="text-xs text-destructive-foreground/90">{error}</p>
      )}
    </div>
  );
}