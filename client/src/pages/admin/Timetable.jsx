import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, Modal, PageHead, Panel, SubjectDot, WeekNav } from '../../components/ui'
import { fmtDate, fmtTime, toLocalInput, weekOf } from '../../lib/dates'

export default function Timetable() {
  const { db, now, act } = useStore()
  const current = weekOf(now, db.settings.programmeStart)
  const maxWeek = Math.max(current + 3, ...db.classes.map((c) => c.week))
  const [week, setWeek] = useState(current)
  const [edit, setEdit] = useState(null)
  const [adding, setAdding] = useState(false)
  const list = db.classes.filter((c) => c.week === week).sort((a, b) => new Date(a.start) - new Date(b.start))

  return (
    <>
      <PageHead title="Timetable" sub="Class times are temporary. Change any class, or every future class in the same slot.">
        <WeekNav week={week} setWeek={setWeek} max={maxWeek} current={current} />
        <button className="btn" onClick={() => setAdding(true)}>Add class</button>
      </PageHead>
      <Panel flush>
        {list.length === 0 ? <Empty title="No classes this week">{db.tutors.length === 0 ? 'Add a tutor first, then add classes.' : 'Use Add class to build the timetable. Repeat weekly to fill many weeks at once.'}</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th>When</th><th>Subject</th><th>Tutor</th><th>Students</th><th></th></tr></thead>
            <tbody>{list.map((c) => {
              const t = db.tutors.find((x) => x.id === c.tutorId)
              return (
                <tr key={c.id}>
                  <td><b>{fmtDate(c.start)}</b><div className="muted small">{fmtTime(c.start)} · {c.durationMin} min</div></td>
                  <td><b><SubjectDot subject={c.subject} />{c.subject}</b><div className="muted small">{c.topic}</div></td>
                  <td>{t?.name}</td>
                  <td className="num">{c.studentIds.length}</td>
                  <td className="right"><button className="btn sm ghost" onClick={() => setEdit(c)}>Edit</button></td>
                </tr>
              )
            })}</tbody>
          </table></div>
        )}
      </Panel>
      {edit && <EditModal cls={edit} onClose={() => setEdit(null)} />}
      {adding && <AddModal onClose={() => setAdding(false)} />}
    </>
  )
}

function EditModal({ cls, onClose }) {
  const { db, act } = useStore()
  const [start, setStart] = useState(toLocalInput(cls.start))
  const [tutorId, setTutorId] = useState(cls.tutorId)
  const [duration, setDuration] = useState(cls.durationMin)
  const [topic, setTopic] = useState(cls.topic)
  const [future, setFuture] = useState(false)
  const save = async () => { const r = await act.updateClass(cls.id, { start, tutorId, durationMin: +duration, topic }, future); if (r.ok) onClose() }
  return (
    <Modal title={`${cls.subject} class`} onClose={onClose} footer={<><Btn className="btn danger" onClick={async () => { if (confirm('Delete this class? Its attendance and assignments are removed too.')) { const r = await act.deleteClass(cls.id); if (r.ok) onClose() } }}>Delete class</Btn><Btn onClick={save}>Save changes</Btn></>}>
      <div className="stack">
        <Field label="Date and time"><input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <div className="form-grid">
          <Field label="Tutor"><select value={tutorId} onChange={(e) => setTutorId(e.target.value)}>{db.tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
          <Field label="Length (minutes)"><input type="number" min="15" step="15" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
        </div>
        <Field label="Topic"><input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} /></Field>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={future} onChange={(e) => setFuture(e.target.checked)} /> Apply the new day, time and tutor to every later class in this slot</label>
      </div>
    </Modal>
  )
}

function AddModal({ onClose }) {
  const { db, act } = useStore()
  const [subject, setSubject] = useState('English')
  const classSubjects = [...new Set([...db.settings.subjects, "Further Mathematics"])]
  const [slot, setSlot] = useState('class1')
  const tutorsFor = db.tutors.filter((t) => t.subjects.includes(subject))
  const [tutorId, setTutorId] = useState(tutorsFor[0]?.id || db.tutors[0]?.id || '')
  const [start, setStart] = useState(toLocalInput(new Date(Date.now() + 864e5)))
  const [duration, setDuration] = useState(90)
  const [repeat, setRepeat] = useState(1)
  const [topic, setTopic] = useState('')
  const changeSubject = (s) => { setSubject(s); const t = db.tutors.find((x) => x.subjects.includes(s)); if (t) setTutorId(t.id) }
  return (
    <Modal title="Add class" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn onClick={async () => { const r = await act.addClass({ subject, slot, tutorId, start, durationMin: +duration, repeatWeeks: +repeat, topic }); if (r.ok) onClose() }}>Add {repeat > 1 ? `${repeat} classes` : 'class'}</Btn></>}>
      <div className="stack">
        <div className="form-grid">
        <Field label="Subject"><select value={subject} onChange={(e) => changeSubject(e.target.value)}>{classSubjects.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Class slot"><select value={slot} onChange={(e) => setSlot(e.target.value)}><option value="class1">Class 1</option><option value="class2">Class 2</option></select></Field>
          <Field label="Tutor"><select value={tutorId} onChange={(e) => setTutorId(e.target.value)}>{db.tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        </div>
        <Field label="First class"><input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <div className="form-grid">
          <Field label="Length (minutes)"><input type="number" min="15" step="15" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
          <Field label="Repeat weekly for" hint="Number of weeks, including the first."><input type="number" min="1" max="12" value={repeat} onChange={(e) => setRepeat(e.target.value)} /></Field>
        </div>
        <Field label="Topic (optional)"><input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} /></Field>
        <p className="muted small">Students assigned to this subject and class slot are added automatically. Each slot is limited to 10 students.</p>
      </div>
    </Modal>
  )
}
