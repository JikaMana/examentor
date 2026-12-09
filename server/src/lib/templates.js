import { clientUrl } from '../config.js'

const NAVY = '#081423'
const ORANGE = '#c15f3c'
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export function shell({ title, preheader = '', body }) {
  const logo = `${clientUrl()}/logo-dark.png`
  return `<!doctype html><html><body style="margin:0;background:#f7f6f3;font-family:Segoe UI,Arial,sans-serif;color:${NAVY}">
<span style="display:none;opacity:0;height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e3e0d8">
<tr><td style="background:${NAVY};padding:20px 28px"><img src="${logo}" alt="Burhan Tutors" height="40" style="display:block;height:40px"></td></tr>
<tr><td style="padding:28px">${`<h1 style="margin:0 0 14px;font-size:22px">${esc(title)}</h1>`}${body}</td></tr>
<tr><td style="padding:18px 28px;background:#f7f6f3;color:#5b6574;font-size:12px">Sent by ExaMentor for Burhan Tutors. If this was not meant for you, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`
}

export const button = (href, label) => `<p style="margin:22px 0"><a href="${esc(href)}" style="background:${ORANGE};color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;display:inline-block">${esc(label)}</a></p><p style="font-size:12px;color:#5b6574">Or copy this link:<br>${esc(href)}</p>`

export const inviteEmail = ({ name, link, who }) => ({
  subject: `Your ExaMentor account${who ? ` for ${who}` : ''}`,
  html: shell({ title: `Welcome, ${name}`, preheader: 'Create your password to get started', body: `<p>Burhan Tutors has set up an ExaMentor account for you${who ? ` (${esc(who)})` : ''}. Choose a password to open your dashboard. The link works for 7 days.</p>${button(link, 'Create my password')}` }),
  text: `Welcome, ${name}. Create your ExaMentor password: ${link} (valid 7 days)`,
})

export const resetEmail = ({ name, link }) => ({
  subject: 'Reset your ExaMentor password',
  html: shell({ title: 'Reset your password', body: `<p>Hi ${esc(name)}, use the button below to choose a new password. The link works for 1 hour. If you did not ask for this, ignore this email.</p>${button(link, 'Choose a new password')}` }),
  text: `Reset your ExaMentor password: ${link} (valid 1 hour)`,
})

const scoreColor = (v) => (v == null ? '#5b6574' : v >= 70 ? '#2b7a58' : v >= 50 ? '#a9710f' : '#b3372f')
const pct = (v) => (v == null ? '–' : `${v}%`)

export function weeklyReportEmail({ student, w, week, link }) {
  const rows = Object.entries(w.subjects).map(([s, v]) => `<tr><td style="padding:8px 0;border-top:1px solid #e3e0d8">${esc(s)}</td><td align="right" style="padding:8px 0;border-top:1px solid #e3e0d8;color:${scoreColor(v.score)};font-weight:700">${pct(v.score)}</td></tr>`).join('')
  const att = w.classes.filter((c) => c.state !== 'upcoming')
  const attended = att.filter((c) => c.rec && c.rec.status !== 'absent').length
  const recs = w.recommendations.map((r) => `<li style="margin:4px 0">${esc(r)}</li>`).join('')
  return {
    subject: `${student.name}: weekly report, week ${week} (${pct(w.score)})`,
    html: shell({
      title: `${student.name}'s week ${week} report`, preheader: `Weekly score ${pct(w.score)}`,
      body: `<p style="font-size:44px;font-weight:800;margin:8px 0;color:${scoreColor(w.score)}">${pct(w.score)}</p><p style="margin:0 0 18px;color:#5b6574">Weekly score</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:18px"><tr><td>Class attendance</td><td align="right"><b>${pct(w.att)}</b> (${attended} of ${att.length} classes)</td></tr><tr><td>Assignments</td><td align="right"><b>${pct(w.asg)}</b></td></tr><tr><td>Weekly CBT tests</td><td align="right"><b>${pct(w.cbt)}</b></td></tr></table>
<h3 style="margin:18px 0 6px">By subject</h3><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}</table>
<h3 style="margin:18px 0 6px">Recommendations</h3><ul style="padding-left:18px;margin:0;font-size:14px">${recs}</ul>${button(link, 'Open the full report')}`,
    }),
    text: `${student.name}: week ${week} score ${pct(w.score)}. Full report: ${link}`,
  }
}

