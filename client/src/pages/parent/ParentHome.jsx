import { Link } from 'react-router-dom'
import { useStore } from '../../store'
import { useChild } from '../../components/useChild'
import { ChildPicker } from '../../components/ChildPicker'
import { Badge, Dial, Empty, PageHead, Panel, Pct } from '../../components/ui'
import { attLabel, weekInfo } from '../../lib/scoring'
import { fmtDate, fmtTime, isToday, until, weekLabel, weekOf } from '../../lib/dates'

export default function ParentHome() {
  const { db, now, user, isDemo } = useStore()
  const { kids, child, pick } = useChild()
  const week = weekOf(now, db.settings.programmeStart)
  const w = weekInfo(db, child.id, week, now)
  const today = db.classes.filter((c) => c.studentIds.includes(child.id) && isToday(c.start)).sort((a, b) => new Date(a.start) - new Date(b.start))

  let lastReady = null
  for (let i = week; i >= 1; i--) {
    const x = weekInfo(db, child.id, i, now)
    if (x.ready) { lastReady = x; break }
  }
  const attended = w.classes.filter((c) => c.rec && c.rec.status !== 'absent').length
  const held = w.classes.filter((c) => c.state !== 'upcoming').length
  const upcoming = [...w.assignments.filter((x) => x.status === 'open').map((x) => ({ t: x.a.deadline, l: `${x.a.subject} assignment due` })), ...w.tests.filter((t) => t.status === 'open').map((t) => ({ t: t.def.deadline, l: `${t.def.title} due` }))].sort((a, b) => new Date(a.t) - new Date(b.t))

  const statusFor = (cls) => {
    const rec = db.attendance[cls.id]?.marks?.[child.id]
    const end = new Date(cls.start).getTime() + cls.durationMin * 6e4
    if (rec) return <Badge tone={rec.status === 'full' ? 'good' : rec.status === 'part' ? 'mid' : 'low'}>{rec.status === 'full' ? 'Attended in full' : rec.status === 'part' ? `Attended part (${rec.part})` : 'Absent'}</Badge>
    if (end < now) return <Badge>Not marked yet</Badge>
    if (new Date(cls.start) <= now) return <Badge tone="navy">In progress</Badge>
    return <Badge>Starts {fmtTime(cls.start)}</Badge>
  }

  return (
    <>
      <PageHead title={`Hello, ${user.name.split(' ')[0]} ${user.name.split(' ').slice(-1)[0]}`} sub="Here is how your child is doing.">
        <ChildPicker kids={kids} child={child} pick={pick} />
      </PageHead>

      <div className="stack lg">
        <div className="hero" data-demo-tour="overview">
          <Dial value={w.score} label="This week so far" />
          <div className="stack" style={{ gap: 8 }}>
            <div>
              <h2>{child.name}</h2>
              <p className="muted">{child.plan} · {child.subjects.join(', ')}</p>
            </div>
            <p>
              {held === 0 ? 'No classes held yet this week.' : <>Attended <b className="num">{attended}</b> of <b className="num">{held}</b> classes held this week.</>}
            </p>
            <p className="muted small">The score updates as classes are marked and work is graded. The full report is sent when the week is complete.</p>
            <div className="row" style={{ marginTop: 4 }}>
              <Link className="btn" to={isDemo ? '/demo/reports' : '/parent/reports'}>Open reports</Link>
              {lastReady && <span className="muted small">Last report: {weekLabel(lastReady.week, week)}, {lastReady.score ?? '–'}%</span>}
            </div>
          </div>
        </div>

        <div className="cols">
          <Panel title="Today's classes" flush>
            {today.length === 0 ? <Empty title="No classes today">Attendance shows here after each class.</Empty> : (
              <div className="list">
                {today.map((c) => (
                  <div key={c.id} className="row between">
                    <div><b>{c.subject}</b><div className="muted small">{fmtTime(c.start)} · {c.topic}</div></div>
                    {statusFor(c)}
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Coming up" flush>
            {upcoming.length === 0 ? <Empty title="Nothing due">No open assignments or tests right now.</Empty> : (
              <div className="list">
                {upcoming.map((u, i) => (
                  <div key={i} className="row between"><span>{u.l}</span><span className="muted small">{fmtDate(u.t)} · {until(u.t, now)}</span></div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title={`This week so far`} flush>
          <div className="statrow" style={{ border: 0, borderRadius: 0 }}>
            <div className="stat"><b className="num">{w.att == null ? '–' : `${w.att}%`}</b><span>Class attendance</span></div>
            <div className="stat"><b className="num">{w.asg == null ? '–' : `${w.asg}%`}</b><span>Assignments</span></div>
            <div className="stat"><b className="num">{w.cbt == null ? '–' : `${w.cbt}%`}</b><span>Weekly CBT tests</span></div>
          </div>
        </Panel>
      </div>
    </>
  )
}
