"use client";

import { useState, useEffect, useRef } from "react";
import { getPreCheckEstimate, type PreCheckResult } from "./actions";
import { trackWidgetEvent } from "./track";
import { DollarSign, Clock, Shield, ChevronDown, ArrowRight, Info } from "lucide-react";

const PAYERS = [
  "Aetna",
  "Anthem",
  "Blue Cross Blue Shield",
  "Blue Shield",
  "Cigna",
  "Humana",
  "Kaiser Permanente",
  "UnitedHealthcare",
];

const VISIT_TYPES = [
  { code: "97110", label: "Physical Therapy — Therapeutic Exercise" },
  { code: "97530", label: "Physical Therapy — Therapeutic Activities" },
  { code: "97140", label: "Physical Therapy — Manual Therapy" },
  { code: "97116", label: "Physical Therapy — Gait Training" },
  { code: "97012", label: "Physical Therapy — Mechanical Traction" },
  { code: "97035", label: "Physical Therapy — Ultrasound" },
  { code: "97018", label: "Physical Therapy — Hot or Cold Packs" },
  { code: "97150", label: "Physical Therapy — Group Therapy" },
  { code: "97161", label: "Physical Therapy — Evaluation (Low)" },
  { code: "97162", label: "Physical Therapy — Evaluation (Moderate)" },
  { code: "97163", label: "Physical Therapy — Evaluation (High)" },
  { code: "98940", label: "Chiropractic Manipulation (1-2 regions)" },
  { code: "98941", label: "Chiropractic Manipulation (3-4 regions)" },
  { code: "98942", label: "Chiropractic Manipulation (5 regions)" },
  { code: "97010", label: "Hot/Cold Packs" },
  { code: "97014", label: "Electrical Stimulation" },
];

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
  "DC",
];

interface EstimateCalculatorProps {
  branded?: boolean;
  clinicName?: string | null;
  clinicId?: string | null;
  bookingUrl?: string | null;
  ctaLabel?: string | null;
}

