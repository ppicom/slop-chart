import nodemailer from "nodemailer";

export function mailTransport(env: NodeJS.ProcessEnv = process.env) {
  const { MAIL_FROM: from, SMTP_URL: smtp, RESEND_API_KEY: resend } = env;
  if (!from && !smtp && !resend) return;
  if (!from || (!smtp && !resend) || (smtp && resend)) {
    throw new Error("Set MAIL_FROM and one of SMTP_URL or RESEND_API_KEY");
  }
  const transport = smtp ? nodemailer.createTransport(smtp) : undefined;
  return async (to: string, subject: string, url: string) => {
    const message = {
      from,
      to,
      subject,
      text: `${subject}\n\n${url}\n\nIf you didn't request this, you can ignore this message.`,
    };
    if (transport) {
      await transport.sendMail(message);
      return;
    }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + resend, "Content-Type": "application/json" },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Email delivery failed (" + response.status + ")");
  };
}
