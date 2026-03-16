import { EstimateCalculator } from "./estimate-calculator";

export const metadata = {
  title: "Reimbursement Estimate — Oonra",
  description:
    "Check how much your insurance may reimburse for an out-of-network visit.",
};

export default function EstimatePage() {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Check Your Reimbursement
        </h1>
        <p className="mt-2 text-sm text-muted">
          See how much your insurance may cover for an out-of-network visit —
          before you book.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6">
        <EstimateCalculator branded />
      </div>
    </div>
  );
}
