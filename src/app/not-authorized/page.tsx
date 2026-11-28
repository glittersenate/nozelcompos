import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Access Denied — Nozel",
  description: "Your account is not activated. Request access to proceed.",
};

export default function NotAuthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-sans selection:bg-primary/20">
      {/* Header — mirrors DashboardNav chrome */}
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center px-4 py-5 sm:px-6 sm:py-4 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt=""
              width={30}
              height={30}
              priority
              className="h-[30px] w-[30px] saturate-0 opacity-90"
            />
            <span className="text-base font-medium tracking-tight">Nozel</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 sm:py-32">
        <div className="w-full max-w-md space-y-8">
          <div className="rounded-md border border-border bg-card p-8 shadow-2xl relative overflow-hidden group">
            {/* Extremely subtle card glow */}
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            
            <div className="relative space-y-6">
              <div className="space-y-4">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted/50">
                  <ShieldAlert className="h-5 w-5 text-muted-foreground" />
                </div>
                
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    403 Forbidden
                  </p>
                  <h1 className="text-2xl font-medium tracking-tight text-foreground">
                    Account not activated.
                  </h1>
                </div>
                
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Access to Nozel is currently invite-only. If your organization has not activated your account, or if you believe this is an error, please get in touch with our support team.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button asChild className="w-full group">
                  <a href="mailto:hello@nozel.io?subject=Request%20Nozel%20Access">
                    Contact Support
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </Button>
                
                <SignOutButton>
                  <Button variant="outline" className="w-full">
                    Sign out
                  </Button>
                </SignOutButton>
              </div>
            </div>
          </div>

          {/* Footer link */}
          <div className="text-center">
            <Link
              href="/"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline transition-colors"
            >
              Go back home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
