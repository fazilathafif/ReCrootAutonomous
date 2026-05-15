import nodemailer from 'nodemailer';

// In development: pipe all email to the console so nothing is accidentally sent.
// Set SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS in .env for a real transport.
function buildTransport() {
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  ) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT ?? '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  // Dev transport — logs to console and does not send.
  return nodemailer.createTransport({ jsonTransport: true });
}

const transporter = buildTransport();
const FROM = process.env.EMAIL_FROM ?? 'Recroot AI <noreply@recroot.ai>';
const IS_DEV = !process.env.SMTP_HOST;

interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

async function send(to: string | string[], subject: string, html: string, attachments?: EmailAttachment[]) {
  const recipients = Array.isArray(to) ? to.join(', ') : to;
  if (IS_DEV) {
    console.log(`\n📧  [EMAIL — dev mode, not sent]`);
    console.log(`  To:      ${recipients}`);
    console.log(`  Subject: ${subject}`);
    if (attachments?.length) console.log(`  Attachments: ${attachments.map((a) => a.filename).join(', ')}`);
    console.log(`  Body:    ${html.replace(/<[^>]+>/g, '').trim().slice(0, 300)}\n`);
    return;
  }
  await transporter.sendMail({ from: FROM, to: recipients, subject, html, attachments });
}

// ── Templates ────────────────────────────────────────────────────────────────

