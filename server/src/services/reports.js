import { EmailLog } from '../models.js'
import { clientUrl } from '../config.js'
import { sendEmail } from '../lib/email.js'
import { weekInfo, monthInfo, monthsAvailable } from '../lib/scoring.js'
import { monthlyReportEmail, weeklyReportEmail } from '../lib/templates.js'
import { buildDataset } from './dataset.js'

const GRACE_AFTER_DEADLINE_MS = 48 * 36e5 // wait this long for grading before sending anyway
const MAX_ATTEMPTS = 5

const currentWeekIn = (db) => Math.max(0, ...db.classes.map((c) => c.week))

// Sends one report to the parent. `db` must contain the student.
export async function sendReport(db, kind, studentId, ref, { logId } = {}) {
  const student = db.students.find((s) => s.id === studentId)
  const parent = db.parents.find((p) => p.id === student.parentId)
  const now = new Date()
  const base = `${clientUrl()}/parent/reports?child=${studentId}&kind=${kind}&ref=${ref}`
  const mail = kind === 'weekly'
    ? weeklyReportEmail({ student, w: weekInfo(db, studentId, ref, now), week: ref, link: base })
    : monthlyReportEmail({ student, m: monthInfo(db, studentId, ref, now), month: ref, link: base })
  return sendEmail({ to: parent.email, ...mail, kind, studentId, ref, logId })
}

// Sends every report that has become ready and has not been sent yet.
export async function dispatchDueReports() {
  const db = await buildDataset({ role: 'admin' })
  const now = new Date()
  const logs = await EmailLog.find({ kind: { $in: ['weekly', 'monthly'] } })
  const key = (k, s, r) => `${k}|${s}|${r}`
  const done = new Set(logs.filter((l) => l.status !== 'failed' || l.attempts >= MAX_ATTEMPTS).map((l) => key(l.kind, l.studentId, l.ref)))
  const failed = new Map(logs.filter((l) => l.status === 'failed' && l.attempts < MAX_ATTEMPTS).map((l) => [key(l.kind, l.studentId, l.ref), String(l._id)]))
  let sent = 0

  for (const s of db.students.filter((x) => x.active)) {
    for (let w = 1; w <= currentWeekIn(db); w++) {
      const k = key('weekly', s.id, w)
      if (done.has(k)) continue
      const info = weekInfo(db, s.id, w, now)
      const settled = info.ready && (info.awaiting === 0 || now - info.lastDeadline > GRACE_AFTER_DEADLINE_MS)
      if (!settled) continue
      await sendReport(db, 'weekly', s.id, w, { logId: failed.get(k) })
      sent++
    }
    for (const m of monthsAvailable(db)) {
      const k = key('monthly', s.id, m)
      if (done.has(k)) continue
      const info = monthInfo(db, s.id, m, now)
      if (!info.ready || info.wk.every((x) => !x.classes.length)) continue
      await sendReport(db, 'monthly', s.id, m, { logId: failed.get(k) })
      sent++
    }
  }
  return sent
}
