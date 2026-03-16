"use client";

import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  ArrowLeft,
} from "lucide-react";
import type { PublicClaimData } from "@/lib/types";

interface PeerComparison {
  averageRate: number;
  claimCount: number;
  medianReimbursement: number;
}

interface ReimbursementReportProps {
  claim: PublicClaimData;
  peerComparison: PeerComparison;
  token: string;
}

export function ReimbursementReport({
  claim,
  peerComparison,
  token,
}: ReimbursementReportProps) {
  // Calculate totals
  const estimated = claim.estimated_reimbursement_amount ?? 0;
  const chargeAmount = Number(claim.charge_amount);

  const providerReimbursed = claim.reimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const patientReimbursed = claim.patient_reimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const actualTotal = providerReimbursed + patientReimbursed;
  const actualRate = chargeAmount > 0 ? actualTotal / chargeAmount : 0;

  // Comparison analysis
  const estimateDiff = actualTotal - estimated;
  const estimatePercent =
    estimated > 0 ? Math.round((estimateDiff / estimated) * 100) : 0;

  const peerDiff =
    peerComparison.claimCount > 0
      ? actualRate - peerComparison.averageRate
      : null;
  const peerDiffPercent = peerDiff !== null ? Math.round(peerDiff * 100) : null;

  // Underpaid analysis
  const isUnderpaidVsEstimate = estimateDiff < -10;
  const isUnderpaidVsPeers =
    peerDiffPercent !== null && peerDiffPercent < -5 && peerComparison.claimCount >= 3;
  const isUnderpaid = isUnderpaidVsEstimate || isUnderpaidVsPeers;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href={`/claim/${token}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to claim
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Your Reimbursement Report
        </h1>
        <p className="mt-1 text-sm text-muted">
          {claim.payer} — Visit on{" "}
          {new Date(claim.date_of_service).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {/* Estimate vs Actual */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-4">
          <DollarSign className="h-5 w-5 text-green-600" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Estimate vs. Actual
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <p className="text-xs font-medium text-muted">Estimated</p>
            <p className="text-2xl font-bold text-foreground">
              ${estimated.toFixed(2)}
            </p>
          </div>
          <div className="rounded-lg bg-green-50 px-4 py-3">
            <p className="text-xs font-medium text-green-600">Actually received</p>
            <p className="text-2xl font-bold text-green-700">
              ${actualTotal.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border px-4 py-3">
          <div className="flex items-center gap-2">
            {estimateDiff >= 0 ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" />
            )}
            <p className="text-sm font-medium text-foreground">
              {estimateDiff >= 0 ? (
                <>
                  You received{" "}
                  <span className="text-green-700">
                    ${Math.abs(estimateDiff).toFixed(2)} more
                  </span>{" "}
                  than estimated
                  {estimatePercent > 0 && ` (+${estimatePercent}%)`}
                </>
              ) : (
                <>
                  You received{" "}
                  <span className="text-red-700">
                    ${Math.abs(estimateDiff).toFixed(2)} less
                  </span>{" "}
                  than estimated
                  {estimatePercent < 0 && ` (${estimatePercent}%)`}
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Peer Comparison */}
      {peerComparison.claimCount >= 3 && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              How You Compare
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="rounded-lg bg-blue-50 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">
                Your reimbursement rate
              </p>
              <p className="text-2xl font-bold text-blue-700">
                {Math.round(actualRate * 100)}%
              </p>
              <p className="text-xs text-blue-600/70">of billed charges</p>
            </div>
            <div className="rounded-lg bg-gray-50 px-4 py-3">
              <p className="text-xs font-medium text-muted">
                Average for {claim.payer}
              </p>
              <p className="text-2xl font-bold text-foreground">
                {Math.round(peerComparison.averageRate * 100)}%
              </p>
              <p className="text-xs text-muted">
                Based on {peerComparison.claimCount} similar claims
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border px-4 py-3">
            <div className="flex items-center gap-2">
              {peerDiffPercent !== null && peerDiffPercent >= 0 ? (
                <TrendingUp className="h-4 w-4 text-green-600" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-600" />
              )}
              <p className="text-sm text-foreground">
                {peerDiffPercent !== null && peerDiffPercent >= 0
                  ? `Your reimbursement rate is ${peerDiffPercent} percentage points above average for ${claim.payer}.`
                  : `Your reimbursement rate is ${Math.abs(peerDiffPercent ?? 0)} percentage points below average for ${claim.payer}.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {peerComparison.claimCount < 3 && peerComparison.claimCount > 0 && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Peer Comparison
            </h2>
          </div>
          <p className="text-sm text-muted">
            We don&apos;t have enough data from {claim.payer} yet to provide a
            reliable comparison. As more patients report their outcomes, this
            section will show how your reimbursement compares.
          </p>
        </div>
      )}

      {/* Underpaid Analysis */}
      {isUnderpaid ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <h2 className="text-sm font-semibold text-red-800 uppercase tracking-wider">
              You May Have Been Underpaid
            </h2>
          </div>

          <div className="space-y-3 text-sm text-red-800">
            {isUnderpaidVsEstimate && (
              <p>
                Your reimbursement of ${actualTotal.toFixed(2)} is{" "}
                <strong>${Math.abs(estimateDiff).toFixed(2)} less</strong> than the
                estimated ${estimated.toFixed(2)}. This may indicate that your
                insurer applied a lower &quot;allowed amount&quot; or that part of
                the charge was applied to your deductible.
              </p>
            )}
            {isUnderpaidVsPeers && (
              <p>
                Your reimbursement rate ({Math.round(actualRate * 100)}%) is{" "}
                {Math.abs(peerDiffPercent!)} percentage points below the average (
                {Math.round(peerComparison.averageRate * 100)}%) for patients with{" "}
                {claim.payer}. This suggests you may be receiving less than typical.
              </p>
            )}

            <div className="mt-4 rounded-lg bg-white/60 border border-red-200 px-4 py-3">
              <p className="font-semibold text-red-900 mb-2">
                What you can do
              </p>
              <ol className="list-decimal list-inside space-y-2 text-red-800">
                <li>
                  <strong>Review your EOB carefully.</strong> Check if the
                  &quot;allowed amount&quot; seems unusually low, or if charges were
                  applied to your deductible.
                </li>
                <li>
                  <strong>Call your insurer.</strong> Ask them to explain how
                  they calculated the reimbursement and what the allowed amount
                  was based on.
                </li>
                <li>
                  <strong>Consider filing an appeal.</strong> If the allowed
                  amount seems unreasonable, you can file an appeal with your
                  insurance company. Reference the &quot;usual and customary
                  rate&quot; for your area as a basis for a higher
                  reimbursement.
                </li>
                <li>
                  <strong>Request an independent review.</strong> Most states
                  allow you to request an external review of your insurer&apos;s
                  reimbursement decision at no cost.
                </li>
              </ol>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-green-200 bg-green-50 p-6">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <h2 className="text-sm font-semibold text-green-800 uppercase tracking-wider">
              Your Reimbursement Looks Good
            </h2>
          </div>
          <p className="text-sm text-green-800">
            Your reimbursement of ${actualTotal.toFixed(2)} is
            {estimateDiff >= 0
              ? " at or above what we estimated"
              : " within normal range of what we estimated"}
            .
            {peerComparison.claimCount >= 3 &&
              peerDiffPercent !== null &&
              peerDiffPercent >= -5 &&
              ` Your reimbursement rate is consistent with other ${claim.payer} patients.`}
          </p>
        </div>
      )}

      {/* Summary */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
          Summary
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Provider charge</span>
            <span className="font-medium text-foreground">
              ${chargeAmount.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Total reimbursed</span>
            <span className="font-medium text-green-700">
              ${actualTotal.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Your net cost</span>
            <span className="font-medium text-foreground">
              ${Math.max(0, chargeAmount - actualTotal).toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Reimbursement rate</span>
            <span className="font-medium text-foreground">
              {Math.round(actualRate * 100)}%
            </span>
          </div>
          <div className="border-t border-border pt-3 flex justify-between">
            <span className="text-muted">Date of service</span>
            <span className="text-foreground">
              {new Date(claim.date_of_service).toLocaleDateString("en-US")}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Insurance</span>
            <span className="text-foreground">{claim.payer}</span>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-muted">
        This report is generated from available data and is not financial or legal
        advice. Consult with your insurance company for official explanations of
        benefits.
      </p>
    </div>
  );
}
