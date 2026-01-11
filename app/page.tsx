"use client";

import { motion } from "framer-motion";
import Link from "next/link";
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
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex-1">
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
        <section className="border-b border-border py-20 lg:py-32">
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

        {/* Pricing Section */}
        <section className="border-b border-border py-20 lg:py-32">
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
