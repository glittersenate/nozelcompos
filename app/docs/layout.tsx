import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "API Documentation | Nozel - Payroll Compliance API",
  description:
    "Complete API documentation for Nozel's payroll compliance platform. Integrate automated wage & hour compliance checking into your HR software with our REST API.",
};

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
