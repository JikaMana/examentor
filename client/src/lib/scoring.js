import { monthOfWeek } from './dates'

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const pct = (n) => (n == null ? null : Math.round(n))

export const band = (score) => (score == null ? 'none' : score >= 70 ? 'good' : score >= 50 ? 'mid' : 'low')

export const attValue = (settings, rec) => {
  if (!rec) return null
  if (rec.status === 'full') return 100
  if (rec.status === 'absent') return 0
  return settings.partValues[rec.part] ?? 50
}

export const attLabel = (rec) =>
  !rec ? 'Not marked' : rec.status === 'full' ? 'Full' : rec.status === 'absent' ? 'Absent' : `Part (${rec.part})`

// Weighted mean over whichever components have data. With no CBT test taken this
// gives attendance and assignments only, split by their own weights (50/50 by default).
function combine(settings, att, asg, cbt) {
  const w = settings.weights
  const parts = [
    [att, w.attendance],
    [asg, w.assignments],
    [cbt, w.cbt],
  ].filter(([v, wt]) => v != null && wt > 0)
  const total = parts.reduce((a, [, wt]) => a + wt, 0)
  if (!total) return null
  return pct(parts.reduce((a, [v, wt]) => a + v * wt, 0) / total)
}

export function weekInfo(db, studentId, week, now = new Date()) {
  const st = db.students.find((s) => s.id === studentId)
  const settings = db.settings
  const matchesSubject = (studentSubject, dataSubject) =>
    studentSubject === dataSubject ||
    (st.plan === 'Full JAMB Package' &&
      studentSubject === 'Mathematics' &&
      dataSubject === 'Further Mathematics')

  const classes = db.classes
    .filter((c) => c.week === week && c.studentIds.includes(studentId))
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .map((cls) => {
      const rec = db.attendance[cls.id]?.marks?.[studentId] || null
      const end = new Date(new Date(cls.start).getTime() + cls.durationMin * 6e4)
      const state = rec ? 'marked' : end < now ? 'unmarked' : 'upcoming'
      return { cls, rec, state, value: rec ? attValue(settings, rec) : null, end }
    })

  const assignments = db.assignments
    .filter((a) => a.week === week && classes.some((c) => c.cls.id === a.classId))
    .map((a) => {
      const sub = db.submissions.find((s) => s.assignmentId === a.id && s.studentId === studentId) || null
      const passed = new Date(a.deadline) < now
      let status, acc = null
      if (sub && sub.score != null) {
        status = sub.late ? 'late' : 'graded'
        acc = (sub.score / sub.total) * 100
      } else if (sub) status = 'awaiting'
      else if (passed) {
        status = 'not_submitted'
        acc = 0
      } else status = 'open'
      return { a, sub, status, acc }
    })

  const tests = db.testDefs
    .filter((d) => d.week === week && st.subjects.includes(d.subject))
    .map((def) => {
      const result = db.tests.find((t) => t.defId === def.id && t.studentId === studentId && t.status !== 'unreadable') || null
      const unreadable = db.tests.find((t) => t.defId === def.id && t.studentId === studentId && t.status === 'unreadable') || null
      const passed = new Date(def.deadline) < now
      let status, acc = null
      if (result) {
        status = 'taken'
        acc = (result.score / result.questions) * 100
      } else if (passed) status = 'not_taken'
      else status = unreadable ? 'retry' : 'open'
      return { def, result, status, acc }
    })

  const mocks = db.mockDefs
    .filter((m) => m.week === week)
    .map((def) => ({
      def,
      result: db.tests.find((t) => t.defId === def.id && t.studentId === studentId && t.status !== 'unreadable') || null,
    }))

  const comp = (filter) => ({
    att: pct(avg(classes.filter((c) => filter(c.cls.subject) && c.value != null).map((c) => c.value))),
    asg: pct(avg(assignments.filter((x) => filter(x.a.subject) && x.acc != null).map((x) => x.acc))),
    cbt: pct(avg(tests.filter((t) => filter(t.def.subject) && t.acc != null).map((t) => t.acc))),
  })

  const all = comp(() => true)
  const score = combine(settings, all.att, all.asg, all.cbt)

  const subjects = {}
  st.subjects.forEach((s) => {
    const c = comp((x) => matchesSubject(s, x))
    subjects[s] = { ...c, score: combine(settings, c.att, c.asg, c.cbt) }
  })

  const deadlines = [
    ...classes.map((c) => c.end.getTime()),
    ...assignments.map((x) => new Date(x.a.deadline).getTime()),
    ...tests.map((t) => new Date(t.def.deadline).getTime()),
  ]
  const lastDeadline = deadlines.length ? new Date(Math.max(...deadlines)) : null
  const unmarked = classes.filter((c) => c.state === 'unmarked').length
  const awaiting = assignments.filter((x) => x.status === 'awaiting').length
  const hasActivity = classes.length > 0
  const ready = hasActivity && lastDeadline < now && unmarked === 0

  return {
    week, classes, assignments, tests, mocks, ...all, score, subjects,
    lastDeadline, unmarked, awaiting, ready,
    waitingFor: !hasActivity ? 'No classes this week' : lastDeadline >= now ? 'Deadlines still open' : unmarked ? `${unmarked} class${unmarked > 1 ? 'es' : ''} not marked` : null,
    recommendations: recommend(st, { score, subjects, ...all }, assignments, tests, classes),
    strengths: Object.entries(subjects).filter(([, v]) => v.score != null && v.score >= 75).map(([s]) => s),
    weak: Object.entries(subjects).filter(([, v]) => v.score != null && v.score < 60).sort((a, b) => a[1].score - b[1].score).map(([s]) => s),
  }
}

