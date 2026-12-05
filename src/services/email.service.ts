import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || env.isTest) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.smtpSecure,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
    });
  }
  return transporter;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatExpiryTime(expiresAt: Date): string {
  const formatted = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  }).format(expiresAt);
  return `${formatted} (BST)`;
}

function renderOtpEmailHtml(params: {
  heading: string;
  badge: string;
  fullName: string;
  intro: string;
  code: string;
  expiresAt: Date;
  securityNote: string;
}): string {
  const safeName = escapeHtml(params.fullName);
  const safeAppName = escapeHtml(env.APP_NAME);
  const spacedCode = escapeHtml(params.code).split('').join('&nbsp;&nbsp;');
  const expiryFormatted = escapeHtml(formatExpiryTime(params.expiresAt));
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)} - ${safeAppName}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f5f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 16px rgba(15,23,42,0.06);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0f4c3a 0%,#146c53 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:24px;font-weight:700;letter-spacing:0.5px;color:#ffffff;">${safeAppName}</div>
              <div style="margin-top:6px;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#a7f3d0;">Real Estate &amp; Property Platform</div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 32px 24px 32px;">
              <span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:#ecfdf5;color:#065f46;font-size:12px;font-weight:600;letter-spacing:0.4px;text-transform:uppercase;">
                ${escapeHtml(params.badge)}
              </span>

              <h1 style="margin:16px 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#111827;">
                ${escapeHtml(params.heading)}
              </h1>

              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">
                Dear <strong>${safeName}</strong>,
              </p>

              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#4b5563;">
                ${escapeHtml(params.intro)}
              </p>

              <!-- OTP Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;">
                <tr>
                  <td align="center" style="background-color:#f8fafc;border:1.5px dashed #10b981;border-radius:12px;padding:22px 16px;">
                    <div style="font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#6b7280;margin-bottom:10px;">
                      Your One-Time Verification Code
                    </div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:4px;color:#0f4c3a;line-height:1.2;">
                      ${spacedCode}
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Expiry Info -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;">
                <tr>
                  <td style="background-color:#fffbeb;border-left:4px solid #f59e0b;border-radius:6px;padding:12px 14px;font-size:13px;line-height:1.5;color:#92400e;">
                    <strong>Code Expiration:</strong> This verification code is valid for <strong>${env.OTP_TTL_MINUTES} minutes</strong> and will expire on <strong>${expiryFormatted}</strong>.
                  </td>
                </tr>
              </table>

              <!-- Security Notice -->
              <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
                ${escapeHtml(params.securityNote)}
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 32px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;">
                This is an automated security email from <strong>${safeAppName}</strong>. Please do not reply directly to this message.
              </p>
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                &copy; ${year} ${safeAppName}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const client = getTransporter();
  if (!client) {
    logger.info('[EMAIL - DEV/TEST LOG]', {
      to: params.to,
      subject: params.subject,
      text: params.text,
    });
    return;
  }

  await client.sendMail({
    from: env.MAIL_FROM,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  code: string,
  expiresAt: Date = new Date(Date.now() + env.OTP_TTL_MINUTES * 60 * 1000),
): Promise<void> {
  const expiryFormatted = formatExpiryTime(expiresAt);

  await sendEmail({
    to,
    subject: `${env.APP_NAME} — Verify Your Email Address`,
    text: [
      `Dear ${fullName},`,
      '',
      `Thank you for registering with ${env.APP_NAME}. Please use the following one-time verification code to verify your email address:`,
      '',
      `Verification Code: ${code}`,
      `Expires in: ${env.OTP_TTL_MINUTES} minutes (at ${expiryFormatted})`,
      '',
      `For your security, please do not share this code with anyone. If you did not create an account on ${env.APP_NAME}, you may safely ignore this email.`,
      '',
      `Best regards,`,
      `${env.APP_NAME} Security Team`,
    ].join('\n'),
    html: renderOtpEmailHtml({
      badge: 'Account Verification',
      heading: 'Verify Your Email Address',
      fullName,
      intro: `Thank you for creating an account with ${env.APP_NAME}. To complete your registration and secure your account, please enter the 6-digit verification code below in the app.`,
      code,
      expiresAt,
      securityNote: `For your security, never share this code with anyone. ${env.APP_NAME} representatives will never ask for your OTP. If you did not register for an account, you may safely disregard this email.`,
    }),
  });
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  code: string,
  expiresAt: Date = new Date(Date.now() + env.OTP_TTL_MINUTES * 60 * 1000),
): Promise<void> {
  const expiryFormatted = formatExpiryTime(expiresAt);

  await sendEmail({
    to,
    subject: `${env.APP_NAME} — Password Reset Verification Code`,
    text: [
      `Dear ${fullName},`,
      '',
      `We received a request to reset the password for your ${env.APP_NAME} account. Use the verification code below to proceed:`,
      '',
      `Password Reset Code: ${code}`,
      `Expires in: ${env.OTP_TTL_MINUTES} minutes (at ${expiryFormatted})`,
      '',
      `If you did not request a password reset, please ignore this email—your account remains secure.`,
      '',
      `Best regards,`,
      `${env.APP_NAME} Security Team`,
    ].join('\n'),
    html: renderOtpEmailHtml({
      badge: 'Password Reset',
      heading: 'Reset Your Account Password',
      fullName,
      intro: `We received a request to reset the password associated with your ${env.APP_NAME} account. Please enter the 6-digit security code below to choose a new password.`,
      code,
      expiresAt,
      securityNote: `For your protection, never share this code with anyone. If you did not request a password reset, no changes have been made to your account and you can safely ignore this message.`,
    }),
  });
}
