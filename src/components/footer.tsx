import Image from "next/image";
import Link from "next/link";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-6 space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/logo.png"
                alt=""
                width={30}
                height={30}
                className="h-[30px] w-[30px] saturate-0 opacity-90"
              />
              <span className="text-base font-medium tracking-tight">Nozel</span>
            </Link>
            <p className="max-w-sm text-sm text-muted-foreground">
              Payroll compliance. Checked before it becomes
              expensive.
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              PF · ESI · TDS · GRATUITY · BONUS · MINIMUM WAGES
            </p>
          </div>

          {/* Product */}
          <div className="md:col-span-3">
            <h4 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Product
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/#how-it-works"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link
                  href="/#coverage"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  What we check
                </Link>
              </li>
              <li>
                <Link
                  href="/#security"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Security
                </Link>
              </li>
              <li>
                <Link
                  href="/book-demo"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Book a demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div className="md:col-span-3">
            <h4 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Company
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/sign-in"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Sign in
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Privacy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Terms
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {year} Nozel, Inc.</p>
          <a
            href="mailto:hello@nozel.io"
            className="transition-colors hover:text-foreground"
          >
            hello@nozel.io
          </a>
        </div>
      </div>
    </footer>
  );
}