function recommend(st, info, assignments, tests, classes) {
  const out = []
  const weak = Object.entries(info.subjects).filter(([, v]) => v.score != null && v.score < 60).sort((a, b) => a[1].score - b[1].score)
  weak.forEach(([s, v]) => out.push(`${s} needs more attention (${v.score}% this week).`))
  if (info.att != null && info.att < 80) out.push(`Class attendance was ${info.att}%. Regular attendance helps every other score.`)
  const miss = assignments.filter((x) => x.status === 'not_submitted').length
  if (miss) out.push(`${miss} assignment${miss > 1 ? 's were' : ' was'} not submitted. A missed assignment counts as 0%.`)
  const open = tests.filter((t) => t.status === 'not_taken').length
  if (open) out.push(`${open} weekly CBT test${open > 1 ? 's were' : ' was'} not taken. Taking them is advised, and gives a clearer picture of exam readiness.`)
  if (info.score != null && info.score >= 80 && !out.length) out.push('A strong week. Keep the same routine.')
  if (!out.length && info.score != null) out.push('Steady week. Keep going and aim to take every weekly CBT test.')
  return out
}

export function monthInfo(db, studentId, month, now = new Date()) {
  const st = db.students.find((s) => s.id === studentId)
  const weeks = [1, 2, 3, 4].map((i) => (month - 1) * 4 + i)
  const wk = weeks.map((w) => weekInfo(db, studentId, w, now))

  const scored = wk.filter((w) => w.score != null)
  const best = scored.length ? scored.reduce((a, b) => (b.score > a.score ? b : a)) : null
  const worst = scored.length ? scored.reduce((a, b) => (b.score < a.score ? b : a)) : null
  const changes = wk.map((w, i) => {
    const prev = wk.slice(0, i).reverse().find((p) => p.score != null)
    return w.score != null && prev ? w.score - prev.score : null
  })

  const pool = (pick) => pct(avg(wk.flatMap(pick).filter((v) => v != null)))
  const attendanceRate = pool((w) => w.classes.map((c) => c.value))
  const assignmentAvg = pool((w) => w.assignments.map((x) => x.acc))
  const cbtAvg = pool((w) => w.tests.map((t) => t.acc))

  const subjectRows = st.subjects.map((s) => {
    const series = wk.map((w) => w.subjects[s]?.score ?? null)
    const have = series.filter((v) => v != null)
    const first = have[0] ?? null
    const last = have[have.length - 1] ?? null
    const monthScore = pct(avg(have))
    return { subject: s, series, monthScore, change: have.length > 1 ? last - first : null }
  })

  const mockDefs = db.mockDefs.filter((m) => weeks.includes(m.week)).sort((a, b) => a.week - b.week)
  const mockResults = mockDefs.map((def) => ({
    def,
    result: db.tests.find((t) => t.defId === def.id && t.studentId === studentId && t.status !== 'unreadable') || null,
  }))
  const taken = mockResults.filter((m) => m.result)
  const first = taken[0]?.result || null
  const second = taken.length > 1 ? taken[taken.length - 1].result : null
  const mock = taken.length
    ? {
        first, second,
        change: first && second ? second.mock.overall - first.mock.overall : null,
        subjectChanges: first && second ? Object.keys(second.mock.scores).map((s) => ({ subject: s, from: first.mock.scores[s], to: second.mock.scores[s], change: second.mock.scores[s] - (first.mock.scores[s] ?? 0) })) : null,
      }
    : null

  const needsAttention = subjectRows.filter((r) => r.monthScore != null && r.monthScore < 60).sort((a, b) => a.monthScore - b.monthScore).map((r) => r.subject)

  const lastMock = mockDefs[mockDefs.length - 1]
  const week4 = wk[3]
  const ready = week4.ready && (!lastMock || new Date(lastMock.deadline) < now)

  return {
    month, weeks, wk, best, worst, changes, attendanceRate, assignmentAvg, cbtAvg,
    subjectRows, mock, needsAttention, ready,
    waitingFor: ready ? null : !week4.ready ? `Week ${weeks[3]} is not complete` : 'Waiting for the second mock',
    score: pct(avg(scored.map((w) => w.score))),
  }
}

export const monthsAvailable = (db, now = new Date()) => {
  const last = Math.max(0, ...db.classes.map((c) => c.week))
  return Array.from({ length: monthOfWeek(last) }, (_, i) => i + 1)
}

