"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

interface AuthContext {
  userId: string;
  clinicId: string;
}

/**
 * Get the authenticated user's ID and clinic_id from their profile.
 * Redirects to /login if not authenticated or no profile.
 */
export async function requireAuth(): Promise<AuthContext> {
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

  return { userId: user.id, clinicId: profile.clinic_id };
}

/**
 * Verify that a claim belongs to the authenticated user's clinic.
 * Returns the claim row (with any extra columns from `select`) or an error.
 */
export async function verifyClaimOwnership(
  claimId: string,
  clinicId: string,
  select: string = "id, clinic_id"
): Promise<{ claim: Record<string, unknown> } | { error: string }> {
  const supabase = await createClient();
  const { data: claim } = await supabase
    .from("claims")
    .select(select)
    .eq("id", claimId)
    .single();

  if (!claim) return { error: "Claim not found." };

  const row = claim as unknown as Record<string, unknown>;
  if (row.clinic_id !== clinicId) {
    return { error: "Claim not found." };
  }

  return { claim: row };
}

/**
 * Verify that a patient belongs to the authenticated user's clinic.
 */
export async function verifyPatientOwnership(
  patientId: string,
  clinicId: string
): Promise<{ valid: true } | { error: string }> {
  const supabase = await createClient();
  const { data: patient } = await supabase
    .from("patients")
    .select("id, clinic_id")
    .eq("id", patientId)
    .single();

  if (!patient) return { error: "Patient not found." };
  if (patient.clinic_id !== clinicId) return { error: "Patient not found." };
  return { valid: true };
}
