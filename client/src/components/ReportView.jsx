import { weekInfo, monthInfo, attLabel } from '../lib/scoring'
import { fmtDate, fmtDateTime, fmtTime, weekLabel, weekOf, weekStart } from '../lib/dates'
import { Bar, Badge, Dial, Delta, Icon, Pct, ScoreBadge } from './ui'

const classBadge = (c) =>
  c.state === 'marked' ? <Badge tone={c.rec.status === 'full' ? 'good' : c.rec.status === 'part' ? 'mid' : 'low'}>{attLabel(c.rec)}</Badge> : c.state === 'unmarked' ? <Badge>Not marked</Badge> : <Badge>Upcoming</Badge>

const asgBadge = (x) =>
  ({ graded: <Badge tone="good">Graded</Badge>, late: <Badge tone="mid">Late</Badge>, not_submitted: <Badge tone="low">Not submitted</Badge>, awaiting: <Badge>Awaiting grading</Badge>, open: <Badge>Open</Badge> })[x.status]

const testBadge = (t) =>
  ({ taken: <Badge tone="good">Taken</Badge>, not_taken: <Badge>Not taken</Badge>, open: <Badge>Open</Badge>, retry: <Badge tone="mid">Re-upload needed</Badge> })[t.status]

function Head({ student, title, sub, email }) {
  return (
    <div className="rhead">
      <div>
        <div className="small" style={{ opacity: 0.7 }}>{title}</div>
        <h2 style={{ color: '#fff', fontSize: '1.6rem' }}>{student.name}</h2>
        <div className="small" style={{ opacity: 0.7, marginTop: 4 }}>{sub}</div>
        {email && <div className="small" style={{ opacity: 0.7 }}>{email}</div>}
      </div>
      <img src="/logo-dark.png" alt="Burhan Tutors" />
    </div>
  )
}