function wrap(body: string) {
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:auto;padding:24px;color:#1e293b">
      <div style="background:linear-gradient(135deg,#7c3aed,#4f46e5);border-radius:12px;padding:20px 24px;margin-bottom:24px">
        <span style="color:white;font-size:20px;font-weight:700;letter-spacing:-0.3px">Recroot AI</span>
      </div>
      ${body}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
      <p style="color:#94a3b8;font-size:12px">This is an automated notification from Recroot AI. Please do not reply to this email.</p>
    </div>`;
}

function badge(text: string, color = '#6366f1') {
  return `<span style="display:inline-block;background:${color};color:white;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:600">${text}</span>`;
}

// ── Public senders ────────────────────────────────────────────────────────────

export interface InterviewInvitationParams {
  interviewerName: string;
  interviewerEmail: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  scheduledAt: Date;
  duration: number;
  meetingUrl?: string;
  interviewType: string;
}

export async function sendInterviewInvitations(params: InterviewInvitationParams) {
  const {
    interviewerName, interviewerEmail,
    candidateName, candidateEmail,
    jobTitle, scheduledAt, duration, meetingUrl, interviewType,
  } = params;

  const dateStr = scheduledAt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = scheduledAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true });
  const typeLabel = interviewType.replace(/_/g, ' ');
  const joinRow = meetingUrl
    ? `<tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Meeting link</td>
           <td style="padding:10px 12px;background:#f8fafc;font-size:14px"><a href="${meetingUrl}" style="color:#4f46e5">${meetingUrl}</a></td></tr>`
    : '';

  // To interviewer
  await send(
    interviewerEmail,
    `[Recroot AI] Interview assigned: ${candidateName} for ${jobTitle}`,
    wrap(`
      <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${interviewerName},</p>
      <h2 style="margin:0 0 16px;font-size:18px">You have a new interview to conduct</h2>
      ${badge('INTERVIEWER', '#4f46e5')}
      <table style="width:100%;border-collapse:collapse;margin:16px 0 20px">
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Candidate</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${candidateName}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Role</td>
            <td style="padding:10px 12px;font-size:14px">${jobTitle}</td></tr>
        <tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Format</td>
            <td style="padding:10px 12px;background:#f8fafc;font-size:14px">${typeLabel} · ${duration} min</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Date &amp; time</td>
            <td style="padding:10px 12px;font-size:14px;font-weight:600">${dateStr} at ${timeStr}</td></tr>
        ${joinRow}
      </table>
      <p style="font-size:13px;color:#64748b">Please log in to Recroot AI to view the interview brief and submit feedback after the session.</p>
    `),
  );

  // To candidate
  await send(
    candidateEmail,
    `Your interview for ${jobTitle} has been scheduled`,
    wrap(`
      <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${candidateName.split(' ')[0]},</p>
      <h2 style="margin:0 0 16px;font-size:18px">Your interview is confirmed!</h2>
      <p style="color:#64748b;margin:0 0 20px;font-size:14px">
        We're pleased to invite you to interview for the <strong>${jobTitle}</strong> position.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Position</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${jobTitle}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Format</td>
            <td style="padding:10px 12px;font-size:14px">${typeLabel} · ${duration} min</td></tr>
        <tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Date &amp; time</td>
            <td style="padding:10px 12px;background:#f8fafc;font-size:14px;font-weight:600">${dateStr} at ${timeStr}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Interviewer</td>
            <td style="padding:10px 12px;font-size:14px">${interviewerName}</td></tr>
        ${joinRow}
      </table>
      <p style="font-size:13px;color:#64748b">Please be prepared to discuss your experience and skills relevant to the role. Good luck!</p>
    `),
  );
}


// ── Delay reminder templates ──────────────────────────────────────────────────

export interface GateReminderParams {
  gateType: string;
  runIntent: string;
  runId: string;
  ageHours: number;
  isEscalation: boolean;
  recipients: { name: string; email: string; role: string }[];
}

export async function sendGateReminderEmail(params: GateReminderParams) {
  const { gateType, runIntent, runId, ageHours, isEscalation, recipients } = params;
  if (recipients.length === 0) return;

  const gateLabel = gateType.replace(/_/g, ' ');
  const urgency = isEscalation ? '#dc2626' : '#d97706';
  const urgencyLabel = isEscalation ? '🚨 ESCALATION' : '⏰ Reminder';
  const ageLabel = ageHours >= 48 ? `${Math.floor(ageHours / 24)} days` : `${ageHours} hours`;

  const actionMap: Record<string, string> = {
    HIRING_DECISION: 'review and approve or reject the candidate shortlist',
    OFFER_SIGNOFF:   'review and sign off on the offer terms',
    COMPLIANCE_FLAG: 'review and resolve the compliance flag',
  };
  const actionText = actionMap[gateType] ?? 'action this item';

  const appUrl = process.env.APP_URL ?? 'http://localhost:3001';

  await Promise.all(recipients.map((r) =>
    send(
      r.email,
      `[${urgencyLabel}] ${gateLabel} awaiting your action — ${ageLabel} pending`,
      wrap(`
        <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${r.name},</p>
        <h2 style="margin:0 0 16px;font-size:18px;color:${urgency}">${urgencyLabel}: Action required</h2>
        <p style="color:#374151;margin:0 0 16px;font-size:14px">
          The following item has been waiting for your decision for <strong>${ageLabel}</strong>. Please ${actionText} to keep the hiring process moving.
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
          <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Gate type</td>
              <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600;color:${urgency}">${gateLabel}</td></tr>
          <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Hiring intent</td>
              <td style="padding:10px 12px;font-size:14px">${runIntent}</td></tr>
          <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Waiting</td>
              <td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:14px;font-weight:600;color:${urgency}">${ageLabel}</td></tr>
        </table>
        <a href="${appUrl}/hr-admin/orchestration/${runId}"
           style="display:inline-block;background:#4f46e5;color:white;padding:10px 20px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600">
          View &amp; Action →
        </a>
      `),
    ),
  ));
}

export interface InterviewFeedbackReminderParams {
  interviewerName: string;
  interviewerEmail: string;
  candidateName: string;
  jobTitle: string;
  scheduledAt: Date;
  hoursOverdue: number;
}

export async function sendInterviewFeedbackReminder(params: InterviewFeedbackReminderParams) {
  const { interviewerName, interviewerEmail, candidateName, jobTitle, scheduledAt, hoursOverdue } = params;
  const dateStr = scheduledAt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const timeStr = scheduledAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true });
  const overdueLabel = hoursOverdue >= 24
    ? `${Math.floor(hoursOverdue / 24)} day${Math.floor(hoursOverdue / 24) > 1 ? 's' : ''}`
    : `${Math.round(hoursOverdue)} hours`;

  await send(
    interviewerEmail,
    `[Reminder] Feedback pending for ${candidateName} — ${jobTitle}`,
    wrap(`
      <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${interviewerName},</p>
      <h2 style="margin:0 0 16px;font-size:18px">Interview feedback still needed</h2>
      <p style="color:#374151;margin:0 0 16px;font-size:14px">
        Your interview with <strong>${candidateName}</strong> was scheduled ${overdueLabel} ago and we haven't received your feedback yet.
        The hiring process is on hold until feedback is submitted.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Candidate</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${candidateName}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Role</td>
            <td style="padding:10px 12px;font-size:14px">${jobTitle}</td></tr>
        <tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Scheduled</td>
            <td style="padding:10px 12px;background:#f8fafc;font-size:14px">${dateStr} at ${timeStr}</td></tr>
        <tr><td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Overdue by</td>
            <td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:14px;font-weight:600;color:#d97706">${overdueLabel}</td></tr>
      </table>
      <p style="font-size:13px;color:#64748b">Please log in to Recroot AI and submit your interview feedback to unblock the process.</p>
    `),
  );
}

export interface InterviewDelayAlertParams {
  recipients: { name: string; email: string }[];
  candidateName: string;
  jobTitle: string;
  scheduledAt: Date;
  hoursOverdue: number;
  interviewerName?: string;
}

export async function sendInterviewDelayAlert(params: InterviewDelayAlertParams) {
  const { recipients, candidateName, jobTitle, scheduledAt, hoursOverdue, interviewerName } = params;
  if (recipients.length === 0) return;
  const dateStr = scheduledAt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const overdueLabel = hoursOverdue >= 24
    ? `${Math.floor(hoursOverdue / 24)} day${Math.floor(hoursOverdue / 24) > 1 ? 's' : ''}`
    : `${Math.round(hoursOverdue)} hours`;

  await Promise.all(recipients.map((r) =>
    send(
      r.email,
      `[Alert] Interview overdue — ${candidateName} for ${jobTitle}`,
      wrap(`
        <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${r.name},</p>
        <h2 style="margin:0 0 16px;font-size:18px;color:#d97706">Interview completion overdue</h2>
        <p style="color:#374151;margin:0 0 16px;font-size:14px">
          An interview was scheduled <strong>${overdueLabel} ago</strong> and no feedback has been received yet.
          ${interviewerName ? `The assigned interviewer is <strong>${interviewerName}</strong>.` : ''}
          Please follow up to keep the hiring pipeline on track.
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
          <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Candidate</td>
              <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${candidateName}</td></tr>
          <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Role</td>
              <td style="padding:10px 12px;font-size:14px">${jobTitle}</td></tr>
          <tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Scheduled</td>
              <td style="padding:10px 12px;background:#f8fafc;font-size:14px">${dateStr}</td></tr>
          ${interviewerName ? `<tr><td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Interviewer</td>
              <td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:14px">${interviewerName}</td></tr>` : ''}
        </table>
      `),
    ),
  ));
}

export interface OfferEmailParams {
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  baseSalary: number;
  currency: string;
  bonus?: number;
  equity?: number;
  expiresAt?: Date;
  offerLetterDocx: Buffer;
}

export async function sendOfferEmail(params: OfferEmailParams) {
  const { candidateName, candidateEmail, jobTitle, baseSalary, currency, bonus, equity, expiresAt, offerLetterDocx } = params;
  const fmt = (n: number) => `${currency} ${n.toLocaleString()}`;
  const expiryStr = expiresAt
    ? expiresAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  await send(
    candidateEmail,
    `Your offer for ${jobTitle} is ready`,
    wrap(`
      <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${candidateName.split(' ')[0]},</p>
      <h2 style="margin:0 0 16px;font-size:18px">Congratulations — you have a job offer!</h2>
      <p style="color:#374151;margin:0 0 16px;font-size:14px">
        We are delighted to extend an offer of employment for the <strong>${jobTitle}</strong> position.
        Please review the attached offer letter for full details.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Position</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${jobTitle}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Base salary</td>
            <td style="padding:10px 12px;font-size:14px;font-weight:600;color:#059669">${fmt(baseSalary)}</td></tr>
        ${bonus != null ? `<tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Bonus</td>
            <td style="padding:10px 12px;background:#f8fafc;font-size:14px">${fmt(bonus)}</td></tr>` : ''}
        ${equity != null ? `<tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Equity</td>
            <td style="padding:10px 12px;font-size:14px">${(equity * 100).toFixed(2)}%</td></tr>` : ''}
        ${expiryStr ? `<tr><td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Offer expires</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:14px;color:#d97706;font-weight:600">${expiryStr}</td></tr>` : ''}
      </table>
      <p style="font-size:13px;color:#64748b">Please review the attached offer letter carefully and respond before the expiry date. We look forward to welcoming you to the team!</p>
    `),
    [{
      filename: 'Offer-Letter.docx',
      content: offerLetterDocx,
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }],
  );
}

export interface RejectionEmailParams {
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  stage: 'SCREENING' | 'SHORTLIST' | 'INTERVIEW';
  personalizedMessage?: string;
  learningPlan?: { title: string; areas: string[]; resources: string[] };
}

const STAGE_OPENER: Record<RejectionEmailParams['stage'], string> = {
  SCREENING:  'After reviewing your application, we have decided not to move forward with your candidacy at this time.',
  SHORTLIST:  'Following the evaluation of all candidates, we have decided to move forward with other applicants whose profiles more closely match our current requirements.',
  INTERVIEW:  'After completing the interview process and careful consideration, we have decided not to proceed with your application on this occasion.',
};

export async function sendRejectionEmail(params: RejectionEmailParams) {
  const { candidateName, candidateEmail, jobTitle, stage, personalizedMessage, learningPlan } = params;
  const firstName = candidateName.split(' ')[0];
  const opener = personalizedMessage ?? STAGE_OPENER[stage];

  const learningPlanHtml = learningPlan ? `
    <div style="margin-top:24px;padding:16px 20px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px">
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#15803d">&#x1F4DA; ${learningPlan.title}</p>
      <p style="margin:0 0 10px;font-size:12px;color:#166534">Based on this process, here are some development areas that could strengthen future applications:</p>
      ${learningPlan.areas.length > 0 ? `
        <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#166534">Focus areas:</p>
        <ul style="margin:0 0 12px;padding-left:16px">
          ${learningPlan.areas.map((a) => `<li style="font-size:12px;color:#374151;margin-bottom:3px">${a}</li>`).join('')}
        </ul>` : ''}
      ${learningPlan.resources.length > 0 ? `
        <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#166534">Recommended resources:</p>
        <ul style="margin:0;padding-left:16px">
          ${learningPlan.resources.map((r) => `<li style="font-size:12px;color:#374151;margin-bottom:3px">${r}</li>`).join('')}
        </ul>` : ''}
    </div>` : '';

  await send(
    candidateEmail,
    `Update on your application — ${jobTitle}`,
    wrap(`
      <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${firstName},</p>
      <h2 style="margin:0 0 16px;font-size:18px">Thank you for your interest</h2>
      <p style="color:#374151;margin:0 0 16px;font-size:14px">
        Thank you for taking the time to apply for the <strong>${jobTitle}</strong> position and for your interest in joining our team.
      </p>
      <p style="color:#374151;margin:0 0 16px;font-size:14px">${opener}</p>
      <p style="color:#374151;margin:0 0 16px;font-size:14px">
        We recognise the effort you invested in this process and we appreciate your interest. We encourage you to apply for future opportunities that match your profile.
      </p>
      ${learningPlanHtml}
      <p style="color:#94a3b8;margin-top:24px;font-size:12px">We wish you every success in your search.</p>
    `),
  );
}

export interface WithdrawalEmailParams {
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  stage: string;
  reason: string;
  stakeholders: { name: string; email: string; role: string }[];
}

export async function sendWithdrawalNotifications(params: WithdrawalEmailParams) {
  const { candidateName, candidateEmail, jobTitle, stage, reason, stakeholders } = params;

  const stageLabel = stage.replace(/_/g, ' ');

  // 1. Confirmation to the candidate
  await send(
    candidateEmail,
    `Your application for ${jobTitle} has been withdrawn`,
    wrap(`
      <h2 style="margin:0 0 8px;font-size:18px">Application Withdrawn</h2>
      <p style="color:#64748b;margin:0 0 20px">We have received your withdrawal request.</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Position</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${jobTitle}</td></tr>
        <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Stage at withdrawal</td>
            <td style="padding:10px 12px;font-size:14px">${stageLabel}</td></tr>
        <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Reason provided</td>
            <td style="padding:10px 12px;background:#f8fafc;border-radius:0 0 8px 8px;font-size:14px;font-style:italic">${reason}</td></tr>
      </table>
      <p style="color:#64748b;font-size:14px">Thank you for your time, <strong>${candidateName}</strong>. We wish you all the best in your search.</p>
    `),
  );

  // 2. Notification to each stakeholder
  for (const s of stakeholders) {
    await send(
      s.email,
      `[Recroot AI] Candidate withdrawal — ${jobTitle}`,
      wrap(`
        <p style="color:#64748b;margin:0 0 4px;font-size:13px">Hi ${s.name},</p>
        <h2 style="margin:0 0 16px;font-size:18px">Candidate has withdrawn their application</h2>
        ${badge(s.role.replace(/_/g, ' '))}
        <table style="width:100%;border-collapse:collapse;margin:16px 0 20px">
          <tr><td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:13px;color:#64748b;font-weight:500">Candidate</td>
              <td style="padding:10px 12px;background:#f8fafc;border-radius:8px 8px 0 0;font-size:14px;font-weight:600">${candidateName}</td></tr>
          <tr><td style="padding:10px 12px;font-size:13px;color:#64748b;font-weight:500">Position</td>
              <td style="padding:10px 12px;font-size:14px">${jobTitle}</td></tr>
          <tr><td style="padding:10px 12px;background:#f8fafc;font-size:13px;color:#64748b;font-weight:500">Stage at withdrawal</td>
              <td style="padding:10px 12px;background:#f8fafc;font-size:14px">${stageLabel}</td></tr>
          <tr><td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:13px;color:#64748b;font-weight:500">Reason</td>
              <td style="padding:10px 12px;border-radius:0 0 8px 8px;font-size:14px;font-style:italic;color:#475569">"${reason}"</td></tr>
        </table>
        <p style="font-size:13px;color:#64748b">The application has been marked as <strong style="color:#dc2626">Withdrawn</strong> in Recroot AI. No further action is required.</p>
      `),
    );
  }
}
