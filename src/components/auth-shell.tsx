import Link from "next/link";
import { OonraLogo } from "@/components/oonra-logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-center py-10">
        <Link href="/" className="flex items-center gap-2.5">
          <OonraLogo size={32} />
          <span className="text-lg font-semibold tracking-tight text-foreground">
            Oonra
          </span>
        </Link>
      </header>
      <div className="flex flex-1 items-start justify-center px-4">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
