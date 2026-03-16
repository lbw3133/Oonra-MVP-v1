import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { sendPatientEmail, type EmailResult } from "@/lib/email";
import { captureException } from "@/lib/error-reporting";

interface TemplateData {
  name: string;
  payer: string;
  trackingUrl: string;
}

interface ProviderNotifyData {
  patientName: string;
  cptCode: string;
  dateOfService: string;
  claimDetailUrl: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEmailTemplate(
  eventType: string,
  data: TemplateData
): { subject: string; body: string } | null {
  const name = escapeHtml(data.name);
  const payer = escapeHtml(data.payer);
  const { trackingUrl } = data;

  const footer = `
    <p style="margin-top:32px;font-size:13px;color:#888;">
      Questions? Contact your provider directly.
    </p>
    <p style="margin-top:16px;font-size:12px;color:#aaa;">
      Powered by Oonra
    </p>
  `;

  const trackButton = `
    <a href="${trackingUrl}" style="display:inline-block;margin-top:20px;padding:12px 24px;background-color:#f97316;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:500;font-size:14px;">
      Track your claim
    </a>
  `;

  const submitButton = `
    <a href="${trackingUrl}" style="display:inline-block;margin-top:20px;padding:12px 24px;background-color:#f97316;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:500;font-size:14px;">
      View claim &amp; submit to insurance
    </a>
  `;

  switch (eventType) {
    case "claim_sent_to_patient":
      return {
        subject: "Your provider has a reimbursement claim for you",
        body: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>Your provider has prepared an out-of-network reimbursement claim for your visit. You can submit this claim to <strong>${payer}</strong> to get reimbursed.</p>
            <p>Click below to view your claim details, download the required documents, and follow the step-by-step instructions for submitting to your insurance:</p>
            ${submitButton}
            <p style="margin-top:16px;font-size:13px;color:#666;">This link is unique to your claim — no login required.</p>
            ${footer}
          </div>
        `,
      };

    case "claim_submitted":
      return {
        subject: "Your insurance claim has been submitted",
        body: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>Your insurance claim to <strong>${payer}</strong> has been marked as submitted. You can track the progress of your reimbursement at any time:</p>
            ${trackButton}
            ${footer}
          </div>
        `,
      };

    case "denial_recorded":
      return {
        subject: "Update on your insurance claim",
        body: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>Your insurance claim with <strong>${payer}</strong> has been denied. Your provider is aware and will follow up with next steps.</p>
            <p>You can view the latest status here:</p>
            ${trackButton}
            ${footer}
          </div>
        `,
      };

    case "appeal_submitted":
      return {
        subject: "An appeal has been filed for your claim",
        body: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>Your provider has filed an appeal with <strong>${payer}</strong> for your denied claim. We'll keep you updated on the outcome.</p>
            <p>Track the progress here:</p>
            ${trackButton}
            ${footer}
          </div>
        `,
      };

    case "insurance_payment_recorded":
      return {
        subject: "Insurance payment received for your claim",
        body: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>An insurance payment has been received from <strong>${payer}</strong> for your claim. Your reimbursement is being processed.</p>
            <p>View the details here:</p>
            ${trackButton}
            ${footer}
          </div>
        `,
      };

    default:
      return null;
  }
}

/**
 * Fire-and-forget notification — use for non-critical events
 * where the caller should not be blocked by email delivery.
 */
export function notifyPatient(claimId: string, eventType: string) {
  sendNotification(claimId, eventType).catch((err) => {
    captureException(err, { claimId, eventType, action: "notifyPatient" });
  });
}

/**
 * Awaitable notification — use for critical flows (e.g. sendToPatient)
 * where the caller needs to know whether the email actually sent.
 */
export async function sendPatientNotification(
  claimId: string,
  eventType: string
): Promise<EmailResult> {
  return sendNotification(claimId, eventType);
}

/**
 * Fire-and-forget notification to the provider when a patient takes action.
 * Uses service client because patient portal actions are unauthenticated.
 */
export function notifyProvider(claimId: string, eventType: string) {
  sendProviderNotification(claimId, eventType).catch((err) => {
    captureException(err, { claimId, eventType, action: "notifyProvider" });
  });
}

function getProviderEventLabel(eventType: string): string | null {
  switch (eventType) {
    case "patient_confirmed_submission":
      return "confirmed they submitted the claim to insurance";
    case "patient_uploaded_eob":
      return "uploaded an EOB document";
    case "patient_recorded_reimbursement":
      return "recorded a reimbursement outcome";
    case "patient_reported_denial":
      return "reported a claim denial";
    default:
      return null;
  }
}

async function sendProviderNotification(
  claimId: string,
  eventType: string
): Promise<EmailResult> {
  const label = getProviderEventLabel(eventType);
  if (!label) {
    return { success: false, error: `Unknown provider event type: ${eventType}` };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    return { success: false, error: "App URL is not configured." };
  }

  try {
    const service = createServiceClient();

    // Fetch claim with patient and clinic data
    const { data: claim, error } = await service
      .from("claims")
      .select(
        "id, cpt_code, date_of_service, clinic_id, patient:patients(first_name, last_name)"
      )
      .eq("id", claimId)
      .single();

    if (error || !claim) {
      console.error(`[notifyProvider] Failed to fetch claim: ${error?.message ?? "not found"}`);
      return { success: false, error: "Could not load claim data." };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const patient = (claim as any).patient as {
      first_name: string;
      last_name: string;
    } | null;

    if (!patient) {
      return { success: false, error: "Patient data missing." };
    }

    // Find provider emails (owner and admin roles for this clinic)
    const { data: members } = await service
      .from("clinic_members")
      .select("user_id, role")
      .eq("clinic_id", claim.clinic_id)
      .in("role", ["owner", "admin"]);

    if (!members || members.length === 0) {
      return { success: false, error: "No provider members found for clinic." };
    }

    const { data: profiles } = await service
      .from("profiles")
      .select("email")
      .in("id", members.map((m) => m.user_id));

    const emails = (profiles ?? [])
      .map((p) => p.email)
      .filter((e): e is string => !!e);

    if (emails.length === 0) {
      return { success: false, error: "No provider emails found." };
    }

    const patientName = `${patient.first_name} ${patient.last_name}`;
    const claimDetailUrl = `${appUrl}/claims/${claim.id}`;
    const dos = claim.date_of_service ?? "N/A";

    const subject = `Patient update: ${patientName} ${label}`;
    const body = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
        <p>A patient has taken action on a claim:</p>
        <table style="margin:16px 0;font-size:14px;">
          <tr><td style="padding:4px 12px 4px 0;color:#666;">Patient</td><td style="padding:4px 0;"><strong>${escapeHtml(patientName)}</strong></td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#666;">Action</td><td style="padding:4px 0;">${escapeHtml(label)}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#666;">CPT Code</td><td style="padding:4px 0;">${escapeHtml(claim.cpt_code)}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#666;">Date of Service</td><td style="padding:4px 0;">${escapeHtml(dos)}</td></tr>
        </table>
        <a href="${claimDetailUrl}" style="display:inline-block;margin-top:12px;padding:12px 24px;background-color:#f97316;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:500;font-size:14px;">
          View claim details
        </a>
        <p style="margin-top:32px;font-size:12px;color:#aaa;">Powered by Oonra</p>
      </div>
    `;

    // Send to all clinic admins/owners
    const results = await Promise.all(
      emails.map((to) => sendPatientEmail({ to, subject, body }))
    );

    const anySuccess = results.some((r) => r.success);
    return anySuccess
      ? { success: true }
      : { success: false, error: "Failed to send to any provider email." };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[notifyProvider] Exception:", message);
    return { success: false, error: message };
  }
}

async function sendNotification(
  claimId: string,
  eventType: string
): Promise<EmailResult> {
  console.log(`[notify] Starting notification: claimId=${claimId} event=${eventType}`);

  const supabase = await createClient();
  const { data: claim, error } = await supabase
    .from("claims")
    .select(
      "payer, public_token, patient:patients(first_name, email)"
    )
    .eq("id", claimId)
    .single();

  if (error || !claim) {
    console.error(`[notify] Failed to fetch claim: ${error?.message ?? "not found"}`);
    return { success: false, error: "Could not load claim data for notification." };
  }

  const patient = claim.patient as unknown as {
    first_name: string;
    email: string | null;
  } | null;

  if (!patient?.email) {
    console.warn(`[notify] No patient email on file for claim ${claimId}`);
    return { success: false, error: "Patient does not have an email address on file." };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    console.error("[notify] NEXT_PUBLIC_APP_URL is not set — cannot build portal link");
    return { success: false, error: "App URL is not configured (NEXT_PUBLIC_APP_URL missing)." };
  }

  const trackingUrl = `${appUrl}/claim/${claim.public_token}`;
  console.log(`[notify] Patient email=${patient.email} portalUrl=${trackingUrl}`);

  const template = getEmailTemplate(eventType, {
    name: patient.first_name,
    payer: claim.payer,
    trackingUrl,
  });

  if (!template) {
    console.warn(`[notify] No email template for event type: ${eventType}`);
    return { success: false, error: `No email template for event: ${eventType}` };
  }

  console.log(`[notify] Calling email provider for claim ${claimId}...`);
  const result = await sendPatientEmail({ to: patient.email, ...template });
  console.log(`[notify] Email result: success=${result.success}${result.error ? ` error="${result.error}"` : ""}`);

  return result;
}
