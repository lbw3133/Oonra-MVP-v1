"use client";

import { BarChart3, TrendingUp, Clock, Percent } from "lucide-react";

interface BenchmarkData {
  matchingClaims: number;
  medianReimbursement: number;
  reimbursementRate: number;
  medianDaysToReimbursement: number;
}

interface BenchmarkCardProps {
  data: BenchmarkData | null;
  chargeAmount: number;
}

export function BenchmarkCard({ data, chargeAmount }: BenchmarkCardProps) {
  if (!data || data.matchingClaims < 5) {
    return (
      <>
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
          Network Benchmark
        </h2>
        <p className="text-xs text-muted">
          Not enough data yet. Benchmarks appear once 5+ similar claims exist across the Oonra network.
        </p>
      </>
    );
  }

  const claimRate =
    chargeAmount > 0
      ? Math.round((data.medianReimbursement / chargeAmount) * 100)
      : 0;

  return (
    <>
      <div className="flex items-center gap-2 mb-1">
        <BarChart3 className="h-4 w-4 text-orange-500" />
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Network Benchmark
        </h2>
      </div>
      <p className="text-[11px] text-muted mb-4">
        Oonra Network Data — anonymized outcomes from similar claims.
      </p>

      <dl className="space-y-3">
        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-xs text-muted">
            <TrendingUp className="h-3.5 w-3.5" />
            Median Reimbursement
          </dt>
          <dd className="text-sm font-medium text-foreground">
            ${data.medianReimbursement.toFixed(2)}
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-xs text-muted">
            <Percent className="h-3.5 w-3.5" />
            Reimbursement Rate
          </dt>
          <dd className="text-sm font-medium text-foreground">
            {data.reimbursementRate}%
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5" />
            Median Timeline
          </dt>
          <dd className="text-sm font-medium text-foreground">
            {data.medianDaysToReimbursement} days
          </dd>
        </div>
      </dl>

      {/* Visual bar: claim's expected rate vs network average */}
      <div className="mt-4 pt-3 border-t border-border">
        <div className="flex items-center justify-between text-[11px] text-muted mb-1">
          <span>Your claim rate</span>
          <span>{claimRate}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2 mb-2">
          <div
            className="bg-orange-400 h-2 rounded-full transition-all"
            style={{ width: `${Math.min(claimRate, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted mb-1">
          <span>Network average</span>
          <span>{data.reimbursementRate}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2">
          <div
            className="bg-indigo-400 h-2 rounded-full transition-all"
            style={{ width: `${Math.min(data.reimbursementRate, 100)}%` }}
          />
        </div>
      </div>

      <p className="mt-3 text-[10px] text-muted">
        Based on {data.matchingClaims} similar claims across the Oonra network.
      </p>
    </>
  );
}
