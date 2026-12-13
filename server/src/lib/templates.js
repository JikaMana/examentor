import { clientUrl } from "../config.js";

const NAVY = "#081423";
const ORANGE = "#C15F3C";
const PAPER = "#F7F6F3";
const WHITE = "#FFFFFF";
const MUTED = "#647184";
const BORDER = "#E8E7E3";
const GREEN = "#287A59";
const AMBER = "#A9710F";
const RED = "#B3372F";

const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

const pct = (value) => (value == null ? "–" : `${value}%`);

const scoreColor = (value) =>
  value == null ? MUTED : value >= 70 ? GREEN : value >= 50 ? AMBER : RED;

const paragraph = (content, extra = "") =>
  `<p style="margin:0 0 18px;color:${MUTED};font-family:${FONT};font-size:15px;line-height:1.8;${extra}">${content}</p>`;

const heading = (content) =>
  `<h2 style="margin:30px 0 14px;color:${NAVY};font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700">${content}</h2>`;

const divider = () =>
  `<div style="height:1px;background:${BORDER};margin:26px 0;font-size:0;line-height:0">&nbsp;</div>`;

export function shell({ title, preheader = "", body }) {
  const safeTitle = esc(title);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${safeTitle}</title>
<style>
  body { margin:0 !important; padding:0 !important; background:${PAPER}; }
  table { border-collapse:collapse; }
  img { border:0; outline:none; text-decoration:none; }
  a { text-decoration:none; }
  @media only screen and (max-width:620px) {
    .email-outer { padding:16px 10px !important; }
    .email-card { border-radius:12px !important; }
    .email-content { padding:28px 22px !important; }
    .email-header { padding:22px !important; }
    .email-footer { padding:22px !important; }
    .email-title { font-size:25px !important; }
    .email-metric { font-size:38px !important; }
    .email-button { display:block !important; text-align:center !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${PAPER};font-family:${FONT};color:${NAVY}">
<div style="display:none;font-size:1px;color:${PAPER};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden">
${esc(preheader)} &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAPER}">
<tr>
<td align="center" class="email-outer" style="padding:42px 16px">

<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="email-card" style="width:100%;max-width:600px;background:${WHITE};border:1px solid ${BORDER};border-radius:16px;overflow:hidden">

<tr>
<td class="email-header" style="padding:25px 38px;background:${NAVY}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr>
<td>
<div style="font-family:${FONT};font-size:21px;font-weight:800;letter-spacing:-0.6px;color:${WHITE}">
Exa<span style="color:${ORANGE}">Mentor</span>
</div>
<div style="margin-top:5px;font-family:${FONT};font-size:11px;letter-spacing:1.1px;text-transform:uppercase;color:#C5CCD6">
Powered by Burhan Tutors
</div>
</td>
<td align="right" valign="middle">
<div style="width:34px;height:3px;background:${ORANGE};border-radius:4px"></div>
</td>
</tr>
</table>
</td>
</tr>

<tr>
<td class="email-content" style="padding:38px">
<h1 class="email-title" style="margin:0 0 22px;color:${NAVY};font-family:${FONT};font-size:29px;line-height:1.3;font-weight:750;letter-spacing:-0.7px">
${safeTitle}
</h1>
${body}
</td>
</tr>

<tr>
<td class="email-footer" style="padding:26px 38px;background:${PAPER};border-top:1px solid ${BORDER}">
<p style="margin:0 0 9px;font-family:${FONT};font-size:13px;font-weight:700;color:${NAVY}">
ExaMentor <span style="font-weight:400;color:${MUTED}">by Burhan Tutors</span>
</p>
<p style="margin:0 0 12px;font-family:${FONT};font-size:12px;line-height:1.7;color:${MUTED}">
Helping students learn, improve and achieve more.
</p>
<p style="margin:0;font-family:${FONT};font-size:11px;line-height:1.7;color:#8A929E">
This is an automated message from ExaMentor. If you believe you received it by mistake, you can safely ignore it.
</p>
</td>
</tr>

</table>

<p style="margin:18px 0 0;font-family:${FONT};font-size:11px;color:#9299A3;text-align:center">
© ${new Date().getFullYear()} Burhan Tutors. All rights reserved.
</p>

</td>
</tr>
</table>
</body>
</html>`;
}

export const button = (href, label) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 20px">
<tr>
<td align="center" bgcolor="${ORANGE}" style="border-radius:8px">
<a class="email-button" href="${esc(href)}" target="_blank" style="display:inline-block;padding:15px 25px;border-radius:8px;background:${ORANGE};color:${WHITE};font-family:${FONT};font-size:14px;font-weight:700;line-height:1.2">
${esc(label)}
</a>
</td>
</tr>
</table>
<p style="margin:0;color:${MUTED};font-family:${FONT};font-size:12px;line-height:1.7">
If the button does not work, copy this link into your browser:<br>
<a href="${esc(href)}" style="color:${ORANGE};word-break:break-all">${esc(href)}</a>
</p>`;

const metric = (value, label, color = NAVY) => `
<td align="center" valign="top" style="width:33.33%;padding:16px 8px;border:1px solid ${BORDER};border-radius:9px">
<div style="font-family:${FONT};font-size:22px;font-weight:800;color:${color}">${esc(value)}</div>
<div style="margin-top:6px;font-family:${FONT};font-size:11px;color:${MUTED}">${esc(label)}</div>
</td>`;

const tableRow = (label, value) => `
<tr>
<td style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;color:${MUTED}">${label}</td>
<td align="right" style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;font-weight:700;color:${NAVY}">${value}</td>
</tr>`;

export const inviteEmail = ({ name, link, who }) => ({
  subject: `Your ExaMentor account${who ? ` for ${who}` : ""}`,
  html: shell({
    title: `Welcome, ${esc(name)}`,
    preheader:
      "Your ExaMentor account is ready. Set your password to get started.",
    body: `
      ${paragraph(`An ExaMentor account has been created for you${who ? ` by <strong style="color:${NAVY}">${esc(who)}</strong>` : ""}. You're just one step away from accessing your dashboard.`)}
      ${button(link, "Create my password")}
      ${divider()}
      ${paragraph('<strong style="color:#081423">A quick note</strong><br>This invitation link is valid for 7 days. If you were not expecting this account, you can ignore this message.')}
    `,
  }),
  text: `Welcome, ${name}. Your ExaMentor account is ready. Create your password: ${link} (valid for 7 days).`,
});

export const resetEmail = ({ name, link }) => ({
  subject: "Reset your ExaMentor password",
  html: shell({
    title: "Reset your password",
    preheader: "Follow the secure link to choose a new password.",
    body: `
      ${paragraph(`Hello ${esc(name)},`)}
      ${paragraph("We received a request to reset your ExaMentor password. Use the button below to choose a new one.")}
      ${button(link, "Reset my password")}
      ${divider()}
      ${paragraph('<strong style="color:#081423">Security reminder</strong><br>This link expires in 1 hour. If you did not request a password reset, no action is needed. Your password will remain unchanged.')}
    `,
  }),
  text: `Hello ${name}. Reset your ExaMentor password using this link: ${link} (valid for 1 hour). If you did not request this, ignore this email.`,
});

export function weeklyReportEmail({ student, w, week, link }) {
  const rows = Object.entries(w.subjects)
    .map(
      ([subject, value]) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;color:${NAVY}">${esc(subject)}</td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;font-weight:700;color:${scoreColor(value.score)}">${pct(value.score)}</td>
      </tr>
    `,
    )
    .join("");

  const att = w.classes.filter((c) => c.state !== "upcoming");
  const attended = att.filter((c) => c.rec && c.rec.status !== "absent").length;

  const recs = w.recommendations.length
    ? `<ul style="padding-left:20px;margin:0;color:${MUTED};font-family:${FONT};font-size:13px;line-height:1.9">
        ${w.recommendations.map((r) => `<li style="margin-bottom:7px">${esc(r)}</li>`).join("")}
      </ul>`
    : paragraph("No specific recommendations for this week.");

  return {
    subject: `${student.name}: weekly report, week ${week} (${pct(w.score)})`,
    html: shell({
      title: `${esc(student.name)}'s weekly report`,
      preheader: `Your week ${week} learning progress and performance summary.`,
      body: `
        <p style="margin:0 0 6px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${MUTED}">Week ${week} performance</p>
        <div class="email-metric" style="margin:0;color:${scoreColor(w.score)};font-family:${FONT};font-size:50px;font-weight:800;letter-spacing:-2px">${pct(w.score)}</div>
        ${paragraph("Overall weekly score", "margin-top:3px;margin-bottom:25px;font-size:13px")}

        <table role="presentation" width="100%" cellpadding="0" cellspacing="8" style="margin-bottom:26px">
          <tr>
            ${metric(pct(w.att), "Attendance", scoreColor(w.att))}
            ${metric(pct(w.asg), "Assignments", scoreColor(w.asg))}
            ${metric(pct(w.cbt), "CBT tests", scoreColor(w.cbt))}
          </tr>
        </table>

        ${heading("Attendance overview")}
        ${paragraph(`${attended} of ${att.length} scheduled classes attended.`)}

        ${heading("Performance by subject")}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${rows || `<tr><td>${paragraph("No subject scores available.")}</td></tr>`}
        </table>

        ${heading("Recommendations")}
        ${recs}

        ${button(link, "View full weekly report")}
      `,
    }),
    text: `${student.name}: week ${week} score ${pct(w.score)}. Attendance: ${pct(w.att)}. Assignments: ${pct(w.asg)}. CBT: ${pct(w.cbt)}. Full report: ${link}`,
  };
}

export function monthlyReportEmail({ student, m, month, link }) {
  const arrow = (value) =>
    value == null
      ? ""
      : value > 0
        ? `<span style="color:${GREEN}">▲ +${value}</span>`
        : value < 0
          ? `<span style="color:${RED}">▼ ${value}</span>`
          : "—";

  const weeks = m.wk
    .map(
      (w, i) => `
    <td align="center" valign="top" style="padding:12px 5px;border:1px solid ${BORDER};border-radius:8px">
      <div style="font-family:${FONT};font-size:11px;color:${MUTED}">Week ${esc(w.week)}</div>
      <div style="margin:7px 0;font-family:${FONT};font-size:19px;font-weight:800;color:${scoreColor(w.score)}">${pct(w.score)}</div>
      <div style="font-family:${FONT};font-size:11px">${arrow(m.changes[i])}</div>
    </td>
  `,
    )
    .join("");

  const subj = m.subjectRows
    .map(
      (r) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;color:${NAVY}">${esc(r.subject)}</td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;font-weight:700;color:${scoreColor(r.monthScore)}">${pct(r.monthScore)} ${arrow(r.change)}</td>
    </tr>
  `,
    )
    .join("");

  const mock =
    m.mock && m.mock.first
      ? `
      ${heading("Full JAMB mock performance")}
      ${paragraph(`First mock: <strong style="color:${NAVY}">${m.mock.first.mock.overall}/400</strong>${m.mock.second ? ` &nbsp; Second mock: <strong style="color:${NAVY}">${m.mock.second.mock.overall}/400</strong> &nbsp; Change: <strong style="color:${NAVY}">${m.mock.change > 0 ? "+" : ""}${m.mock.change}</strong>` : ""}`)}
    `
      : "";

  const attn = m.needsAttention.length
    ? `
      ${heading("Areas needing attention")}
      <div style="padding:16px;background:#FFF8EE;border:1px solid #F0E3CC;border-radius:8px">
        ${paragraph(m.needsAttention.map(esc).join("<br>"), "margin:0;color:#805B22;font-size:13px")}
      </div>
    `
    : "";

  return {
    subject: `${student.name}: monthly report, month ${month}`,
    html: shell({
      title: `${esc(student.name)}'s monthly report`,
      preheader: `Month ${month} progress, subject performance and learning summary.`,
      body: `
        ${paragraph(`Here is the learning progress summary for month ${month}.`)}
        ${heading("Weekly performance")}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="6">
          <tr>${weeks}</tr>
        </table>

        ${heading("Monthly overview")}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${tableRow("Attendance rate", pct(m.attendanceRate))}
          ${tableRow("Assignment average", pct(m.assignmentAvg))}
          ${tableRow("CBT average", pct(m.cbtAvg))}
        </table>

        ${heading("Performance by subject")}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${subj || `<tr><td>${paragraph("No subject scores available.")}</td></tr>`}
        </table>

        ${mock}
        ${attn}
        ${button(link, "View full monthly report")}
      `,
    }),
    text: `${student.name}: month ${month} report. Attendance: ${pct(m.attendanceRate)}. Assignments: ${pct(m.assignmentAvg)}. CBT: ${pct(m.cbtAvg)}. Full report: ${link}`,
  };
}

export const reminderEmail = ({ name, items }) => ({
  subject: "Deadlines coming up on ExaMentor",
  html: shell({
    title: `Hello, ${esc(name)}`,
    preheader: "You have upcoming deadlines on ExaMentor.",
    body: `
      ${paragraph("A few upcoming deadlines are worth keeping on your radar. Here is what is due soon:")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${items
          .map(
            (i) => `
          <tr>
            <td style="padding:14px 0;border-bottom:1px solid ${BORDER}">
              <div style="font-family:${FONT};font-size:14px;font-weight:700;color:${NAVY}">${esc(i.label)}</div>
              <div style="margin-top:5px;font-family:${FONT};font-size:12px;color:${MUTED}">Due ${esc(i.when)}</div>
            </td>
          </tr>
        `,
          )
          .join("")}
      </table>
      ${button(`${clientUrl()}/student`, "Open my dashboard")}
    `,
  }),
  text: `Hello ${name}. Upcoming deadlines:\n${items.map((i) => `- ${i.label}, due ${i.when}`).join("\n")}\nOpen ExaMentor: ${clientUrl()}/student`,
});

export const attendanceReminderEmail = ({ name, items, firstNudge }) => ({
  subject: firstNudge
    ? "Please mark attendance"
    : "Attendance still not marked",
  html: shell({
    title: `Hello, ${esc(name)}`,
    preheader:
      "Some class attendance records are still waiting to be submitted.",
    body: `
      ${paragraph("Attendance records help parents stay informed about each class. The following classes have not been marked yet:")}
      <div style="padding:18px;background:${PAPER};border:1px solid ${BORDER};border-radius:8px">
        <ul style="padding-left:20px;margin:0;color:${NAVY};font-family:${FONT};font-size:14px;line-height:2">
          ${items.map((i) => `<li>${esc(i)}</li>`).join("")}
        </ul>
      </div>
      ${button(`${clientUrl()}/tutor`, "Mark attendance")}
    `,
  }),
  text: `Hello ${name}. Attendance is not marked for:\n${items.join("\n")}\nOpen: ${clientUrl()}/tutor`,
});

export const adminDigestEmail = ({ items }) => ({
  subject: `${items.length} class${items.length > 1 ? "es have" : " has"} no attendance`,
  html: shell({
    title: "Attendance overview",
    preheader: `${items.length} class${items.length === 1 ? "" : "es"} still need attendance records.`,
    body: `
      ${paragraph(`There ${items.length === 1 ? "is" : "are"} ${items.length} class${items.length === 1 ? "" : "es"} with attendance yet to be submitted.`)}
      <div style="padding:18px;background:${PAPER};border:1px solid ${BORDER};border-radius:8px">
        <ul style="padding-left:20px;margin:0;color:${NAVY};font-family:${FONT};font-size:14px;line-height:2">
          ${items.map((i) => `<li>${esc(i)}</li>`).join("")}
        </ul>
      </div>
      ${button(`${clientUrl()}/admin`, "Open admin overview")}
    `,
  }),
  text: `Attendance not submitted:\n${items.join("\n")}\nOpen admin overview: ${clientUrl()}/admin`,
});

const naira = (amount) => `₦${Number(amount || 0).toLocaleString("en-NG")}`;

export function tutorPayoutEmail({ period, tutors, total }) {
  const rows = tutors
    .map(
      (tutor) => `
        <tr>
          <td style="padding:12px 8px;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;color:${NAVY}">
            <strong>${esc(tutor.name)}</strong><br>
            ${esc(tutor.subject)} · ${tutor.paidStudents} paid students<br>
            ${esc(tutor.bankName || "Bank not provided")} · Account ${esc(tutor.accountNumber || "not provided")} · ${esc(tutor.accountName || "name not provided")}
          </td>
          <td align="right" style="padding:12px 8px;border-bottom:1px solid ${BORDER};font-family:${FONT};font-size:13px;font-weight:700;color:${NAVY}">${naira(tutor.tutorShare)}</td>
        </tr>`,
    )
    .join("");
  return {
    subject: `Tutor payout summary · ${period}`,
    html: shell({
      title: `Tutor payout summary · ${esc(period)}`,
      preheader: `Tutor payments for ${period}: ${naira(total)} total.`,
      body: `
        ${paragraph("This payout summary uses the latest tutor account details and counts students whose fees are marked Paid.")}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <thead><tr><th align="left">Tutor and account</th><th align="right">Pay</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr><td style="padding:14px 8px;font-weight:700">Total</td><td align="right" style="padding:14px 8px;font-weight:700">${naira(total)}</td></tr></tfoot>
        </table>`,
    }),
    text: `Tutor payout summary for ${period}\n${tutors
      .map(
        (tutor) =>
          `${tutor.name} · ${tutor.subject} · ${tutor.paidStudents} paid students · ${naira(tutor.tutorShare)} · ${tutor.bankName || "Bank not provided"} · ${tutor.accountNumber || "Account not provided"} · ${tutor.accountName || "Name not provided"}`,
      )
      .join("\n")}\nTotal: ${naira(total)}`,
  };
}

export function paymentRenewalEmail({ period, students, total }) {
  const rows = students
    .map(
      (student) =>
        `<tr><td style="padding:10px 8px;border-bottom:1px solid ${BORDER}">${esc(student.name)}</td><td style="padding:10px 8px;border-bottom:1px solid ${BORDER}">${esc(student.plan)}</td><td align="right" style="padding:10px 8px;border-bottom:1px solid ${BORDER};font-weight:700">${naira(student.monthlyFee)}</td></tr>`,
    )
    .join("");
  return {
    subject: `Student payment renewals · ${period}`,
    html: shell({
      title: `Student payment renewals · ${esc(period)}`,
      preheader: `Expected monthly student fees: ${naira(total)}.`,
      body: `
        ${paragraph(`Monthly payment renewals for ${esc(period)}. Amounts reflect each student's current plan and subjects.`)}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <thead><tr><th align="left">Student</th><th align="left">Plan</th><th align="right">Monthly fee</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr><td colspan="2" style="padding:14px 8px;font-weight:700">Total expected</td><td align="right" style="padding:14px 8px;font-weight:700">${naira(total)}</td></tr></tfoot>
        </table>`,
    }),
    text: `Payment renewals for ${period}\n${students
      .map(
        (student) =>
          `${student.name} · ${student.plan} · ${naira(student.monthlyFee)}`,
      )
      .join("\n")}\nTotal expected: ${naira(total)}`,
  };
}

export const unreadableEmail = ({ student, title }) => ({
  subject: `Result could not be read: ${student}`,
  html: shell({
    title: "CBT result needs review",
    preheader: "A student's uploaded result could not be read automatically.",
    body: `
      ${paragraph(`A CBT result uploaded by <strong style="color:${NAVY}">${esc(student)}</strong> could not be read automatically.`)}
      <div style="padding:18px;background:#FFF8EE;border:1px solid #F0E3CC;border-radius:8px">
        <p style="margin:0 0 6px;font-family:${FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#805B22;font-weight:700">Assessment</p>
        <p style="margin:0;font-family:${FONT};font-size:15px;font-weight:700;color:${NAVY}">${esc(title)}</p>
      </div>
      ${paragraph("The student has been asked to upload a clearer screenshot. You can review the submission and enter the result manually if necessary.")}
      ${button(`${clientUrl()}/admin/review`, "Review submitted result")}
    `,
  }),
  text: `${student}: screenshot for ${title} could not be read. Review the result: ${clientUrl()}/admin/review`,
});
