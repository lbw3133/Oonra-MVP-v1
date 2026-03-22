"use server";

import { createClient } from "@/lib/supabase/server";
import { getAppUrl } from "@/lib/url";
import { redirect } from "next/navigation";

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const { error } = await supabase.auth.signUp({
    email: formData.get("email") as string,
    password: formData.get("password") as string,
    options: {
      emailRedirectTo: `${getAppUrl()}/auth/callback`,
      data: {
        full_name: formData.get("full_name") as string,
        clinic_name: formData.get("clinic_name") as string,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  redirect("/onboarding");
}
