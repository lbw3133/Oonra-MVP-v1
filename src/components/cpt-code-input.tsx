"use client";

import { useState } from "react";
import { COMMON_CPT_CODES, normalizeCptCode, validateCptCode } from "@/lib/validation";

interface CptCodeInputProps {
  /** HTML name attribute for the hidden input (submitted with form) */
  name: string;
  /** HTML id attribute for label association */
  id: string;
  /** Pre-selected CPT code (for edit forms) */
  defaultValue?: string;
  /** Input CSS class */
  className?: string;
  /** Whether the field is required */
  required?: boolean;
}

export function CptCodeInput({
  name,
  id,
  defaultValue,
  className = "",
  required = false,
}: CptCodeInputProps) {
  const isPreset = defaultValue
    ? COMMON_CPT_CODES.some((c) => c.code === defaultValue)
    : true;

  const [mode, setMode] = useState<"preset" | "manual">(
    isPreset ? "preset" : "manual"
  );
  const [presetValue, setPresetValue] = useState(
    isPreset ? (defaultValue ?? "") : ""
  );
  const [manualValue, setManualValue] = useState(
    isPreset ? "" : (defaultValue ?? "")
  );
  const [error, setError] = useState<string | null>(null);

  const resolvedValue = mode === "preset" ? presetValue : normalizeCptCode(manualValue);

  function handleSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    if (val === "__manual__") {
      setMode("manual");
      setPresetValue("");
      setError(null);
    } else {
      setMode("preset");
      setPresetValue(val);
      setError(null);
    }
  }

  function handleManualChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setManualValue(raw);
    if (raw.trim()) {
      setError(validateCptCode(raw));
    } else {
      setError(null);
    }
  }

  return (
    <div>
      <select
        id={id}
        value={mode === "manual" ? "__manual__" : presetValue}
        onChange={handleSelectChange}
        className={className}
      >
        <option value="">Select a CPT code</option>
        {COMMON_CPT_CODES.map((cpt) => (
          <option key={cpt.code} value={cpt.code}>
            {cpt.label}
          </option>
        ))}
        <option value="__manual__">Other — Enter manually</option>
      </select>

      {mode === "manual" && (
        <div className="mt-2">
          <input
            type="text"
            value={manualValue}
            onChange={handleManualChange}
            placeholder="e.g. 97161 or G0283"
            maxLength={5}
            className={`${className} ${error ? "border-red-400 focus:border-red-500 focus:ring-red-500" : ""}`}
          />
          {error && (
            <p className="mt-1 text-xs text-red-600">{error}</p>
          )}
          {!error && manualValue.trim() && (
            <p className="mt-1 text-xs text-muted">
              Manual entry accepted. Estimates may use general rates for unlisted codes.
            </p>
          )}
        </div>
      )}

      {!error && !manualValue.trim() && mode === "manual" && (
        <p className="mt-1 text-xs text-muted">
          Enter any valid CPT or HCPCS code (5 characters).
        </p>
      )}

      {/* Hidden input carries the resolved value to FormData */}
      <input type="hidden" name={name} value={resolvedValue} />
    </div>
  );
}
