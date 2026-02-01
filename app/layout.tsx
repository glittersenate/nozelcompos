import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Nozel - AI-Powered Payroll Compliance Platform",
  description:
    "Automated payroll compliance checking for all 50 states. Detect wage violations, overtime issues, and misclassification risks in 30 seconds. Trusted by HR teams and payroll professionals.",
  keywords: [
    "payroll compliance",
    "wage and hour",
    "FLSA compliance",
    "overtime calculator",
    "payroll audit",
    "HR compliance software",
  ],
  authors: [{ name: "Nozel" }],
  openGraph: {
    title: "Nozel - AI-Powered Payroll Compliance Platform",
    description:
      "Automated payroll compliance checking for all 50 states. Detect violations instantly.",
    url: "https://www.nozel.in",
    siteName: "Nozel",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nozel - AI-Powered Payroll Compliance Platform",
    description:
      "Automated payroll compliance checking for all 50 states. Detect violations instantly.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider appearance={{ baseTheme: dark }}>
      <html lang="en" className="dark" suppressHydrationWarning>
        <body
          className={`${inter.className} min-h-screen bg-background text-foreground antialiased`}
        >
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
