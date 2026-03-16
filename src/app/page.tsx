import Link from "next/link";
import { FileText, RefreshCw, FolderOpen } from "lucide-react";
import { OonraLogo } from "@/components/oonra-logo";

const features = [
  {
    icon: FileText,
    title: "Show reimbursement before the visit",
    description:
      "Estimate likely out-of-network reimbursement so patients can make informed booking decisions.",
  },
  {
    icon: RefreshCw,
    title: "Improve estimates over time",
    description:
      "Capture real reimbursement outcomes to improve estimate accuracy across payers and procedures.",
  },
  {
    icon: FolderOpen,
    title: "Reduce booking hesitation",
    description:
      "Give patients clear expectations upfront so fewer visits are lost to insurance uncertainty.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2.5">
          <OonraLogo size={32} />
          <span className="text-lg font-semibold tracking-tight text-foreground">
            Oonra
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-lg px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-orange-50"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            Start free
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-5xl px-6">
        <section className="pb-20 pt-16 text-center sm:pt-24">
          <h1 className="mx-auto max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Convert more{" "}
            <span className="text-orange-500">out-of-network patients</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Oonra helps providers estimate likely insurance reimbursement before
            the visit so patients understand what their care may cost.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              href="/signup"
              className="rounded-lg bg-orange-500 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-orange-600"
            >
              Start free
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-border px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-orange-50"
            >
              Log in
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border pb-24 pt-16">
          <div className="grid gap-10 sm:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title}>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-muted">
        &copy; {new Date().getFullYear()} Oonra. All rights reserved.
      </footer>
    </div>
  );
}