export function WeeklyReport({ db, studentId, week, now, emailedAt }) {
  const st = db.students.find((s) => s.id === studentId)
  const w = weekInfo(db, studentId, week, now)
  const start = weekStart(week, db.settings.programmeStart)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const subjectsWithData = Object.entries(w.subjects)

  return (
    <article className="report">
      <Head student={st} title="Weekly report" sub={`${weekLabel(week, weekOf(now, db.settings.programmeStart))} · ${fmtDate(start, { day: 'numeric', month: 'short' })} to ${fmtDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}`} email={emailedAt ? `Emailed ${fmtDateTime(emailedAt)}` : null} />
      <div className="rbody">
        <div className="row" style={{ gap: 28 }}>
          <Dial value={w.score} dark={false} label="weekly score" />
          <div className="grow stack" style={{ minWidth: 220 }}>
            <div className="stack" style={{ gap: 10 }}>
              {[['Class attendance', w.att, db.settings.weights.attendance], ['Assignments', w.asg, db.settings.weights.assignments], ['Weekly CBT tests', w.cbt, db.settings.weights.cbt]].map(([l, v, wt]) => (
                <div key={l} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 70px', gap: 12, alignItems: 'center' }}>
                  <span>{l} <span className="muted small">({wt}%)</span></span>
                  <Bar value={v} />
                  <span className="right"><Pct v={v} /></span>
                </div>
              ))}
            </div>
            {w.cbt == null && <p className="muted small">No CBT test was taken this week, so the score uses attendance and assignments only.</p>}
          </div>
        </div>

        <section>
          <h3>Score by subject</h3>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Subject</th><th>Attendance</th><th>Assignments</th><th>CBT</th><th style={{ width: 200 }}>Score</th></tr></thead>
              <tbody>
                {subjectsWithData.map(([s, v]) => (
                  <tr key={s}>
                    <td><b>{s}</b></td>
                    <td><Pct v={v.att} /></td><td><Pct v={v.asg} /></td><td><Pct v={v.cbt} /></td>
                    <td><div className="row" style={{ flexWrap: 'nowrap' }}><div className="grow"><Bar value={v.score} /></div><ScoreBadge v={v.score} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h3>Attendance by class</h3>
          {w.classes.length === 0 ? <p className="muted">No classes this week.</p> : (
            <div className="tablewrap"><table><tbody>
              {w.classes.map((c) => (
                <tr key={c.cls.id}>
                  <td><b>{c.cls.subject}</b><div className="muted small">{c.cls.topic}</div></td>
                  <td>{fmtDate(c.cls.start)}, {fmtTime(c.cls.start)}</td>
                  <td className="right">{classBadge(c)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </section>

        <section>
          <h3>Assignments</h3>
          {w.assignments.length === 0 ? <p className="muted">No assignments this week.</p> : (
            <div className="tablewrap"><table><tbody>
              {w.assignments.map((x) => (
                <tr key={x.a.id}>
                  <td><b>{x.a.subject}</b><div className="muted small">{x.a.title}</div></td>
                  <td>{x.status === 'graded' || x.status === 'late' ? <span className="num">{x.sub.score}/{x.sub.total} · {Math.round(x.acc)}%</span> : x.status === 'not_submitted' ? <span className="num">0%</span> : <span className="muted">Not counted yet</span>}</td>
                  <td className="right">{asgBadge(x)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </section>

        <section>
          <h3>Weekly CBT tests</h3>
          {w.tests.length === 0 ? <p className="muted">No tests set this week.</p> : (
            <div className="tablewrap"><table><tbody>
              {w.tests.map((t) => (
                <tr key={t.def.id}>
                  <td><b>{t.def.title}</b><div className="muted small">Due {fmtDateTime(t.def.deadline)}</div></td>
                  <td>{t.status === 'taken' ? <span className="num">{t.result.score}/{t.result.questions} · {Math.round(t.acc)}%</span> : t.status === 'not_taken' ? <span className="muted">Left out of the score</span> : ''}</td>
                  <td className="right">{testBadge(t)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
          {w.mocks.some((m) => m.result) && w.mocks.filter((m) => m.result).map((m) => (
            <p key={m.def.id} style={{ marginTop: 12 }}><b>{m.def.title}:</b> <span className="num">{m.result.mock.overall}/400</span> <span className="muted">({Object.entries(m.result.mock.scores).map(([s, v]) => `${s} ${v}`).join(', ')})</span></p>
          ))}
        </section>

        <section>
          <h3>Strengths and weak subjects</h3>
          <div className="row" style={{ alignItems: 'flex-start', gap: 32 }}>
            <div><div className="muted small">Strong</div>{w.strengths.length ? w.strengths.map((s) => <div key={s}><Badge tone="good">{s}</Badge></div>) : <span className="muted">None yet</span>}</div>
            <div><div className="muted small">Needs attention</div>{w.weak.length ? w.weak.map((s) => <div key={s}><Badge tone="low">{s}</Badge></div>) : <span className="muted">None</span>}</div>
          </div>
        </section>

        <section>
          <h3>Recommendations</h3>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {w.recommendations.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </section>
      </div>
    </article>
  )
}

export function MonthlyReport({ db, studentId, month, now, emailedAt }) {
  const st = db.students.find((s) => s.id === studentId)
  const m = monthInfo(db, studentId, month, now)
  const maxScore = 100

  return (
    <article className="report">
      <Head student={st} title="Monthly report" sub={`Month ${month} · weeks ${m.weeks[0]} to ${m.weeks[3]}`} email={emailedAt ? `Emailed ${fmtDateTime(emailedAt)}` : null} />
      <div className="rbody">
        <section>
          <h3>Weekly scores side by side</h3>
          <div className="spark" role="img" aria-label="Weekly scores for the month">
            {m.wk.map((w, i) => (
              <div className="col" key={w.week}>
                <b className="num">{w.score == null ? '–' : `${w.score}%`}</b>
                <div className={`b ${w.score == null ? 'none' : m.best?.week === w.week && m.best.week !== m.worst?.week ? 'best' : m.worst?.week === w.week && m.best.week !== m.worst?.week ? 'worst' : ''}`} style={{ height: `${((w.score ?? 0) / maxScore) * 100}%` }} />
                <span className="small muted">Week {w.week}</span>
                <span className="small">{m.changes[i] == null ? '' : m.changes[i] === 0 ? 'Same' : m.changes[i] > 0 ? `+${m.changes[i]}` : m.changes[i]}</span>
              </div>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            {m.best && m.worst && m.best.week !== m.worst.week ? `Best week: week ${m.best.week} (${m.best.score}%). Weakest week: week ${m.worst.week} (${m.worst.score}%).` : 'Not enough weeks to compare yet.'}
          </p>
        </section>

        <div className="statrow">
          <div className="stat"><b className="num">{m.attendanceRate == null ? '–' : `${m.attendanceRate}%`}</b><span>Attendance rate</span></div>
          <div className="stat"><b className="num">{m.assignmentAvg == null ? '–' : `${m.assignmentAvg}%`}</b><span>Assignment average</span></div>
          <div className="stat"><b className="num">{m.cbtAvg == null ? '–' : `${m.cbtAvg}%`}</b><span>CBT average</span></div>
        </div>

        <section>
          <h3>Subject by subject</h3>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Subject</th>{m.weeks.map((w) => <th key={w}>Wk {w}</th>)}<th>Month</th><th>Change</th></tr></thead>
              <tbody>
                {m.subjectRows.map((r) => (
                  <tr key={r.subject}>
                    <td><b>{r.subject}</b></td>
                    {r.series.map((v, i) => <td key={i} className="num">{v == null ? '–' : `${v}%`}</td>)}
                    <td><ScoreBadge v={r.monthScore} /></td>
                    <td><Delta v={r.change} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {m.mock && (
          <section>
            <h3>Full JAMB mocks</h3>
            <div className="statrow">
              <div className="stat"><b className="num">{m.mock.first.mock.overall}</b><span>First mock, out of 400</span></div>
              {m.mock.second ? (
                <>
                  <div className="stat"><b className="num">{m.mock.second.mock.overall}</b><span>Second mock, out of 400</span></div>
                  <div className="stat"><b className="num" style={{ color: m.mock.change >= 0 ? 'var(--good)' : 'var(--low)' }}>{m.mock.change > 0 ? '+' : ''}{m.mock.change}</b><span>Change between mocks</span></div>
                </>
              ) : <div className="stat"><span>The second mock was not taken this month.</span></div>}
            </div>
            {m.mock.subjectChanges && (
              <div className="tablewrap" style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>Subject</th><th>First</th><th>Second</th><th>Change</th></tr></thead>
                  <tbody>
                    {m.mock.subjectChanges.map((r) => (
                      <tr key={r.subject}><td><b>{r.subject}</b></td><td className="num">{r.from}</td><td className="num">{r.to}</td><td><Delta v={r.change} /></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <section>
          <h3>Subjects needing attention</h3>
          {m.needsAttention.length ? <div className="row">{m.needsAttention.map((s) => <Badge key={s} tone="low">{s}</Badge>)}</div> : <p className="muted">No subject is below 60% this month.</p>}
        </section>
      </div>
    </article>
  )
}

export const PrintButton = () => (
  <button className="btn ghost no-print" onClick={() => window.print()}><Icon name="print" /> Download PDF</button>
)
