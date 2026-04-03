import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  messageId: string | null;
  error: string | null;
}

const DEFAULT_FROM =
  process.env.EMAIL_FROM ?? "Marketing <noreply@yourdomain.com>";

export async function sendEmail(
  opts: SendEmailOptions
): Promise<SendEmailResult> {
  // Dev mode: log to console instead of sending
  if (process.env.RESEND_API_KEY === "dev") {
    console.log(`[email:dev] TO=${opts.to} SUBJECT="${opts.subject}"`);
    return { messageId: `dev-${Date.now()}`, error: null };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: opts.from ?? DEFAULT_FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      replyTo: opts.replyTo,
      headers: opts.headers,
    });

    if (error) {
      return { messageId: null, error: error.message };
    }

    return { messageId: data?.id ?? null, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown send error";
    return { messageId: null, error: message };
  }
}
