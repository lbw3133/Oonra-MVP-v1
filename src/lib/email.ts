import { Resend } from "resend";
import { captureException } from "@/lib/error-reporting";

let _resend: Resend | null = null;

function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY);
  }
  return _resend;
}

export interface EmailResult {
  success: boolean;
  error?: string;
}

export async function sendPatientEmail({
  to,
  subject,
  body,
}: {
  to: string;
  subject: string;
  body: string;
}): Promise<EmailResult> {
  const resend = getResend();

  if (!resend) {
    console.warn("[email] RESEND_API_KEY is not set — skipping email send");
    return { success: false, error: "Email service is not configured (RESEND_API_KEY missing)." };
  }

  // Dev override: route all patient emails to a test address
  const overrideTo = process.env.TEST_PATIENT_EMAIL_OVERRIDE;
  const actualTo = overrideTo || to;
  if (overrideTo) {
    console.log(`[email] TEST_PATIENT_EMAIL_OVERRIDE active: routing ${to} → ${overrideTo}`);
  }

  const from = process.env.RESEND_FROM_EMAIL;
  if (!from) {
    console.error("[email] RESEND_FROM_EMAIL is not set — cannot send email");
    return { success: false, error: "Email sender address is not configured (RESEND_FROM_EMAIL missing)." };
  }

  console.log(`[email] Sending to=${actualTo} subject="${subject}" from=${from}`);

  try {
    const result = await resend.emails.send({
      from,
      to: actualTo,
      subject,
      html: body,
    });

    if (result.error) {
      console.error("[email] Resend API error:", result.error);
      captureException(new Error(result.error.message), {
        action: "sendPatientEmail",
        to: actualTo,
        resendError: result.error,
      });
      return { success: false, error: `Email provider error: ${result.error.message}` };
    }

    console.log(`[email] Sent successfully. id=${result.data?.id}`);
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[email] Exception sending email:", message);
    captureException(err, { action: "sendPatientEmail", to: actualTo });
    return { success: false, error: `Failed to send email: ${message}` };
  }
}
