import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, Modal, PageHead, Panel, Photos, SubjectDot } from '../../components/ui'
import { fmtDate, fmtDateTime, fmtTime, toLocalInput } from '../../lib/dates'

export default function TutorAssignments() {
  const { db, now, user, act } = useStore()
  const me = db.tutors.find((t) => t.id === user.refId)
  const myClasses = db.classes.filter((c) => c.tutorId === me.id)
  const ids = myClasses.map((c) => c.id)
  const assignments = db.assignments.filter((a) => ids.includes(a.classId)).sort((a, b) => new Date(b.deadline) - new Date(a.deadline))
  const [creating, setCreating] = useState(false)
  const [grading, setGrading] = useState(null)

  const pendingGrades = (a) => db.submissions.filter((s) => s.assignmentId === a.id && s.score == null).length

  return (
    <>
      <PageHead title="Assignments" sub="Create assignments for your classes and grade what students upload.">
        <button className="btn" onClick={() => setCreating(true)}>New assignment</button>
      </PageHead>
      <Panel flush>
        {assignments.length === 0 ? <Empty title="No assignments yet">Create one after a class.</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th>Assignment</th><th>Deadline</th><th>Uploads</th><th>To grade</th><th></th></tr></thead>
            <tbody>{assignments.map((a) => {
              const c = db.classes.find((x) => x.id === a.classId)
              const subs = db.submissions.filter((s) => s.assignmentId === a.id)
              const pend = pendingGrades(a)
              return (
                <tr key={a.id}>
                  <td><b><SubjectDot subject={a.subject} />{a.subject}</b><div className="muted small">{a.title} · {fmtDate(c.start)}</div></td>
                  <td className="small">{fmtDateTime(a.deadline)}{new Date(a.deadline) > now && <div><Badge>Open</Badge></div>}</td>
                  <td className="num">{subs.length} of {c.studentIds.length}</td>
                  <td>{pend ? <Badge tone="mid">{pend}</Badge> : <span className="muted">–</span>}</td>
                  <td className="right"><button className="btn sm ghost" onClick={() => setGrading(a)}>Open</button></td>
                </tr>
              )
            })}</tbody>
          </table></div>
        )}
      </Panel>
      {creating && <CreateModal classes={myClasses.sort((a, b) => new Date(b.start) - new Date(a.start))} onClose={() => setCreating(false)} />}
      {grading && <GradeModal assignment={grading} onClose={() => setGrading(null)} />}
    </>
  )
}

function CreateModal({ classes, onClose }) {
  const { db, act } = useStore()
  const recent = classes.filter((c) => Math.abs(new Date(c.start) - Date.now()) < 10 * 864e5)
  const [classId, setClassId] = useState(recent[0]?.id || classes[0]?.id)
  const cls = classes.find((c) => c.id === classId)
  const defaultDl = cls ? toLocalInput(new Date(new Date(cls.start).getTime() + cls.durationMin * 6e4 + db.settings.assignmentDeadlineHours * 36e5)) : ''
  const [deadline, setDeadline] = useState(defaultDl)
  const [title, setTitle] = useState('')
  const pickClass = (id) => {
    setClassId(id)
    const c = classes.find((x) => x.id === id)
    setDeadline(toLocalInput(new Date(new Date(c.start).getTime() + c.durationMin * 6e4 + db.settings.assignmentDeadlineHours * 36e5)))
  }
  return (
    <Modal title="New assignment" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn disabled={!title.trim() || !deadline} onClick={async () => { const r = await act.createAssignment({ classId, title: title.trim(), deadline }); if (r.ok) onClose() }}>Create assignment</Btn></>}>
      <div className="stack">
        <Field label="Class">
          <select value={classId} onChange={(e) => pickClass(e.target.value)}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.subject} · {fmtDate(c.start)}, {fmtTime(c.start)}</option>)}
          </select>
        </Field>
        <Field label="Title"><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Quadratic equations, exercise 4" /></Field>
        <Field label="Deadline" hint={`Defaults to ${db.settings.assignmentDeadlineHours} hours after the class.`}><input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function GradeModal({ assignment, onClose }) {
  const { db, act, now } = useStore()
  const c = db.classes.find((x) => x.id === assignment.classId)
  const rows = c.studentIds.map((sid) => ({ st: db.students.find((s) => s.id === sid), sub: db.submissions.find((s) => s.assignmentId === assignment.id && s.studentId === sid) }))
  const [vals, setVals] = useState({})
  const get = (sub) => vals[sub.id] || { score: sub.score ?? '', total: sub.total ?? '' }
  const set = (sub, k, v) => setVals((x) => ({ ...x, [sub.id]: { ...get(sub), [k]: v } }))
  const valid = (v) => v.score !== '' && v.total !== '' && +v.total > 0 && +v.score >= 0 && +v.score <= +v.total

  return (
    <Modal title={`${assignment.subject}: ${assignment.title}`} onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 14 }}>Type the score and the total marks. Use any grading system, for example 5 out of 10 or 18 out of 20. Accuracy is the score divided by the total.</p>
      <div className="stack">
        {rows.map(({ st, sub }) => (
          <div key={st.id} style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <div className="row between">
              <b>{st.name}</b>
              {!sub ? (new Date(assignment.deadline) < now ? <Badge tone="low">Not submitted</Badge> : <Badge>Not uploaded yet</Badge>) : <Badge tone={sub.late ? 'mid' : 'good'}>{sub.late ? 'Uploaded late' : 'Uploaded'}</Badge>}
            </div>
            {sub && (
              <div className="stack" style={{ marginTop: 10, gap: 10 }}>
                <Photos photos={sub.photos} />
                <div className="row">
                  <input type="number" min="0" step="any" aria-label={`Score for ${st.name}`} placeholder="Score" style={{ width: 100 }} value={get(sub).score} onChange={(e) => set(sub, 'score', e.target.value)} />
                  <span>out of</span>
                  <input type="number" min="1" step="any" aria-label={`Total marks for ${st.name}`} placeholder="Total" style={{ width: 100 }} value={get(sub).total} onChange={(e) => set(sub, 'total', e.target.value)} />
                  <Btn className="btn sm" disabled={!valid(get(sub))} onClick={() => act.gradeSubmission(sub.id, +get(sub).score, +get(sub).total)}>{sub.score != null ? 'Update grade' : 'Save grade'}</Btn>
                  {sub.score != null && <span className="num muted small">{Math.round((sub.score / sub.total) * 100)}%</span>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}
