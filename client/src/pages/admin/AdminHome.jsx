import { Link } from 'react-router-dom'
import { useStore } from '../../store'
import { Badge, Empty, PageHead, Panel } from '../../components/ui'
import { weekInfo } from '../../lib/scoring'
import { fmtDateTime, weekOf } from '../../lib/dates'

export default function AdminHome() {
  const { db, now } = useStore()
  const week = weekOf(now, db.settings.programmeStart)
  const unmarked = db.classes.filter((c) => new Date(c.start).getTime() + c.durationMin * 6e4 < now && !db.attendance[c.id])
  const alerts = db.alerts.filter((a) => !a.resolved)
  const ungraded = db.submissions.filter((s) => s.score == null).length
  const atRisk = db.students.map((s) => ({ s, w: weekInfo(db, s.id, week, now) })).filter((x) => x.w.score != null && x.w.score < 50)

  return (
    <>
      <PageHead title="Overview" sub={`Week ${week} of the programme`} />
      <div className="stack lg">
        <div className="statrow">
          <div className="stat"><b className="num">{db.students.length}</b><span>Students</span></div>
          <div className="stat"><b className="num">{db.tutors.length}</b><span>Tutors</span></div>
          <div className="stat"><b className="num" style={{ color: unmarked.length ? 'var(--low)' : undefined }}>{unmarked.length}</b><span>Classes not marked</span></div>
          <div className="stat"><b className="num" style={{ color: alerts.length ? 'var(--low)' : undefined }}>{alerts.length}</b><span>Results to review</span></div>
          <div className="stat"><b className="num">{ungraded}</b><span>Uploads awaiting grades</span></div>
        </div>
        <div className="cols">
          <Panel title="Tutors who have not submitted attendance" flush>
            {unmarked.length === 0 ? <Empty title="All attendance is in" /> : (
              <div className="list">
                {unmarked.map((c) => {
                  const t = db.tutors.find((x) => x.id === c.tutorId)
                  return <div key={c.id} className="row between"><div><b>{t.name}</b><div className="muted small">{c.subject} · {fmtDateTime(c.start)}</div></div><Badge tone="low">Not marked</Badge></div>
                })}
              </div>
            )}
          </Panel>
          <Panel title="Results needing review" flush actions={<Link to="/admin/review" className="btn sm ghost">Open</Link>}>
            {alerts.length === 0 ? <Empty title="Nothing to review" /> : (
              <div className="list">
                {alerts.map((a) => <div key={a.id} className="row between"><div><b>{db.students.find((s) => s.id === a.studentId).name}</b><div className="muted small">Screenshot could not be read · {fmtDateTime(a.at)}</div></div><Badge tone="mid">Unreadable</Badge></div>)}
              </div>
            )}
          </Panel>
        </div>
        <Panel title={`Students below 50% in week ${week} so far`} flush>
          {atRisk.length === 0 ? <Empty title="No student is below 50%" /> : (
            <div className="list">{atRisk.map(({ s, w }) => <div key={s.id} className="row between"><b>{s.name}</b><Badge tone="low">{w.score}%</Badge></div>)}</div>
          )}
        </Panel>
      </div>
    </>
  )
}
