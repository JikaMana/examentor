import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Bar, Empty, PageHead, Panel, ScoreBadge, WeekNav } from '../../components/ui'
import { attLabel, weekInfo } from '../../lib/scoring'
import { fmtDate, fmtTime, weekLabel, weekOf } from '../../lib/dates'

export default function Progress() {
  const { db, now, user } = useStore()
  const me = db.students.find((s) => s.id === user.refId)
  const current = weekOf(now, db.settings.programmeStart)
  const [week, setWeek] = useState(current)
  const w = weekInfo(db, me.id, week, now)
  const weeks = Array.from({ length: current }, (_, i) => i + 1)
  const all = weeks.map((x) => weekInfo(db, me.id, x, now))

  return (
    <>
      <PageHead title="My progress" sub="Your scores by subject, and your attendance.">
        <WeekNav week={week} setWeek={setWeek} max={current} current={current} />
      </PageHead>
      <div className="stack lg">
        <Panel title={<><span className={week === current ? 'week-current' : ''}>{weekLabel(week, current)}</span> by subject</>} flush>
          <div className="tablewrap"><table>
            <thead><tr><th>Subject</th><th>Attendance</th><th>Assignments</th><th>CBT</th><th style={{ width: 220 }}>Score</th></tr></thead>
            <tbody>{Object.entries(w.subjects).map(([s, v]) => (
              <tr key={s}>
                <td><b>{s}</b></td>
                <td className="num">{v.att == null ? '–' : `${v.att}%`}</td><td className="num">{v.asg == null ? '–' : `${v.asg}%`}</td><td className="num">{v.cbt == null ? '–' : `${v.cbt}%`}</td>
                <td><div className="row" style={{ flexWrap: 'nowrap' }}><div className="grow"><Bar value={v.score} /></div><ScoreBadge v={v.score} /></div></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Panel>

        <div className="cols">
          <Panel title="Week by week" flush>
            <div className="list">
              {all.slice().reverse().map((x) => (
                <div key={x.week} className="row" style={{ flexWrap: 'nowrap' }}>
                  <span className={x.week === current ? 'week-current' : ''} style={{ width: 64 }}>{weekLabel(x.week, current)}</span>
                  <div className="grow"><Bar value={x.score} /></div>
                  <span className="num" style={{ width: 44, textAlign: 'right' }}>{x.score == null ? '–' : `${x.score}%`}</span>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title={<>Attendance, <span className={week === current ? 'week-current' : ''}>{weekLabel(week, current).toLowerCase()}</span></>} flush>
            {w.classes.length === 0 ? <Empty title="No classes this week" /> : (
              <div className="list">
                {w.classes.map((c) => (
                  <div key={c.cls.id} className="row between">
                    <div><b>{c.cls.subject}</b><div className="muted small">{fmtDate(c.cls.start)}, {fmtTime(c.cls.start)}</div></div>
                    {c.state === 'marked' ? <Badge tone={c.rec.status === 'full' ? 'good' : c.rec.status === 'part' ? 'mid' : 'low'}>{attLabel(c.rec)}</Badge> : <Badge>{c.state === 'unmarked' ? 'Not marked' : 'Upcoming'}</Badge>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
