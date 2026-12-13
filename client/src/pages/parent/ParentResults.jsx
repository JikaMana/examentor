import { useState } from 'react'
import { useStore } from '../../store'
import { useChild } from '../../components/useChild'
import { ChildPicker } from '../../components/ChildPicker'
import { Badge, Empty, PageHead, Panel, WeekNav } from '../../components/ui'
import { weekInfo } from '../../lib/scoring'
import { fmtDateTime, weekLabel, weekOf, weekTitle } from '../../lib/dates'

export default function ParentResults() {
  const { db, now } = useStore()
  const { kids, child, pick } = useChild()
  const current = weekOf(now, db.settings.programmeStart)
  const [week, setWeek] = useState(current)
  const w = weekInfo(db, child.id, week, now)
  const mocks = db.tests.filter((t) => t.studentId === child.id && t.type === 'mock' && t.status !== 'unreadable').sort((a, b) => a.week - b.week)

  const asg = { graded: ['good', 'Graded'], late: ['mid', 'Late'], not_submitted: ['low', 'Not submitted'], awaiting: ['', 'Awaiting grading'], open: ['', 'Open'] }
  const tst = { taken: ['good', 'Taken'], not_taken: ['', 'Not taken'], open: ['', 'Open'], retry: ['mid', 'Re-upload needed'] }

  return (
    <>
      <PageHead title="Results" sub="Assignments, weekly tests and full mocks.">
        <ChildPicker kids={kids} child={child} pick={pick} />
        <WeekNav week={week} setWeek={setWeek} max={current} current={current} />
      </PageHead>
      <div className="stack lg" data-demo-tour="results">
        <Panel title="Assignments" flush>
          {w.assignments.length === 0 ? <Empty title="No assignments this week" /> : (
            <div className="tablewrap"><table>
              <thead><tr><th>Subject</th><th>Title</th><th>Due</th><th>Score</th><th>Status</th></tr></thead>
              <tbody>{w.assignments.map((x) => (
                <tr key={x.a.id}>
                  <td><b>{x.a.subject}</b></td><td>{x.a.title}</td><td className="small">{fmtDateTime(x.a.deadline)}</td>
                  <td className="num">{x.sub?.score != null ? `${x.sub.score}/${x.sub.total} (${Math.round(x.acc)}%)` : x.status === 'not_submitted' ? '0%' : '–'}</td>
                  <td><Badge tone={asg[x.status][0]}>{asg[x.status][1]}</Badge></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Weekly CBT tests" flush>
          {w.tests.length === 0 ? <Empty title="No tests this week" /> : (
            <div className="tablewrap"><table>
              <thead><tr><th>Test</th><th>Due</th><th>Score</th><th>Status</th></tr></thead>
              <tbody>{w.tests.map((t) => (
                <tr key={t.def.id}>
                  <td><b>{weekTitle(t.def.title, t.def.week, current)}</b></td><td className="small">{fmtDateTime(t.def.deadline)}</td>
                  <td className="num">{t.status === 'taken' ? `${t.result.score}/${t.result.questions} (${Math.round(t.acc)}%)` : '–'}</td>
                  <td><Badge tone={tst[t.status][0]}>{tst[t.status][1]}</Badge></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Full JAMB mocks" flush>
          {mocks.length === 0 ? <Empty title="No mock taken yet">Mocks are advised every two weeks.</Empty> : (
            <div className="tablewrap"><table>
              <thead><tr><th>Mock</th><th>Overall</th><th>By subject</th></tr></thead>
              <tbody>{mocks.map((m) => (
                <tr key={m.id}>
                  <td><b>{weekTitle(db.mockDefs.find((d) => d.id === m.defId)?.title || '', m.week, current)}</b><div className="muted small">{weekLabel(m.week, current)}</div></td>
                  <td className="num"><b>{m.mock.overall}</b>/400</td>
                  <td className="small">{Object.entries(m.mock.scores).map(([s, v]) => `${s} ${v}`).join(' · ')}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
      </div>
    </>
  )
}
