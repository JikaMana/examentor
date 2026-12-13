import { Link } from 'react-router-dom'
import { useStore } from '../../store'
import { Badge, Dial, Empty, PageHead, Panel } from '../../components/ui'
import { weekInfo } from '../../lib/scoring'
import { fmtDate, fmtTime, isToday, until, weekOf, weekTitle } from '../../lib/dates'

export default function StudentHome() {
  const { db, now, user } = useStore()
  const me = db.students.find((s) => s.id === user.refId)
  const week = weekOf(now, db.settings.programmeStart)
  const w = weekInfo(db, me.id, week, now)
  const prev = week > 1 ? weekInfo(db, me.id, week - 1, now) : null
  const today = db.classes.filter((c) => c.studentIds.includes(me.id) && isToday(c.start)).sort((a, b) => new Date(a.start) - new Date(b.start))

  const todo = [
    ...[prev, w].filter(Boolean).flatMap((x) => x.assignments.filter((a) => a.status === 'open').map((a) => ({ key: a.a.id, t: a.a.deadline, label: `${a.a.subject}: ${a.a.title}`, kind: 'Assignment', to: '/student/assignment' }))),
    ...[prev, w].filter(Boolean).flatMap((x) => x.tests.filter((t) => t.status === 'open' || t.status === 'retry').map((t) => ({ key: t.def.id, t: t.def.deadline, label: weekTitle(t.def.title, t.def.week, week), kind: t.status === 'retry' ? 'Re-upload result' : 'Weekly CBT test', to: '/student/cbt' }))),
  ].sort((a, b) => new Date(a.t) - new Date(b.t))

  const mockNext = db.mockDefs.filter((m) => new Date(m.deadline) > now).sort((a, b) => new Date(a.date) - new Date(b.date))[0]

  return (
    <>
      <PageHead title={`Hi, ${me.name.split(' ')[0]}`} sub="Your deadlines and this week's progress." />
      <div className="stack lg">
        <div className="hero">
          <Dial value={w.score} label="This week so far" />
          <div className="stack" style={{ gap: 8 }}>
            <h2>Keep the week going</h2>
            <p className="muted">{todo.length ? `${todo.length} thing${todo.length > 1 ? 's' : ''} still open.` : 'Nothing is waiting for you.'}</p>
            <div className="row">
              <Link className="btn" to="/student/assignment">Upload assignment</Link>
              <Link className="btn ghost" style={{ color: '#fff', borderColor: '#2b4466' }} to="/student/cbt">Upload CBT result</Link>
            </div>
          </div>
        </div>

        <div className="cols">
          <Panel title="Deadlines coming up" flush>
            {todo.length === 0 ? <Empty title="All caught up">New assignments appear here after class.</Empty> : (
              <div className="list">
                {todo.map((x) => (
                  <Link key={x.key} to={x.to} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
                    <div className="row between">
                      <div><b>{x.label}</b><div className="muted small">{x.kind}</div></div>
                      <div className="right small"><div>{fmtDate(x.t)}, {fmtTime(x.t)}</div><Badge tone={new Date(x.t) - now < 864e5 ? 'low' : ''}>{until(x.t, now)}</Badge></div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Panel>
          <Panel title="Today's classes" flush>
            {today.length === 0 ? <Empty title="No classes today" /> : (
              <div className="list">
                {today.map((c) => {
                  const rec = db.attendance[c.id]?.marks?.[me.id]
                  return (
                    <div key={c.id} className="row between">
                      <div><b>{c.subject}</b><div className="muted small">{fmtTime(c.start)} · {c.topic}</div></div>
                      {rec ? <Badge tone={rec.status === 'full' ? 'good' : rec.status === 'part' ? 'mid' : 'low'}>{rec.status === 'full' ? 'Full' : rec.status === 'part' ? `Part (${rec.part})` : 'Absent'}</Badge> : <Badge>{new Date(c.start) > now ? 'Later' : 'Not marked'}</Badge>}
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>
        </div>
        {mockNext && <p className="muted small">Next full JAMB mock: {fmtDate(mockNext.date)}. Advised, not required.</p>}
      </div>
    </>
  )
}
