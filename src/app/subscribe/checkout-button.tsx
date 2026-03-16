"use client";

import { useState } from "react";
import { createCheckoutSession } from "./actions";

export function CheckoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setPending(true);
    setError(null);
    const result = await createCheckoutSession();
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <>
      <button
        onClick={handleClick}
        disabled={pending}
        className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
      >
        {pending ? "Starting..." : "Start Free Trial"}
      </button>
      {error && (
        <p className="mt-3 text-sm text-red-600 text-center">{error}</p>
      )}
    </>
  );
}
