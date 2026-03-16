import { createServiceClient } from "@/lib/supabase/service";
import { EstimateCalculator } from "@/app/estimate/estimate-calculator";

interface WidgetEstimatePageProps {
  searchParams: Promise<{ clinic?: string }>;
}

export default async function WidgetEstimatePage({
  searchParams,
}: WidgetEstimatePageProps) {
  const { clinic: clinicId } = await searchParams;

  let clinicName: string | null = null;
  let bookingUrl: string | null = null;
  let ctaLabel: string | null = null;

  if (clinicId) {
    try {
      const supabase = createServiceClient();
      const [clinicResult, settingsResult] = await Promise.all([
        supabase
          .from("clinics")
          .select("name")
          .eq("id", clinicId)
          .single(),
        supabase
          .from("clinic_widget_settings")
          .select("booking_url, cta_label")
          .eq("clinic_id", clinicId)
          .maybeSingle(),
      ]);

      clinicName = clinicResult.data?.name ?? null;
      bookingUrl = settingsResult.data?.booking_url ?? null;
      ctaLabel = settingsResult.data?.cta_label ?? null;
    } catch {
      // Clinic lookup failed — continue without clinic context
    }
  }

  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Check Your Reimbursement
      </h2>
      <EstimateCalculator
        branded={false}
        clinicName={clinicName}
        clinicId={clinicId ?? null}
        bookingUrl={bookingUrl}
        ctaLabel={ctaLabel}
      />
    </div>
  );
}
