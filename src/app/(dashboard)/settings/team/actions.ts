"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-helpers";

export async function inviteMember(formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const email = (formData.get("email") as string).trim().toLowerCase();
  if (!email) return { error: "Email is required." };

  const role = formData.get("role") as string;
  if (!role || !["admin", "staff"].includes(role)) {
    return { error: "Invalid role." };
  }

  const { data, error } = await supabase.rpc("invite_clinic_member", {
    p_clinic_id: clinicId,
    p_email: email,
    p_role: role,
  });

  if (error) return { error: error.message };

  const result = data as { error?: string; success?: boolean };
  if (result.error) return { error: result.error };

  revalidatePath("/settings/team");
  return { success: true };
}

export async function removeMember(memberUserId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("remove_clinic_member", {
    p_clinic_id: clinicId,
    p_member_user_id: memberUserId,
  });

  if (error) return { error: error.message };

  const result = data as { error?: string; success?: boolean };
  if (result.error) return { error: result.error };

  revalidatePath("/settings/team");
  return { success: true };
}

export async function changeMemberRole(
  memberUserId: string,
  newRole: string
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("update_member_role", {
    p_clinic_id: clinicId,
    p_member_user_id: memberUserId,
    p_new_role: newRole,
  });

  if (error) return { error: error.message };

  const result = data as { error?: string; success?: boolean };
  if (result.error) return { error: result.error };

  revalidatePath("/settings/team");
  return { success: true };
}
