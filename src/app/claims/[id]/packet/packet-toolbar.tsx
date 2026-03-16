"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PacketToolbar({ claimId }: { claimId: string }) {
  return (
    <div className="print:hidden sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-3xl flex items-center justify-between px-8 py-3">
        <Link
          href={`/claims/${claimId}`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Claim
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
        >
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </button>
      </div>
    </div>
  );
}
