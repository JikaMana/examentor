import { useStore } from '../../store'
import { useChild } from '../../components/useChild'
import { ChildPicker } from '../../components/ChildPicker'
import { Badge, Empty, PageHead, Panel } from '../../components/ui'
import { attLabel, weekInfo } from '../../lib/scoring'
import { fmtDate, fmtTime, weekLabel, weekOf, weekStart } from '../../lib/dates'

export default function ParentAttendance() {
  const { db, now } = useStore()
  const { kids, child, pick } = useChild()
  const current = weekOf(now, db.settings.programmeStart)
  const weeks = Array.from({ length: current }, (_, i) => current - i)

  return (
    <>
      <PageHead title="Attendance" sub="Every class, with a summary for each week.">
        <ChildPicker kids={kids} child={child} pick={pick} />
      </PageHead>
      <div className="stack lg" data-demo-tour="attendance">
        {weeks.map((wk) => {
          const w = weekInfo(db, child.id, wk, now)
          const held = w.classes.filter((c) => c.state !== 'upcoming')
          const attended = held.filter((c) => c.rec && c.rec.status !== 'absent').length
          const parts = held.filter((c) => c.rec?.status === 'part').length
          return (
            <Panel key={wk} flush title={<span className={wk === current ? 'week-current' : ''}>{weekLabel(wk, current)}</span>} actions={<span className="muted small">{fmtDate(weekStart(wk, db.settings.programmeStart), { day: 'numeric', month: 'short' })}</span>}>
              <div className="row between" style={{ padding: '12px 20px', background: 'var(--paper)' }}>
                <span><b className="num">{attended}</b> of <b className="num">{held.length}</b> classes attended{parts ? ` (${parts} part)` : ''}</span>
                {w.att != null && <Badge tone={w.att >= 70 ? 'good' : w.att >= 50 ? 'mid' : 'low'}>{w.att}% attendance score</Badge>}
              </div>
              {w.classes.length === 0 ? <Empty title="No classes this week" /> : (
                <div className="tablewrap">
                  <table>
                    <tbody>
                      {w.classes.map((c) => (
                        <tr key={c.cls.id}>
                          <td><b>{c.cls.subject}</b><div className="muted small">{c.cls.topic}</div></td>
                          <td>{fmtDate(c.cls.start)}, {fmtTime(c.cls.start)}</td>
                          <td className="right">{c.state === 'marked' ? <Badge tone={c.rec.status === 'full' ? 'good' : c.rec.status === 'part' ? 'mid' : 'low'}>{attLabel(c.rec)}</Badge> : <Badge>{c.state === 'unmarked' ? 'Not marked yet' : 'Upcoming'}</Badge>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          )
        })}
      </div>
    </>
  )
}
