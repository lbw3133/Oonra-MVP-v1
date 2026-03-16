import Link from "next/link";
import { OonraLogo } from "@/components/oonra-logo";

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2.5">
          <OonraLogo size={28} />
          <span className="text-lg font-semibold tracking-tight text-foreground">
            Oonra
          </span>
        </Link>
        <Link
          href="/dashboard"
          className="text-sm font-medium text-muted hover:text-foreground transition-colors"
        >
          Skip to dashboard
        </Link>
      </header>
      <div className="flex flex-1 justify-center px-4 pb-12">
        <div className="w-full max-w-2xl">{children}</div>
      </div>
    </div>
  );
}