export function EstimateCalculator({
  branded = true,
  clinicName,
  clinicId,
  bookingUrl,
  ctaLabel,
}: EstimateCalculatorProps) {
  const [payer, setPayer] = useState("");
  const [cptCode, setCptCode] = useState("");
  const [state, setState] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<PreCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tracked = useRef(false);

  const surface: "standalone" | "embedded" = branded ? "standalone" : "embedded";

  // Track widget view once on mount
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackWidgetEvent("widget_viewed", {}, clinicId ?? null, surface);
  }, [clinicId, surface]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setResult(null);

    const res = await getPreCheckEstimate(
      payer,
      cptCode,
      state,
      clinicId ?? null,
      surface
    );

    if (res.error) {
      setError(res.error);
    } else if (res.data) {
      setResult(res.data);
    }
    setPending(false);
  }

  function handleCtaClick() {
    trackWidgetEvent(
      "widget_cta_clicked",
      { payer, cpt_code: cptCode },
      clinicId ?? null,
      surface
    );

    // If no booking URL, use postMessage for parent window
    if (!bookingUrl && clinicName) {
      window.parent.postMessage(
        { type: "oonra:book", clinic: clinicName },
        "*"
      );
    }
  }

  const selectClass =
    "w-full appearance-none rounded-lg border border-border bg-white px-3 py-3 pr-10 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";
  const confidenceColors = {
    High: "bg-green-50 text-green-700 border-green-200",
    Medium: "bg-yellow-50 text-yellow-700 border-yellow-200",
    Low: "bg-gray-50 text-gray-600 border-gray-200",
  };

  const resolvedCtaLabel = ctaLabel
    ? ctaLabel
    : bookingUrl
      ? `Book with ${clinicName}`
      : `Contact ${clinicName}`;

  return (
    <div className={branded ? "" : "font-[system-ui,sans-serif]"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Insurance Company
          </label>
          <div className="relative">
            <select
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              required
              className={selectClass}
            >
              <option value="">Select your insurance</option>
              {PAYERS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Visit Type
          </label>
          <div className="relative">
            <select
              value={cptCode}
              onChange={(e) => setCptCode(e.target.value)}
              required
              className={selectClass}
            >
              <option value="">Select visit type</option>
              {VISIT_TYPES.map((v) => (
                <option key={v.code} value={v.code}>{v.label}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            State
          </label>
          <div className="relative">
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className={selectClass}
            >
              <option value="">Select state (improves accuracy)</option>
              {US_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending || !payer || !cptCode}
          className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Calculating..." : "Get Estimate"}
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-4">
          {/* Estimated Reimbursement */}
          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center gap-2 mb-3">
              <DollarSign className="h-4 w-4 text-green-600" />
              <h3 className="text-sm font-semibold text-foreground">
                Estimated Reimbursement
              </h3>
            </div>
            <p className="text-3xl font-bold tracking-tight text-green-700">
              ${result.estimatedLow.toFixed(0)} – ${result.estimatedHigh.toFixed(0)}
            </p>
            <p className="mt-1 text-xs text-muted">
              Based on a typical charge of ${result.typicalCharge.toFixed(0)} per unit
            </p>

            <div className="mt-4 rounded-lg bg-orange-50 px-3 py-2">
              <p className="text-xs text-orange-600">Your estimated cost after reimbursement</p>
              <p className="text-sm font-semibold text-orange-700">
                ${result.patientResponsibilityLow.toFixed(0)} – ${result.patientResponsibilityHigh.toFixed(0)}
              </p>
            </div>
          </div>

          {/* Timeline */}
          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-foreground">
                Expected Timeline
              </h3>
            </div>
            <p className="text-lg font-semibold text-foreground">
              {result.timelineMin} – {result.timelineMax} days
            </p>
            <p className="mt-1 text-xs text-muted">
              After submitting your claim to {payer}
            </p>
          </div>

          {/* Confidence */}
          <div className={`rounded-xl border p-5 ${confidenceColors[result.confidenceLabel]}`}>
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4" />
              <h3 className="text-sm font-semibold">
                {result.confidenceLabel} Confidence
              </h3>
            </div>
            <p className="text-sm">
              {result.confidenceExplanation}
            </p>
          </div>

          {/* OON Coverage Note */}
          {result.oonCoverageStatus !== "supported" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex gap-2">
                <Info className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-amber-800 mb-0.5">
                    Out-of-network coverage: {result.oonCoverageStatus === "unlikely" ? "May not be included" : "Unknown"}
                  </p>
                  <p className="text-xs text-amber-700">
                    {result.oonWarning}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* CTA */}
          {clinicName ? (
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-5 text-center">
              <p className="text-sm font-medium text-foreground mb-1">
                Ready to book your visit?
              </p>
              <p className="text-xs text-muted mb-3">
                {clinicName} can help you file for reimbursement automatically.
              </p>
              {bookingUrl ? (
                <a
                  href={bookingUrl}
                  target="_top"
                  rel="noopener noreferrer"
                  onClick={handleCtaClick}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
                >
                  {resolvedCtaLabel}
                  <ArrowRight className="h-4 w-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleCtaClick}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
                >
                  {resolvedCtaLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : branded ? (
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-5 text-center">
              <p className="text-sm font-medium text-foreground mb-1">
                Want help filing your claim?
              </p>
              <p className="text-xs text-muted">
                Ask your provider if they use Oonra to simplify out-of-network reimbursement.
              </p>
            </div>
          ) : null}

          {branded && (
            <p className="text-center text-xs text-muted pt-2">
              This estimate is directional and does not guarantee reimbursement. Actual amounts depend on your specific plan, deductible, and out-of-network benefits.
            </p>
          )}
          {!branded && (
            <p className="text-center text-xs text-muted pt-2">
              This estimate is directional and does not guarantee reimbursement.
              <span className="block mt-1 opacity-60">Powered by Oonra</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
