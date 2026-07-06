import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// NOTE: Geist was the original pick; not present in next/font/google for
// Next 14.2.26. Inter Tight is a refined grotesk with similar metrics and
// JetBrains Mono reads well at small sizes on a dark canvas.
const interTight = Inter_Tight({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Nozel — U.S. payroll compliance, checked before it becomes expensive.",
  description:
    "U.S. payroll compliance checks across California, New York, Ohio, and Pennsylvania. Flag minimum wage, overtime, meal and rest premium, and misclassification issues against your payroll export before they turn into penalties.",
  // Explicit icon metadata. App Router auto-serves public/favicon.ico,
  // but listing it here guarantees the <link rel="icon"> tag lands in
  // the head — old cached browsers won't fall back to /favicon.ico by
  // themselves once a previous session told them there was none.
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  },
  keywords: [
    "U.S. payroll compliance",
    "wage and hour",
    "labor code",
    "overtime audit",
    "payroll audit",
    "meal and rest premiums",
  ],
  authors: [{ name: "Nozel" }],
  openGraph: {
    title: "Nozel — U.S. payroll compliance, checked before it becomes expensive.",
    description:
      "U.S. payroll compliance checks across CA, NY, OH, and PA. Flag wage, hour, and misclassification issues against your payroll export before they turn into penalties.",
    url: "https://www.nozel.in",
    siteName: "Nozel",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nozel — U.S. payroll compliance, checked before it becomes expensive.",
    description:
      "U.S. payroll compliance checks across CA, NY, OH, and PA. Flag wage, hour, and misclassification issues before they turn into penalties.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider appearance={{ baseTheme: dark }}>
      <html
        lang="en"
        className="dark"
        suppressHydrationWarning
      >
        <body
          className={`${interTight.variable} ${jetbrainsMono.variable} min-h-screen bg-background text-foreground antialiased font-sans`}
        >
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}