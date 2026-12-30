function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapLayout(title: string, bodyHtml: string): string {
  const brand = escapeHtml(process.env.APP_NAME ?? "Gebeta Marketplace");
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f7f5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f1f1f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #ece7dc;">
          <tr>
            <td style="padding-bottom:20px;font-size:20px;font-weight:700;color:#b45309;">${brand}</td>
          </tr>
          <tr>
            <td style="font-size:22px;font-weight:600;padding-bottom:12px;">${escapeHtml(title)}</td>
          </tr>
          <tr>
            <td style="font-size:15px;line-height:1.6;color:#3f3f46;">${bodyHtml}</td>
          </tr>
          <tr>
            <td style="padding-top:24px;margin-top:24px;border-top:1px solid #f1ede4;font-size:12px;color:#71717a;">
              If you did not request this email, you can safely ignore it.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function verificationOtpTemplate(input: { name: string; code: string; expiryMinutes: number }) {
  const subject = "Verify your Gebeta Marketplace email";
  const text = `Hi ${input.name},\n\nYour Gebeta Marketplace verification code is: ${input.code}\nThis code expires in ${input.expiryMinutes} minutes.\n`;
  const html = wrapLayout(
    "Verify your email",
    `<p>Hi ${escapeHtml(input.name)},</p>
     <p>Use the verification code below to verify your email address:</p>
     <div style="margin:20px 0;padding:16px;background:#fef3c7;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:6px;color:#92400e;">${escapeHtml(input.code)}</div>
     <p>This code expires in <strong>${input.expiryMinutes} minutes</strong>. Never share this code with anyone.</p>`,
  );
  return { subject, text, html };
}

export function passwordResetOtpTemplate(input: { name: string; code: string; expiryMinutes: number }) {
  const subject = "Reset your Gebeta Marketplace password";
  const text = `Hi ${input.name},\n\nYour password reset code is: ${input.code}\nThis code expires in ${input.expiryMinutes} minutes.\n`;
  const html = wrapLayout(
    "Reset your password",
    `<p>Hi ${escapeHtml(input.name)},</p>
     <p>Use the code below to reset your password:</p>
     <div style="margin:20px 0;padding:16px;background:#fee2e2;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:6px;color:#991b1b;">${escapeHtml(input.code)}</div>
     <p>This code expires in <strong>${input.expiryMinutes} minutes</strong>. If you didn't request a reset, ignore this email.</p>`,
  );
  return { subject, text, html };
}

export function welcomeEmailTemplate(input: { name: string }) {
  const subject = "Welcome to Gebeta Marketplace!";
  const text = `Hi ${input.name},\n\nWelcome to Gebeta Marketplace! Your email is verified and your account is ready.\n`;
  const html = wrapLayout(
    "Welcome aboard!",
    `<p>Hi ${escapeHtml(input.name)},</p><p>Your email is now verified and your Gebeta Marketplace account is ready to use.</p>`,
  );
  return { subject, text, html };
}

export function passwordChangedTemplate(input: { name: string }) {
  const subject = "Your Gebeta Marketplace password was changed";
  const text = `Hi ${input.name},\n\nYour password was just changed. If this wasn't you, contact support immediately.\n`;
  const html = wrapLayout(
    "Password updated",
    `<p>Hi ${escapeHtml(input.name)},</p><p>Your Gebeta Marketplace password was changed successfully. If this wasn't you, please contact support immediately.</p>`,
  );
  return { subject, text, html };
}
