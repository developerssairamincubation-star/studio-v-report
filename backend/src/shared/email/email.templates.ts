export interface EmailTemplate {
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatExpiry(expiresAt: Date): string {
  return expiresAt.toUTCString();
}

export function buildInvitationEmail(params: {
  classroomName: string;
  institutionName?: string | null;
  invitationUrl: string;
  expiresAt: Date;
}): EmailTemplate {
  const classroomName = params.classroomName.trim();
  const institutionLine = params.institutionName?.trim()
    ? `Institution: ${params.institutionName.trim()}\n`
    : '';
  const safeClassroomName = escapeHtml(classroomName);
  const safeInstitutionName = params.institutionName?.trim()
    ? escapeHtml(params.institutionName.trim())
    : null;
  const safeUrl = escapeHtml(params.invitationUrl);
  const expiresAt = formatExpiry(params.expiresAt);

  return {
    subject: `Join ${classroomName} on VideoEval`,
    text: [
      'You have been invited to join a classroom on VideoEval.',
      `Classroom: ${classroomName}`,
      institutionLine.trim(),
      '',
      `Create your account: ${params.invitationUrl}`,
      `This invitation expires on ${expiresAt}.`,
      '',
      'If you were not expecting this email, you can ignore it.',
    ]
      .filter(Boolean)
      .join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <h2 style="margin: 0 0 16px;">Join VideoEval</h2>
        <p style="margin: 0 0 12px;">You have been invited to join a classroom on VideoEval.</p>
        <p style="margin: 0 0 16px;">
          <strong>Classroom:</strong> ${safeClassroomName}<br />
          ${
            safeInstitutionName
              ? `<strong>Institution:</strong> ${safeInstitutionName}<br />`
              : ''
          }
          <strong>Expires:</strong> ${escapeHtml(expiresAt)}
        </p>
        <p style="margin: 0 0 20px;">
          <a
            href="${safeUrl}"
            style="display: inline-block; padding: 12px 18px; background: #0f766e; color: #ffffff; text-decoration: none; border-radius: 8px;"
          >
            Create Your Account
          </a>
        </p>
        <p style="margin: 0 0 12px;">If the button does not work, open this link:</p>
        <p style="margin: 0 0 16px;"><a href="${safeUrl}">${safeUrl}</a></p>
        <p style="margin: 0; color: #475569;">If you were not expecting this email, you can ignore it.</p>
      </div>
    `.trim(),
  };
}

export function buildPasswordResetEmail(params: {
  resetUrl: string;
  expiresAt: Date;
}): EmailTemplate {
  const safeUrl = escapeHtml(params.resetUrl);
  const expiresAt = formatExpiry(params.expiresAt);

  return {
    subject: 'Reset your VideoEval password',
    text: [
      'We received a request to reset your VideoEval password.',
      '',
      `Choose a new password: ${params.resetUrl}`,
      `This reset link expires on ${expiresAt}.`,
      '',
      'If you did not request a password reset, you can ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <h2 style="margin: 0 0 16px;">Reset Your Password</h2>
        <p style="margin: 0 0 12px;">We received a request to reset your VideoEval password.</p>
        <p style="margin: 0 0 16px;"><strong>Expires:</strong> ${escapeHtml(expiresAt)}</p>
        <p style="margin: 0 0 20px;">
          <a
            href="${safeUrl}"
            style="display: inline-block; padding: 12px 18px; background: #0f766e; color: #ffffff; text-decoration: none; border-radius: 8px;"
          >
            Reset Password
          </a>
        </p>
        <p style="margin: 0 0 12px;">If the button does not work, open this link:</p>
        <p style="margin: 0 0 16px;"><a href="${safeUrl}">${safeUrl}</a></p>
        <p style="margin: 0; color: #475569;">If you did not request a password reset, you can ignore this email.</p>
      </div>
    `.trim(),
  };
}

export function buildSubmissionReceivedEmail(params: {
  fullName: string;
  assignmentTitle: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const safeTitle = escapeHtml(params.assignmentTitle);

  return {
    subject: `Submission received - ${params.assignmentTitle}`,
    text: [
      `Hi ${params.fullName},`,
      '',
      `Your video submission for "${params.assignmentTitle}" has been received and is queued for AI evaluation.`,
      'You will be notified once the evaluation is complete.',
      '',
      'VideoEval',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <p>Hi ${safeName},</p>
        <p>Your video submission for <strong>${safeTitle}</strong> has been received and is queued for AI evaluation.</p>
        <p>You will be notified once the evaluation is complete.</p>
        <p>VideoEval Team</p>
      </div>
    `.trim(),
  };
}

export function buildEvaluationCompleteEmail(params: {
  teacherName: string;
  studentName: string;
  assignmentTitle: string;
}): EmailTemplate {
  const safeTeacher = escapeHtml(params.teacherName);
  const safeStudent = escapeHtml(params.studentName);
  const safeTitle = escapeHtml(params.assignmentTitle);

  return {
    subject: `AI evaluation ready - ${params.studentName} - ${params.assignmentTitle}`,
    text: [
      `Hi ${params.teacherName},`,
      '',
      `The AI evaluation for ${params.studentName}'s submission on "${params.assignmentTitle}" is ready.`,
      'Please log in to review and grade.',
      '',
      'VideoEval',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <p>Hi ${safeTeacher},</p>
        <p>The AI evaluation for <strong>${safeStudent}</strong>'s submission on <strong>${safeTitle}</strong> is ready.</p>
        <p>Please log in to review and grade the submission.</p>
        <p>VideoEval Team</p>
      </div>
    `.trim(),
  };
}

export function buildAssignmentPublishedEmail(params: {
  fullName: string;
  assignmentTitle: string;
  teacherName: string;
  classroomName: string;
  deadline: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const safeTitle = escapeHtml(params.assignmentTitle);
  const safeTeacher = escapeHtml(params.teacherName);
  const safeClassroom = escapeHtml(params.classroomName);
  const safeDeadline = escapeHtml(params.deadline);

  return {
    subject: `New assignment: ${params.assignmentTitle}`,
    text: [
      `Hi ${params.fullName},`,
      '',
      `${params.teacherName} has assigned "${params.assignmentTitle}" in ${params.classroomName}.`,
      `Deadline: ${params.deadline}`,
      '',
      'Log in to VideoEval to view the brief and submit your work.',
      '',
      'VideoEval',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <p>Hi ${safeName},</p>
        <p><strong>${safeTeacher}</strong> has assigned <strong>${safeTitle}</strong> in <strong>${safeClassroom}</strong>.</p>
        <p><strong>Deadline:</strong> ${safeDeadline}</p>
        <p>Log in to VideoEval to view the brief and submit your work.</p>
        <p>VideoEval Team</p>
      </div>
    `.trim(),
  };
}

export function buildGradePublishedEmail(params: {
  fullName: string;
  assignmentTitle: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const safeTitle = escapeHtml(params.assignmentTitle);

  return {
    subject: `Your grade is available - ${params.assignmentTitle}`,
    text: [
      `Hi ${params.fullName},`,
      '',
      `Your final grade for "${params.assignmentTitle}" has been published.`,
      'Log in to view your marks and feedback.',
      '',
      'VideoEval',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
        <p>Hi ${safeName},</p>
        <p>Your final grade for <strong>${safeTitle}</strong> has been published.</p>
        <p>Log in to view your marks and feedback.</p>
        <p>VideoEval Team</p>
      </div>
    `.trim(),
  };
}
