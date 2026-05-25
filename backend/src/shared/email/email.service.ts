import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

import { config } from '../../config/app.config';
import {
  buildInvitationEmail,
  buildPasswordResetEmail,
} from './email.templates';

interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

// ── Nodemailer transport (Gmail SMTP) ────────────────────────────────────────

let nodemailerTransport: Transporter | null = null;

function getNodemailerTransport(): Transporter {
  if (!config.SMTP_USER?.trim() || !config.SMTP_PASS?.trim()) {
    throw new Error('SMTP_USER and SMTP_PASS are required when EMAIL_PROVIDER=nodemailer');
  }

  if (!nodemailerTransport) {
    nodemailerTransport = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS,
      },
    });
  }

  return nodemailerTransport;
}

// ── Resend (legacy) ──────────────────────────────────────────────────────────

async function sendViaResend(message: EmailMessage) {
  // Lazy-require to avoid bundling the resend package when not used.
  const { Resend } = await import('resend');

  if (!config.RESEND_API_KEY.trim()) {
    throw new Error('RESEND_API_KEY is required when EMAIL_PROVIDER=resend');
  }

  const client = new Resend(config.RESEND_API_KEY);
  const { error } = await client.emails.send({
    from: config.EMAIL_FROM,
    to: [message.to],
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  if (error) {
    throw new Error(`Resend email send failed: ${error.message}`);
  }
}

// ── Shared helpers ───────────────────────────────────────────────────────────

function buildAppUrl(pathname: string, token: string) {
  const url = new URL(pathname, config.APP_BASE_URL);
  url.searchParams.set('token', token);
  return url.toString();
}

export function assertEmailDeliveryConfigured() {
  if (config.EMAIL_PROVIDER === 'nodemailer') {
    getNodemailerTransport();
  } else {
    if (!config.RESEND_API_KEY.trim()) {
      throw new Error('RESEND_API_KEY is required when EMAIL_PROVIDER=resend');
    }
  }
}

// ── Public send API ──────────────────────────────────────────────────────────

export async function sendEmail(message: EmailMessage) {
  if (config.EMAIL_PROVIDER === 'nodemailer') {
    const transport = getNodemailerTransport();
    await transport.sendMail({
      from: config.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } else {
    await sendViaResend(message);
  }
}

export async function sendClassroomInvitationEmail(params: {
  to: string;
  classroomName: string;
  institutionName?: string | null;
  invitationToken: string;
  expiresAt: Date;
}) {
  const template = buildInvitationEmail({
    classroomName: params.classroomName,
    institutionName: params.institutionName,
    invitationUrl: buildAppUrl('/register', params.invitationToken),
    expiresAt: params.expiresAt,
  });

  await sendEmail({ to: params.to, ...template });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetToken: string;
  expiresAt: Date;
}) {
  const template = buildPasswordResetEmail({
    resetUrl: buildAppUrl('/reset-password', params.resetToken),
    expiresAt: params.expiresAt,
  });

  await sendEmail({ to: params.to, ...template });
}
