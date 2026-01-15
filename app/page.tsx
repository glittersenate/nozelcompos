"use client";

import React from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  BarChart3,
  CheckCircle2,
  FileText,
  ArrowRight,
  Menu,
  X,
  Shield,
  Lock,
  Server,
} from "lucide-react";
import { Footer } from "@/components/footer";

const features = [
  {
    icon: Zap,
    title: "30-second analysis",
    description:
      "Lightning-fast compliance checks powered by AI. Upload, analyze, fix.",
  },
  {
    icon: BarChart3,
    title: "Multi-state compliance",
    description:
      "Covers CA, NY, TX, and all 50 states. Stay compliant everywhere you operate.",
  },
  {
    icon: CheckCircle2,
    title: "Auto-fix suggestions",
    description:
      "Get actionable recommendations with step-by-step instructions to resolve violations.",
  },
  {
    icon: FileText,
    title: "Detailed reports",
    description:
      "Comprehensive PDF reports with law citations, penalties, and remediation steps.",
  },
];

const faqs = [
  {
    question: "How does the free trial work?",
    answer:
      "Start with a 7-day free trial that includes 3 compliance checks. No credit card required. After the trial, upgrade to unlimited checks for $19/month.",
  },
  {
    question: "Which states are covered?",
    answer:
      "We cover all 50 US states, with specialized support for CA, NY, TX, FL, and IL. Our AI stays updated with the latest state and federal labor laws.",
  },
  {
    question: "What file formats do you accept?",
    answer:
      "We support CSV, Excel (.xlsx, .xls), and PDF payroll exports from major payroll providers like ADP, Gusto, Paychex, and QuickBooks.",
  },
  {
    question: "How accurate is the AI?",
    answer:
      "Our AI is trained on federal and state labor law databases, achieving 98%+ accuracy. All reports include specific law citations for verification.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes, cancel anytime with one click. No long-term contracts or cancellation fees. You'll retain access until the end of your billing period.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Absolutely. We use bank-level AES-256 encryption, SOC 2 Type II certified infrastructure, and never store your payroll data after analysis.",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex-1">
        {/* Experiment: Top Nav Bar */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="relative h-9 w-9 overflow-hidden rounded-xl">
                <Image
                  src="/logo.png"
                  alt="Nozel"
                  fill
                  className="object-contain"
                />
              </div>
              <p className="text-lg font-semibold sm:text-2xl">Nozel</p>

              <nav className="hidden items-center gap-5 text-base font-medium text-muted-foreground sm:flex ml-2 sm:ml-3">
                <Link
                  href="#features"
                  className="hover:text-foreground transition-colors"
                >
                  Product
                </Link>
                <Link
                  href="#pricing"
                  className="hover:text-foreground transition-colors"
                >
                  Pricing
                </Link>
                <Link
                  href="#security"
                  className="hover:text-foreground transition-colors"
                >
                  Security
                </Link>
                <Link
                  href="#faq"
                  className="hover:text-foreground transition-colors"
                >
                  FAQ
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/sign-in"
                className="hidden sm:block text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Log in
              </Link>
              <Button
                size="sm"
                className="hidden sm:flex bg-purple-500 text-white shadow-lg shadow-purple-500/25 hover:bg-purple-600"
                asChild
              >
                <Link href="/sign-up">Start free trial</Link>
              </Button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="sm:hidden p-2 text-muted-foreground hover:text-foreground"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Menu */}
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="sm:hidden border-t border-border/40 bg-background/95 backdrop-blur-md"
            >
              <nav className="flex flex-col gap-1 px-4 py-4">
                <Link
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                >
                  Product
                </Link>
                <Link
                  href="#pricing"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                >
                  Pricing
                </Link>
                <Link
                  href="#security"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                >
                  Security
                </Link>
                <Link
                  href="#faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                >
                  FAQ
                </Link>
                <div className="mt-4 flex flex-col gap-2 px-4">
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    Log in
                  </Link>
                  <Button
                    className="w-full bg-purple-500 text-white shadow-lg shadow-purple-500/25 hover:bg-purple-600"
                    asChild
                  >
                    <Link
                      href="/sign-up"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Start free trial
                    </Link>
                  </Button>
                </div>
              </nav>
            </motion.div>
          )}
        </header>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border">
          <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-32">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-7xl"
              >
                AI that prevents{" "}
                <span className="bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
                  $50K mistakes
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl"
              >
                Upload payroll. Get violations. Fix them. In 30 seconds.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="mt-10 flex items-center justify-center gap-4"
              >
                <Button
                  size="lg"
                  className="group relative overflow-hidden bg-primary text-primary-foreground shadow-lg shadow-purple-500/20 transition-all hover:shadow-xl hover:shadow-purple-500/30"
                  asChild
                >
                  <Link href="/sign-up">
                    <motion.span
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="flex items-center"
                    >
                      Start Free Trial
                      <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </motion.span>
                  </Link>
                </Button>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="mt-4 text-sm text-muted-foreground"
              >
                7-day free trial • 3 checks included • No credit card required
              </motion.p>
            </motion.div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="border-b border-border py-20 lg:py-32"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Compliance checking,{" "}
                <span className="text-purple-400">simplified</span>
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
                Built for HR teams who want to avoid costly labor law violations
              </p>
            </motion.div>

            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
            >
              {features.map((feature, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <motion.div
                    whileHover={{ y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card className="group relative overflow-hidden border-border bg-card transition-all hover:border-purple-500/20 hover:shadow-lg hover:shadow-purple-500/10">
                      <CardHeader>
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-purple-500/20 bg-purple-500/10">
                          <feature.icon className="h-6 w-6 text-purple-400" />
                        </div>
                        <CardTitle className="text-xl">
                          {feature.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <CardDescription className="text-muted-foreground">
                          {feature.description}
                        </CardDescription>
                      </CardContent>
                    </Card>
                  </motion.div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Trusted By Section */}
        <section className="border-b border-border py-12 lg:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Trusted by leading HR teams
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-16 flex items-center justify-center gap-20 sm:gap-32"
            >
              <div className="relative h-20 w-48 sm:h-24 sm:w-56">
                <Image
                  src="/kutm.png"
                  alt="Kutumbh HRCare"
                  fill
                  className="object-contain"
                />
              </div>

              <div className="relative h-20 w-48 sm:h-24 sm:w-56">
                <Image
                  src="/ppl.png"
                  alt="PeopleStrong"
                  fill
                  className="object-contain"
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-b border-border py-20 lg:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Simple, transparent pricing
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
                Start free, upgrade when you need unlimited checks
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-16 flex justify-center"
            >
              <Card className="relative w-full max-w-lg overflow-hidden border-purple-500/20 shadow-xl shadow-purple-500/10">
                <div className="absolute right-4 top-4">
                  <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20">
                    Most Popular
                  </Badge>
                </div>
                <CardHeader className="text-center pb-8 pt-10">
                  <CardTitle className="text-4xl font-bold">$19</CardTitle>
                  <CardDescription className="text-lg">
                    per month
                  </CardDescription>
                  <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Badge
                      variant="outline"
                      className="border-brand-gold/20 text-brand-gold"
                    >
                      7-day free trial
                    </Badge>
                    <span>•</span>
                    <span>3 checks included</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <ul className="space-y-4">
                    {[
                      "Unlimited compliance checks",
                      "Multi-state coverage",
                      "Detailed violation reports",
                      "Priority support",
                      "Export to PDF",
                      "API access",
                    ].map((benefit, index) => (
                      <li key={index} className="flex items-center gap-3">
                        <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-purple-400" />
                        <span className="text-muted-foreground">{benefit}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    size="lg"
                    className="w-full bg-primary text-primary-foreground shadow-lg shadow-purple-500/20 transition-all hover:shadow-xl hover:shadow-purple-500/30"
                    asChild
                  >
                    <Link href="/sign-up">
                      <motion.span
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        Start 7-Day Free Trial
                      </motion.span>
                    </Link>
                  </Button>

                  <p className="text-center text-xs text-muted-foreground">
                    No credit card required • Cancel anytime
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Security Section */}
        <section
          id="security"
          className="border-b border-border py-20 lg:py-32"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Enterprise-grade{" "}
                <span className="text-purple-400">security</span>
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
                Your data is protected with bank-level encryption and compliance
              </p>
            </motion.div>

            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="mt-16 grid gap-8 sm:grid-cols-3"
            >
              <motion.div variants={itemVariants}>
                <Card className="border-border bg-card h-full">
                  <CardHeader>
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-purple-500/20 bg-purple-500/10">
                      <Lock className="h-6 w-6 text-purple-400" />
                    </div>
                    <CardTitle className="text-xl">
                      AES-256 Encryption
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-muted-foreground">
                      All data is encrypted in transit and at rest using
                      military-grade AES-256 encryption. Your sensitive payroll
                      information is never exposed.
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="border-border bg-card h-full">
                  <CardHeader>
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-purple-500/20 bg-purple-500/10">
                      <Shield className="h-6 w-6 text-purple-400" />
                    </div>
                    <CardTitle className="text-xl">SOC 2 Type II</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-muted-foreground">
                      Independently audited and certified for security,
                      availability, and confidentiality. We meet the highest
                      industry standards.
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="border-border bg-card h-full">
                  <CardHeader>
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-purple-500/20 bg-purple-500/10">
                      <Server className="h-6 w-6 text-purple-400" />
                    </div>
                    <CardTitle className="text-xl">
                      Zero Data Retention
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-muted-foreground">
                      We analyze your payroll data and immediately delete it
                      after generating reports. No long-term storage of
                      sensitive information.
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="border-b border-border py-20 lg:py-32">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Frequently asked questions
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
                Everything you need to know about Nozel
              </p>
            </motion.div>

            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="mt-16 space-y-4"
            >
              {faqs.map((faq, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle className="text-lg font-semibold">
                        {faq.question}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="text-base text-muted-foreground leading-relaxed">
                        {faq.answer}
                      </CardDescription>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />

      <style jsx>{`
        .bg-grid-pattern {
          background-image: linear-gradient(
              to right,
              rgba(139, 92, 246, 0.1) 1px,
              transparent 1px
            ),
            linear-gradient(
              to bottom,
              rgba(139, 92, 246, 0.1) 1px,
              transparent 1px
            );
          background-size: 64px 64px;
        }
      `}</style>
    </div>
  );
}