export function monthlyReportEmail({ student, m, month, link }) {
  const arrow = (v) => (v == null ? '' : v > 0 ? `<span style="color:#2b7a58">▲ +${v}</span>` : v < 0 ? `<span style="color:#b3372f">▼ ${v}</span>` : '•')
  const weeks = m.wk.map((w, i) => `<td align="center" style="padding:6px"><div style="font-size:12px;color:#5b6574">Week ${w.week}</div><div style="font-size:20px;font-weight:800;color:${scoreColor(w.score)}">${pct(w.score)}</div><div style="font-size:12px">${arrow(m.changes[i])}</div></td>`).join('')
  const subj = m.subjectRows.map((r) => `<tr><td style="padding:8px 0;border-top:1px solid #e3e0d8">${esc(r.subject)}</td><td align="right" style="padding:8px 0;border-top:1px solid #e3e0d8"><b>${pct(r.monthScore)}</b> ${arrow(r.change)}</td></tr>`).join('')
  const mock = m.mock && m.mock.first ? `<h3 style="margin:18px 0 6px">Full JAMB mocks</h3><p style="margin:0;font-size:14px">First: <b>${m.mock.first.mock.overall}/400</b>${m.mock.second ? ` · Second: <b>${m.mock.second.mock.overall}/400</b> · Change: <b>${m.mock.change > 0 ? '+' : ''}${m.mock.change}</b>` : ''}</p>` : ''
  const attn = m.needsAttention.length ? `<p style="font-size:14px"><b>Needs attention:</b> ${m.needsAttention.map(esc).join(', ')}</p>` : ''
  return {
    subject: `${student.name}: monthly report, month ${month}`,
    html: shell({
      title: `${student.name}'s month ${month} report`, preheader: 'Four weeks side by side, and how they changed',
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${weeks}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:14px 0"><tr><td>Attendance rate</td><td align="right"><b>${pct(m.attendanceRate)}</b></td></tr><tr><td>Assignment average</td><td align="right"><b>${pct(m.assignmentAvg)}</b></td></tr><tr><td>CBT average</td><td align="right"><b>${pct(m.cbtAvg)}</b></td></tr></table>
<h3 style="margin:18px 0 6px">Subject by subject</h3><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${subj}</table>${mock}${attn}${button(link, 'Open the full report')}`,
    }),
    text: `${student.name}: month ${month} report. Full report: ${link}`,
  }
}

export const reminderEmail = ({ name, items }) => ({
  subject: 'Deadlines coming up on ExaMentor',
  html: shell({ title: `Hi ${name}, something is due soon`, body: `<ul style="padding-left:18px">${items.map((i) => `<li style="margin:6px 0"><b>${esc(i.label)}</b>, due ${esc(i.when)}</li>`).join('')}</ul>${button(`${clientUrl()}/student`, 'Open ExaMentor')}` }),
  text: `Due soon:\n${items.map((i) => `- ${i.label}, due ${i.when}`).join('\n')}`,
})

export const attendanceReminderEmail = ({ name, items, firstNudge }) => ({
  subject: firstNudge ? 'Please mark attendance' : 'Attendance still not marked',
  html: shell({ title: `Hi ${name}, attendance is waiting`, body: `<p>Parents see attendance right after class. These classes are not marked yet:</p><ul style="padding-left:18px">${items.map((i) => `<li style="margin:6px 0">${esc(i)}</li>`).join('')}</ul>${button(`${clientUrl()}/tutor`, 'Mark attendance')}` }),
  text: `Not marked:\n${items.join('\n')}`,
})

export const adminDigestEmail = ({ items }) => ({
  subject: `${items.length} class${items.length > 1 ? 'es have' : ' has'} no attendance`,
  html: shell({ title: 'Attendance not submitted', body: `<ul style="padding-left:18px">${items.map((i) => `<li style="margin:6px 0">${esc(i)}</li>`).join('')}</ul>${button(`${clientUrl()}/admin`, 'Open admin overview')}` }),
  text: items.join('\n'),
})

export const unreadableEmail = ({ student, title }) => ({
  subject: `Result could not be read: ${student}`,
  html: shell({ title: 'A CBT screenshot could not be read', body: `<p><b>${esc(student)}</b> uploaded a screenshot for <b>${esc(title)}</b> but the numbers could not be read. The student was asked to upload a clearer one. You can open the screenshot and type the numbers in yourself.</p>${button(`${clientUrl()}/admin/review`, 'Review results')}` }),
  text: `${student}: screenshot for ${title} could not be read. Review: ${clientUrl()}/admin/review`,
})
