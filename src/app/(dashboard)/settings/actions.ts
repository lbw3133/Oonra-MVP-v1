"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/queries";
import { validateNpi, validateTaxonomy } from "@/lib/validation";

export async function updateClinicSettings(formData: FormData) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.clinic_role !== "owner" && profile.clinic_role !== "admin") {
    return { error: "Only owners and admins can update clinic settings." };
  }

  const npi = (formData.get("npi") as string) || null;
  const taxonomyCode = (formData.get("taxonomy_code") as string) || null;

  if (npi) {
    const npiError = validateNpi(npi);
    if (npiError) return { error: npiError };
  }
  if (taxonomyCode) {
    const taxError = validateTaxonomy(taxonomyCode);
    if (taxError) return { error: taxError };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("clinics")
    .update({
      name: (formData.get("name") as string) || undefined,
      npi,
      tax_id: (formData.get("tax_id") as string) || null,
      phone: (formData.get("phone") as string) || null,
      address_street: (formData.get("address_street") as string) || null,
      address_city: (formData.get("address_city") as string) || null,
      address_state: (formData.get("address_state") as string)?.toUpperCase() || null,
      address_zip: (formData.get("address_zip") as string) || null,
      taxonomy_code: taxonomyCode,
    })
    .eq("id", profile.clinic_id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}
