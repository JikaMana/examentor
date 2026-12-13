import nodemailer from "nodemailer";
import { config } from "../config.js";
import { EmailLog } from "../models.js";

let transport = null;

const smtpReady = !!(config.email.smtp.host && config.email.smtp.user);

if (!config.email.resendKey && smtpReady) {
  transport = nodemailer.createTransport({
    host: config.email.smtp.host,
    port: config.email.smtp.port,
    secure: config.email.smtp.port === 465,
    auth: {
      user: config.email.smtp.user,
      pass: config.email.smtp.pass,
    },
  });
}

export const emailProvider = config.email.resendKey
  ? "resend"
  : transport
    ? "smtp"
    : "console";

async function deliver({ to, subject, html, text }) {
  const replyTo = config.email.replyTo || undefined;

  if (emailProvider === "resend") {
    const payload = {
      from: config.email.from,
      to: [to],
      subject,
      html,
      text,
    };

    if (replyTo) {
      payload.reply_to = replyTo;
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.email.resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(
        `Resend ${res.status}: ${(await res.text()).slice(0, 200)}`,
      );
    }

    return "sent";
  }

  if (emailProvider === "smtp") {
    await transport.sendMail({
      from: config.email.from,
      to,
      subject,
      html,
      text,
      replyTo,
    });

    return "sent";
  }

  console.log(
    `\n[email not configured: printed instead]\n` +
      `To: ${to}\n` +
      `Subject: ${subject}\n` +
      `${text || ""}\n`,
  );

  return "logged";
}

// Sends and records an email.
// Delivery failures are stored so they can be retried.
export async function sendEmail({
  to,
  subject,
  html,
  text,
  kind,
  studentId,
  ref,
  period,
  logId,
}) {
  let status = "sent";
  let error;

  try {
    status = await deliver({ to, subject, html, text });
  } catch (e) {
    status = "failed";
    error = e.message;
    console.error("Email failed:", e.message);
  }

  if (!kind) {
    return { status, error };
  }

  if (logId) {
    const doc = await EmailLog.findById(logId);

    if (doc) {
      doc.status = status;
      doc.error = error;
      doc.at = new Date();
      doc.attempts += 1;

      await doc.save();

      return { status, error, doc };
    }
  }

  const doc = await EmailLog.create({
    kind,
    studentId,
    ref,
    period,
    to,
    subject,
    status,
    error,
  });

  return { status, error, doc };
}
