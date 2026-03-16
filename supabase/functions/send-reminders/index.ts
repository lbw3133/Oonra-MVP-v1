// Supabase Edge Function: send-reminders
// Runs daily to process pending followup reminders.
//
// For each due followup:
//   1. Looks up the claim and patient
//   2. Sends the appropriate reminder email via Resend
//   3. Marks the followup as completed
//
// Schedule via pg_cron or Supabase Dashboard:
//   select cron.schedule('send-reminders', '0 9 * * *', $$
//     select net.http_post(
//       url := 'https://<project>.supabase.co/functions/v1/send-reminders',
//       headers := jsonb_build_object('Authorization', 'Bearer ' || '<service_role_key>'),
//       body := '{}'::jsonb
//     );
//   $$);

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_URL = Deno.env.get("NEXT_PUBLIC_APP_URL") || "https://app.oonra.com";

interface Followup {
  id: string;
  claim_id: string;
  clinic_id: string;
  note: string;
  due_date: string;
  claim: {
    payer: string;
    public_token: string;
    status: string;
    patient: {
      first_name: string;
      email: string | null;
    };
  };
}

function getReminderType(
  note: string
): "submission" | "eob" | "reimbursement" | null {
  if (note.includes("Submission reminder")) return "submission";
  if (note.includes("EOB reminder")) return "eob";
  if (note.includes("Reimbursement reminder")) return "reimbursement";
  return null;
}

function shouldSkip(followup: Followup): boolean {
  const status = followup.claim.status;
  const type = getReminderType(followup.note);

  // Skip submission reminder if patient already submitted
  if (
    type === "submission" &&
    ["patient_submitted", "processing", "reimbursed", "denied"].includes(status)
  ) {
    return true;
  }

  // Skip EOB/reimbursement reminders if claim is already resolved
  if (
    (type === "eob" || type === "reimbursement") &&
    ["reimbursed", "denied"].includes(status)
  ) {
    return true;
  }

  return false;
}

function buildEmailHtml(
  name: string,
  payer: string,
  type: string,
  trackingUrl: string
): { subject: string; html: string } {
  const button = `
    <a href="${trackingUrl}" style="display:inline-block;margin-top:20px;padding:12px 24px;background-color:#f97316;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:500;font-size:14px;">
      View your claim
    </a>
  `;

  const footer = `
    <p style="margin-top:32px;font-size:13px;color:#888;">
      Questions? Contact your provider directly.
    </p>
    <p style="margin-top:16px;font-size:12px;color:#aaa;">
      Powered by Oonra
    </p>
  `;

  switch (type) {
    case "submission":
      return {
        subject: "Reminder: Submit your insurance claim",
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>This is a friendly reminder that you have a reimbursement claim ready to submit to <strong>${payer}</strong>.</p>
            <p>The sooner you submit, the sooner you can get reimbursed. Click below to view your claim and follow the submission instructions:</p>
            ${button}
            ${footer}
          </div>
        `,
      };
    case "eob":
      return {
        subject: "Have you received your EOB?",
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>If you've received an Explanation of Benefits (EOB) from <strong>${payer}</strong>, please upload it to your claim. This helps us track your reimbursement and compare it to what was expected.</p>
            ${button}
            ${footer}
          </div>
        `,
      };
    case "reimbursement":
      return {
        subject: "Have you received your reimbursement?",
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>If you've received a reimbursement check or direct deposit from <strong>${payer}</strong>, please record it on your claim. This helps your provider close the loop and helps future patients get better estimates.</p>
            ${button}
            ${footer}
          </div>
        `,
      };
    default:
      return {
        subject: "Reminder about your insurance claim",
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <p>Hi ${name},</p>
            <p>You have a pending action on your insurance claim with <strong>${payer}</strong>.</p>
            ${button}
            ${footer}
          </div>
        `,
      };
  }
}

async function sendEmail(
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.log(`[reminder] RESEND_API_KEY not set, skipping email to ${to}`);
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Oonra <onboarding@resend.dev>",
        to,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      console.error(`[reminder] Resend error: ${error}`);
      return false;
    }

    console.log(`[reminder] Email sent to ${to}: "${subject}"`);
    return true;
  } catch (err) {
    console.error(`[reminder] Failed to send email:`, err);
    return false;
  }
}

Deno.serve(async (req) => {
  // Only allow POST
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const today = new Date().toISOString().split("T")[0];

  // Fetch due followups that haven't been completed
  const { data: followups, error } = await supabase
    .from("claim_followups")
    .select(
      "id, claim_id, clinic_id, note, due_date, claim:claims!inner(payer, public_token, status, patient:patients!inner(first_name, email))"
    )
    .eq("completed", false)
    .lte("due_date", today)
    .limit(100);

  if (error) {
    console.error(`[reminder] Query error:`, error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  console.log(`[reminder] Found ${followups?.length ?? 0} due followups`);

  let sent = 0;
  let skipped = 0;

  for (const raw of followups ?? []) {
    // Normalize the nested claim/patient structure
    const claimData = raw.claim as unknown as {
      payer: string;
      public_token: string;
      status: string;
      patient: { first_name: string; email: string | null } | { first_name: string; email: string | null }[];
    };

    const patient = Array.isArray(claimData.patient)
      ? claimData.patient[0]
      : claimData.patient;

    const followup: Followup = {
      id: raw.id,
      claim_id: raw.claim_id,
      clinic_id: raw.clinic_id,
      note: raw.note,
      due_date: raw.due_date,
      claim: {
        payer: claimData.payer,
        public_token: claimData.public_token,
        status: claimData.status,
        patient: {
          first_name: patient?.first_name ?? "there",
          email: patient?.email ?? null,
        },
      },
    };

    // Skip if claim status makes this reminder irrelevant
    if (shouldSkip(followup)) {
      await supabase
        .from("claim_followups")
        .update({ completed: true, completed_at: new Date().toISOString() })
        .eq("id", followup.id);
      skipped++;
      continue;
    }

    // Skip if no patient email
    if (!followup.claim.patient.email) {
      skipped++;
      continue;
    }

    const type = getReminderType(followup.note) ?? "general";
    const trackingUrl = `${APP_URL}/claim/${followup.claim.public_token}`;

    const { subject, html } = buildEmailHtml(
      followup.claim.patient.first_name,
      followup.claim.payer,
      type,
      trackingUrl
    );

    const success = await sendEmail(followup.claim.patient.email, subject, html);

    // Mark as completed regardless of send success (avoid re-sending)
    await supabase
      .from("claim_followups")
      .update({ completed: true, completed_at: new Date().toISOString() })
      .eq("id", followup.id);

    // Record event
    if (success) {
      await supabase.from("claim_events").insert({
        claim_id: followup.claim_id,
        event_type: `reminder_sent_${type}`,
        event_description: `Automated ${type} reminder sent to patient`,
      });
      sent++;
    } else {
      skipped++;
    }
  }

  const result = {
    processed: (followups ?? []).length,
    sent,
    skipped,
    date: today,
  };

  console.log(`[reminder] Done:`, JSON.stringify(result));

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
