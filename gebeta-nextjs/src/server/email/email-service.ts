import nodemailer from "nodemailer";
import {
  passwordChangedTemplate,
  passwordResetOtpTemplate,
  verificationOtpTemplate,
  welcomeEmailTemplate,
} from "./templates";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailTransport = {
  send: (message: EmailMessage) => Promise<{ messageId: string }>;
};

let customTransport: EmailTransport | null = null;

export function setEmailTransportForTesting(transport: EmailTransport | null) {
  customTransport = transport;
}

function getSmtpTransport(): EmailTransport {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!host || !user || !pass) {
    throw new Error("SMTP configuration is missing. Set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const fromName = process.env.EMAIL_FROM_NAME ?? "Gebeta Marketplace";
  const fromAddress = process.env.EMAIL_FROM_ADDRESS ?? user;

  return {
    send: async (message) => {
      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromAddress}>`,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      return { messageId: info.messageId };
    },
  };
}

async function sendEmail(message: EmailMessage): Promise<{ messageId: string }> {
  const transport = customTransport ?? getSmtpTransport();
  return transport.send(message);
}

export async function sendVerificationOtp(input: {
  to: string;
  name: string;
  code: string;
  expiryMinutes?: number;
}) {
  const tpl = verificationOtpTemplate({
    name: input.name,
    code: input.code,
    expiryMinutes: input.expiryMinutes ?? Number(process.env.OTP_EXPIRY_MINUTES ?? 15),
  });
  return sendEmail({ to: input.to, ...tpl });
}

export async function sendPasswordResetOtp(input: {
  to: string;
  name: string;
  code: string;
  expiryMinutes?: number;
}) {
  const tpl = passwordResetOtpTemplate({
    name: input.name,
    code: input.code,
    expiryMinutes: input.expiryMinutes ?? Number(process.env.OTP_EXPIRY_MINUTES ?? 15),
  });
  return sendEmail({ to: input.to, ...tpl });
}

export async function sendWelcomeEmail(input: { to: string; name: string }) {
  const tpl = welcomeEmailTemplate({ name: input.name });
  return sendEmail({ to: input.to, ...tpl });
}

export async function sendPasswordChangedNotice(input: { to: string; name: string }) {
  const tpl = passwordChangedTemplate({ name: input.name });
  return sendEmail({ to: input.to, ...tpl });
}
