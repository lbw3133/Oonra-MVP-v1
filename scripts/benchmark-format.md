# Benchmark Data Import Format

## Overview

Benchmark rates are stored in two tables:
- `benchmark_sources` — metadata about the data source
- `benchmark_rates` — individual rate records linked to a source

## JSON Format

```json
{
  "source": {
    "name": "FAIR Health 2025",
    "description": "2025 FAIR Health out-of-network benchmark data",
    "source_type": "csv_import"
  },
  "rates": [
    {
      "cpt_code": "90837",
      "payer": "Aetna",
      "state": null,
      "zip_prefix": null,
      "provider_type": null,
      "rate": 0.65,
      "confidence": "Medium",
      "effective_date": "2025-01-01",
      "notes": "60-min psychotherapy"
    },
    {
      "cpt_code": "90837",
      "payer": null,
      "state": null,
      "zip_prefix": null,
      "provider_type": null,
      "rate": 0.65,
      "confidence": "Medium",
      "effective_date": "2025-01-01",
      "notes": "Base rate, any payer"
    }
  ]
}
```

## CSV Format

```csv
cpt_code,payer,state,zip_prefix,provider_type,rate,confidence,effective_date,notes
90837,Aetna,,,,0.65,Medium,2025-01-01,60-min psychotherapy
90837,,,,,0.65,Medium,2025-01-01,Base rate any payer
90834,Cigna,,,,0.62,Medium,2025-01-01,45-min psychotherapy
90791,,,,,0.60,Medium,2025-01-01,Psychiatric diagnostic eval
```

## Column Reference

| Column | Type | Required | Description |
|--------|------|----------|-------------|
| `cpt_code` | text | Yes | CPT procedure code (e.g., "90837") |
| `payer` | text | No | Payer name for payer-specific rates. Null = any payer baseline. |
| `state` | text | No | US state code for geography-specific rates (e.g., "CA"). Null = national. |
| `zip_prefix` | text | No | ZIP code prefix for local rates (e.g., "900"). Null = statewide. |
| `provider_type` | text | No | Provider specialty (e.g., "LCSW", "PhD"). Null = any provider. |
| `rate` | numeric | Yes | Reimbursement rate as decimal (0.65 = 65% of charge amount). |
| `confidence` | text | Yes | "High", "Medium", or "Low". |
| `effective_date` | date | No | When this rate became effective (YYYY-MM-DD). |
| `notes` | text | No | Free-text description. |

## Priority Matching

When generating estimates, the engine matches rates in priority order:

1. **Payer + CPT + geography** — most specific match
2. **Payer + CPT** — payer-specific, no geography
3. **CPT + geography** — any-payer with geography
4. **CPT-only** — any-payer baseline (payer=null, state=null)
5. **Heuristic fallback** — hardcoded rates if no benchmark exists

## Tips

- Always include a `payer=null` baseline row for each CPT code
- Payer matching is case-insensitive and uses partial matching (e.g., "United" matches "UnitedHealthcare")
- State and zip_prefix are not used in the current engine but are stored for future use
- The `rate` column uses `numeric(5,4)` precision (e.g., 0.6500)

## Seeding Example Data

```bash
npx tsx scripts/seed-benchmarks.ts
```

This seeds therapy benchmark rates for CPTs 90791, 90834, 90837 with payers Aetna, Cigna, Blue Shield, and United.
