"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { requireAuth, verifyPatientOwnership } from "@/lib/auth-helpers";

export async function updateInsurance(patientId: string, formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownership = await verifyPatientOwnership(patientId, clinicId);
  if ("error" in ownership) return { error: ownership.error };

  const { error } = await supabase
    .from("patients")
    .update({
      insurance_payer: (formData.get("insurance_payer") as string) || null,
      insurance_member_id:
        (formData.get("insurance_member_id") as string) || null,
      insurance_group_id:
        (formData.get("insurance_group_id") as string) || null,
      subscriber_name: (formData.get("subscriber_name") as string) || null,
      subscriber_dob: (formData.get("subscriber_dob") as string) || null,
      relationship_to_subscriber:
        (formData.get("relationship_to_subscriber") as string) || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", patientId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { success: true };
}

export async function updatePatientInfo(patientId: string, formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownership = await verifyPatientOwnership(patientId, clinicId);
  if ("error" in ownership) return { error: ownership.error };

  const { error } = await supabase
    .from("patients")
    .update({
      first_name: (formData.get("first_name") as string) || "",
      last_name: (formData.get("last_name") as string) || "",
      date_of_birth: (formData.get("date_of_birth") as string) || null,
      sex: (formData.get("sex") as string) || null,
      email: (formData.get("email") as string) || null,
      phone: (formData.get("phone") as string) || null,
      address_street: (formData.get("address_street") as string) || null,
      address_city: (formData.get("address_city") as string) || null,
      address_state: (formData.get("address_state") as string)?.toUpperCase() || null,
      address_zip: (formData.get("address_zip") as string) || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", patientId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { success: true };
}

export async function updateConsent(patientId: string, signed: boolean) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownership = await verifyPatientOwnership(patientId, clinicId);
  if ("error" in ownership) return { error: ownership.error };

  const { error } = await supabase
    .from("patients")
    .update({
      consent_signed: signed,
      consent_signed_at: signed ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", patientId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { success: true };
}
