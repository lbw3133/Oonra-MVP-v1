"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function createPatient(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  const { error } = await supabase.from("patients").insert({
    clinic_id: profile.clinic_id,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    date_of_birth: formData.get("date_of_birth") as string,
    email: (formData.get("email") as string) || null,
    phone: (formData.get("phone") as string) || null,
    sex: (formData.get("sex") as string) || null,
    address_street: (formData.get("address_street") as string) || null,
    address_city: (formData.get("address_city") as string) || null,
    address_state: (formData.get("address_state") as string)?.toUpperCase() || null,
    address_zip: (formData.get("address_zip") as string) || null,
    insurance_payer: (formData.get("insurance_payer") as string) || null,
    insurance_member_id:
      (formData.get("insurance_member_id") as string) || null,
  });

  if (error) {
    return { error: error.message };
  }

  redirect("/patients");
}
