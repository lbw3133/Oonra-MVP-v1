import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapToCMS1500 } from "@/lib/cms1500-mapper";
import { validateCMS1500 } from "@/lib/cms1500-validation";
import { renderCMS1500 } from "@/lib/cms1500-renderer";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: claimId } = await params;

  // Get user's profile for clinic_id
  const { data: profile } = await supabase
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "No profile found" }, { status: 403 });
  }

  // Fetch claim with patient data
  const { data: claim } = await supabase
    .from("claims")
    .select(
      "id, cpt_code, diagnosis_code, charge_amount, date_of_service, place_of_service, service_units, modifiers, rendering_provider_name, rendering_provider_npi, patient:patients(first_name, last_name, date_of_birth, sex, address_street, address_city, address_state, address_zip, insurance_member_id, insurance_group_id, subscriber_name, subscriber_dob, relationship_to_subscriber)"
    )
    .eq("id", claimId)
    .eq("clinic_id", profile.clinic_id)
    .single();

  if (!claim) {
    return NextResponse.json({ error: "Claim not found" }, { status: 404 });
  }

  // Fetch clinic data
  const { data: clinic } = await supabase
    .from("clinics")
    .select("name, npi, tax_id, phone, address_street, address_city, address_state, address_zip, taxonomy_code")
    .eq("id", profile.clinic_id)
    .single();

  if (!clinic) {
    return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const patient = (claim as any).patient as {
    first_name: string;
    last_name: string;
    date_of_birth: string | null;
    sex: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    insurance_member_id: string | null;
    insurance_group_id: string | null;
    subscriber_name: string | null;
    subscriber_dob: string | null;
    relationship_to_subscriber: string | null;
  } | null;

  if (!patient) {
    return NextResponse.json({ error: "Patient data missing" }, { status: 400 });
  }

  const cms1500Input = {
    claim: {
      id: claim.id,
      cpt_code: claim.cpt_code,
      diagnosis_code: claim.diagnosis_code,
      charge_amount: Number(claim.charge_amount),
      date_of_service: claim.date_of_service,
      place_of_service: claim.place_of_service,
      service_units: claim.service_units,
      modifiers: claim.modifiers,
      rendering_provider_name: claim.rendering_provider_name,
      rendering_provider_npi: claim.rendering_provider_npi,
    },
    patient,
    clinic,
  };

  // Validate
  const validation = validateCMS1500(cms1500Input);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Missing required fields", missing: validation.missing },
      { status: 422 }
    );
  }

  // Map and render
  const mapped = mapToCMS1500(cms1500Input);
  const pdfBytes = await renderCMS1500(mapped);

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="CMS-1500-${claim.id.slice(0, 8).toUpperCase()}.pdf"`,
    },
  });
}
