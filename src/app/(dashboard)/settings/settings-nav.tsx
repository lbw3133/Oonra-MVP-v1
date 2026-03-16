"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

interface SettingsNavProps {
  clinicRole: string;
}

export function SettingsNav({ clinicRole }: SettingsNavProps) {
  const pathname = usePathname();

  const tabs = useMemo(() => {
    const base = [
      { name: "Clinic", href: "/settings" },
      { name: "Payers", href: "/settings/payers" },
      { name: "Widget", href: "/settings/widget" },
      { name: "Notifications", href: "/settings/notifications" },
    ];
    if (clinicRole === "owner" || clinicRole === "admin") {
      base.push({ name: "Team", href: "/settings/team" });
    }
    return base;
  }, [clinicRole]);

  return (
    <nav className="flex gap-1 border-b border-border mb-8">
      {tabs.map((tab) => {
        const isActive =
          tab.href === "/settings"
            ? pathname === "/settings"
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.name}
            href={tab.href}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              isActive
                ? "border-orange-500 text-foreground"
                : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {tab.name}
          </Link>
        );
      })}
    </nav>
  );
}
