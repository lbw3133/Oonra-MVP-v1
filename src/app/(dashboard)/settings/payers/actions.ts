"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/queries";

export async function createPayer(formData: FormData) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.clinic_role !== "owner" && profile.clinic_role !== "admin") {
    return { error: "Only clinic owners and admins can manage payers." };
  }

  const supabase = await createClient();

  const { error } = await supabase.from("payers").insert({
    clinic_id: profile.clinic_id,
    name: formData.get("name") as string,
    payer_type: (formData.get("payer_type") as string) || null,
    claims_address: (formData.get("claims_address") as string) || null,
    portal_url: (formData.get("portal_url") as string) || null,
    notes: (formData.get("notes") as string) || null,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings/payers");
  return { success: true };
}

export async function updatePayer(formData: FormData) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.clinic_role !== "owner" && profile.clinic_role !== "admin") {
    return { error: "Only clinic owners and admins can manage payers." };
  }

  const supabase = await createClient();
  const payerId = formData.get("payer_id") as string;

  const { error } = await supabase
    .from("payers")
    .update({
      name: formData.get("name") as string,
      payer_type: (formData.get("payer_type") as string) || null,
      claims_address: (formData.get("claims_address") as string) || null,
      portal_url: (formData.get("portal_url") as string) || null,
      notes: (formData.get("notes") as string) || null,
    })
    .eq("id", payerId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings/payers");
  return { success: true };
}
