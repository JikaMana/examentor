import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, Modal, PageHead, Panel, WeekNav } from '../../components/ui'
import { fmtDateTime, toLocalInput, weekOf, weekStart, weekTitle } from '../../lib/dates'

export default function Deadlines() {
  const { db, now, act } = useStore()
  const current = weekOf(now, db.settings.programmeStart)
  const maxWeek = Math.max(current + 3, ...db.testDefs.map((d) => d.week))
  const [week, setWeek] = useState(current)
  const [addTest, setAddTest] = useState(false)
  const [addMock, setAddMock] = useState(false)
  const tests = db.testDefs.filter((d) => d.week === week)
  const mocks = db.mockDefs.filter((m) => m.week === week)
  const takenCount = (id) => db.tests.filter((t) => t.defId === id && t.status !== 'unreadable').length

  return (
    <>
      <PageHead title="Tests and mocks" sub="Set each weekly CBT test, its deadline, and the full mock dates. English has two weekly tests.">
        <WeekNav week={week} setWeek={setWeek} max={maxWeek} current={current} />
      </PageHead>
      <Panel title="Create many at once" className="no-print" style={{ marginBottom: 20 }}>
        <div className="row">
          <span className="muted small grow">Fill the programme in one go. Weekly tests get a deadline in the following week; mocks fall on every second Saturday. Existing ones are kept.</span>
          <Btn className="btn ghost" onClick={() => act.generateTests(1, Math.max(week + 3, 12)).then((r) => r.ok && alert(`${r.data.created} weekly tests created.`))}>Weekly tests, weeks 1 to {Math.max(week + 3, 12)}</Btn>
          <Btn className="btn ghost" onClick={() => act.generateMocks(1, Math.max(week + 3, 12)).then((r) => r.ok && alert(`${r.data.created} mocks created.`))}>Mocks, weeks 1 to {Math.max(week + 3, 12)}</Btn>
        </div>
      </Panel>
      <div className="stack lg">
        <Panel title="Weekly CBT tests" actions={<button className="btn sm" onClick={() => setAddTest(true)}>Add test</button>} flush>
          {tests.length === 0 ? <Empty title="No tests set for this week" /> : (
            <div className="tablewrap"><table>
              <thead><tr><th>Test</th><th>Deadline</th><th>Results in</th><th></th></tr></thead>
              <tbody>{tests.map((d) => (
                <tr key={d.id}>
                  <td><b>{weekTitle(d.title, d.week, current)}</b></td>
                  <td><input type="datetime-local" aria-label={`Deadline for ${d.title}`} style={{ minWidth: 210 }} value={toLocalInput(d.deadline)} onChange={(e) => e.target.value && act.updateTestDef(d.id, { deadline: new Date(e.target.value).toISOString() })} />{new Date(d.deadline) < now && <div className="muted small">Closed</div>}</td>
                  <td className="num">{takenCount(d.id)}</td>
                  <td className="right"><button className="btn sm danger" onClick={() => confirm('Remove this test and any results uploaded for it?') && act.deleteTestDef(d.id)}>Remove</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Full JAMB mocks" actions={<button className="btn sm" onClick={() => setAddMock(true)}>Schedule mock</button>} flush>
          {mocks.length === 0 ? <Empty title="No mock this week">Mocks are advised every two weeks.</Empty> : (
            <div className="tablewrap"><table>
              <thead><tr><th>Mock</th><th>Opens</th><th>Deadline</th><th>Results in</th></tr></thead>
              <tbody>{mocks.map((m) => (
                <tr key={m.id}>
                  <td><b>{m.title}</b></td>
                  <td><input type="datetime-local" aria-label={`Date for ${m.title}`} style={{ minWidth: 210 }} value={toLocalInput(m.date)} onChange={(e) => e.target.value && act.updateMockDef(m.id, { date: new Date(e.target.value).toISOString() })} /></td>
                  <td><input type="datetime-local" aria-label={`Deadline for ${m.title}`} style={{ minWidth: 210 }} value={toLocalInput(m.deadline)} onChange={(e) => e.target.value && act.updateMockDef(m.id, { deadline: new Date(e.target.value).toISOString() })} /></td>
                  <td className="num">{db.tests.filter((t) => t.defId === m.id && t.status !== 'unreadable').length}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
      </div>
      {addTest && <AddTest week={week} onClose={() => setAddTest(false)} />}
      {addMock && <AddMock week={week} onClose={() => setAddMock(false)} />}
    </>
  )
}

function AddTest({ week, onClose }) {
  const { db, act } = useStore()
  const [subject, setSubject] = useState('English')
  const base = new Date(weekStart(week + 1, db.settings.programmeStart))
  base.setDate(base.getDate() + 1)
  base.setHours(23, 59, 0, 0)
  const [deadline, setDeadline] = useState(toLocalInput(base))
  const n = db.testDefs.filter((d) => d.week === week && d.subject === subject).length
  const title = `Week ${week} ${subject} test${n ? ` ${n + 1}` : ''}`
  return (
    <Modal title="Add weekly test" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn onClick={async () => { const r = await act.addTestDef({ week, subject, title, deadline: new Date(deadline).toISOString() }); if (r.ok) onClose() }}>Add test</Btn></>}>
      <div className="stack">
        <Field label="Subject"><select value={subject} onChange={(e) => setSubject(e.target.value)}>{db.settings.subjects.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Deadline" hint="The deadline can fall in the next week. The report waits for it."><input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        <p className="small muted">This will be called “{title}”.</p>
      </div>
    </Modal>
  )
}

function AddMock({ week, onClose }) {
  const { db, act } = useStore()
  const d = new Date(weekStart(week, db.settings.programmeStart)); d.setDate(d.getDate() + 5); d.setHours(9, 0, 0, 0)
  const e = new Date(d); e.setDate(e.getDate() + 1); e.setHours(23, 59, 0, 0)
  const [date, setDate] = useState(toLocalInput(d))
  const [deadline, setDeadline] = useState(toLocalInput(e))
  const n = db.mockDefs.length + 1
  return (
    <Modal title="Schedule full mock" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn onClick={async () => { const r = await act.addMockDef({ week, title: `Full JAMB mock ${n}`, date: new Date(date).toISOString(), deadline: new Date(deadline).toISOString() }); if (r.ok) onClose() }}>Schedule mock</Btn></>}>
      <div className="stack">
        <Field label="Opens"><input type="datetime-local" value={date} onChange={(ev) => setDate(ev.target.value)} /></Field>
        <Field label="Deadline to upload the result"><input type="datetime-local" value={deadline} onChange={(ev) => setDeadline(ev.target.value)} /></Field>
      </div>
    </Modal>
  )
}
