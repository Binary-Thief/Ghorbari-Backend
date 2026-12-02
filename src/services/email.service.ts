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

export async function sendVerificationEmail(to: string, fullName: string, code: string): Promise<void> {
  await sendEmail({
    to,
    subject: `${env.APP_NAME} - Verify your email`,
    text: `Hi ${fullName},\n\nYour verification code is: ${code}\nIt expires in ${env.OTP_TTL_MINUTES} minutes.\n\nIf you did not create an account on ${env.APP_NAME}, please ignore this email.`,
    html: `<p>Hi <strong>${fullName}</strong>,</p><p>Your verification code is:</p><h2>${code}</h2><p>This code expires in ${env.OTP_TTL_MINUTES} minutes.</p>`,
  });
}

export async function sendPasswordResetEmail(to: string, fullName: string, code: string): Promise<void> {
  await sendEmail({
    to,
    subject: `${env.APP_NAME} - Password reset code`,
    text: `Hi ${fullName},\n\nYour password reset code is: ${code}\nIt expires in ${env.OTP_TTL_MINUTES} minutes.\n\nIf you did not request a password reset, please ignore this email.`,
    html: `<p>Hi <strong>${fullName}</strong>,</p><p>Your password reset code is:</p><h2>${code}</h2><p>This code expires in ${env.OTP_TTL_MINUTES} minutes.</p>`,
  });
}
