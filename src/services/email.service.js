const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
if (env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
}

async function send({ to, subject, text, html }) {
  if (!transporter) {
    // No SMTP configured: print the email so development works with zero setup.
    if (env.NODE_ENV !== 'production') {
      console.log(`\n[email:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    } else {
      console.warn('[email] SMTP is not configured; email not sent');
    }
    return;
  }
  await transporter.sendMail({ from: env.MAIL_FROM, to, subject, text, html });
}

const wrap = (name, intro, code, minutes) => ({
  text: `Hello ${name},\n\n${intro}\n\nYour code: ${code}\n\nIt expires in ${minutes} minutes. If you did not ask for this, you can ignore this email.\n\n- ${env.APP_NAME}`,
  html: `<div style="font-family:Arial,sans-serif;max-width:480px"><p>Hello ${name},</p><p>${intro}</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p><p>It expires in ${minutes} minutes. If you did not ask for this, ignore this email.</p><p>- ${env.APP_NAME}</p></div>`,
});

exports.sendVerificationEmail = (user, code) =>
  send({
    to: user.email,
    subject: `${code} is your ${env.APP_NAME} verification code`,
    ...wrap(user.fullName, 'Use this code to verify your email address.', code, env.OTP_TTL_MINUTES),
  });

exports.sendPasswordResetEmail = (user, code) =>
  send({
    to: user.email,
    subject: `${code} is your ${env.APP_NAME} password reset code`,
    ...wrap(user.fullName, 'Use this code to reset your password.', code, env.OTP_TTL_MINUTES),
  });
