import { useState } from 'react'
import { useStore } from '../../store'
import { Btn, Field, PageHead, Panel, Icon } from '../../components/ui'
import { toLocalInput, anchor, fmtDate } from '../../lib/dates'

export default function Settings() {
  const { db, act } = useStore()
  const s = db.settings
  const [w, setW] = useState({ ...s.weights })
  const [p, setP] = useState({ ...s.partValues })
  const [hrs, setHrs] = useState(s.assignmentDeadlineHours)
  const [start, setStart] = useState(toLocalInput(anchor(s.programmeStart)).slice(0, 10))
  const [subjects, setSubjects] = useState(s.subjects)
  const [subjectSchedules, setSubjectSchedules] = useState(() => {
    const stored = s.subjectSchedules || []
    return [...new Set([...s.subjects, "Further Mathematics", ...stored.map((item) => item.subject)])]
      .map((subject) => stored.find((item) => item.subject === subject) || { subject, class1: "", class2: "" })
  })
  const [newSubject, setNewSubject] = useState('')
  const total = +w.attendance + +w.assignments + +w.cbt
  const hasClasses = db.classes.length > 0

  const addSubject = () => {
    const v = newSubject.trim()
    if (v.length < 2 || subjects.some((x) => x.toLowerCase() === v.toLowerCase())) return
    setSubjects([...subjects, v])
    if (!subjectSchedules.some((item) => item.subject === v))
      setSubjectSchedules([...subjectSchedules, { subject: v, class1: "", class2: "" }])
    setNewSubject('')
  }
  const inUse = (sub) => db.students.some((x) => x.subjects.includes(sub)) || db.classes.some((c) => c.subject === sub)

  return (
    <>
      <PageHead title="Settings" sub="Starting values for the weekly score. Changes apply to every report straight away." />
      <div className="stack lg" style={{ maxWidth: 760 }}>
        <Panel title="Programme start">
          <div className="stack">
            <Field label="First Monday of week 1" hint={`Weeks run Monday to Sunday and are counted from here. Currently ${fmtDate(anchor(s.programmeStart), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`}>
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} style={{ maxWidth: 220 }} />
            </Field>
            {hasClasses && <p className="notice small">Classes already exist. Changing this moves every class into a new week number, so set it before building the timetable if you can. Test and mock weeks are not moved.</p>}
            <div><Btn className="btn" onClick={() => act.setSettings({ programmeStart: new Date(`${start}T12:00:00`).toISOString() })}>Save start date</Btn></div>
          </div>
        </Panel>
        <Panel title="Weekly score weights">
          <div className="stack">
            <div className="form-grid">
              <Field label="Class attendance (%)"><input type="number" min="0" max="100" value={w.attendance} onChange={(e) => setW({ ...w, attendance: e.target.value })} /></Field>
              <Field label="Assignments (%)"><input type="number" min="0" max="100" value={w.assignments} onChange={(e) => setW({ ...w, assignments: e.target.value })} /></Field>
              <Field label="Weekly CBT tests (%)"><input type="number" min="0" max="100" value={w.cbt} onChange={(e) => setW({ ...w, cbt: e.target.value })} /></Field>
            </div>
            <p className={total === 100 ? 'muted small' : 'error'}>{total === 100 ? 'Total is 100%. If a student takes no CBT test, attendance and assignments share the score in proportion to their weights.' : `The weights add up to ${total}%. They should add up to 100%.`}</p>
          </div>
        </Panel>
        <Panel title="Part attendance">
          <div className="stack">
            <div className="form-grid">
              {['1/3', '1/2', '2/3'].map((k) => <Field key={k} label={`Attended ${k} of class (%)`}><input type="number" min="0" max="100" value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></Field>)}
            </div>
            <p className="muted small">Full attendance counts as 100%. Absent counts as 0%.</p>
          </div>
        </Panel>
        <Panel title="Assignments">
          <Field label="Default deadline after class (hours)"><input type="number" min="1" value={hrs} onChange={(e) => setHrs(e.target.value)} style={{ maxWidth: 160 }} /></Field>
        </Panel>
        <Panel title="Default class schedules">
          <div className="stack">
            {subjectSchedules.map((schedule, index) => (
              <div className="stack" key={schedule.subject}>
                <b>{schedule.subject}</b>
                <div className="form-grid">
                  {["class1", "class2"].map((slot) => (
                    <Field key={slot} label={slot === "class1" ? "Class 1 time" : "Class 2 time"}>
                      <input
                        type="text"
                        value={schedule[slot]}
                        onChange={(event) =>
                          setSubjectSchedules((current) =>
                            current.map((item, i) =>
                              i === index ? { ...item, [slot]: event.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <Btn
                onClick={() => act.setSettings({ subjectSchedules })}
                disabled={JSON.stringify(subjectSchedules) === JSON.stringify(s.subjectSchedules || [])}>
                Save class schedules
              </Btn>
            </div>
          </div>
        </Panel>
        <div className="row"><Btn disabled={total !== 100} onClick={() => act.setSettings({ weights: { attendance: +w.attendance, assignments: +w.assignments, cbt: +w.cbt }, partValues: { '1/3': +p['1/3'], '1/2': +p['1/2'], '2/3': +p['2/3'] }, assignmentDeadlineHours: +hrs })}>Save scoring settings</Btn></div>
        <Panel title="Subjects offered">
          <div className="stack">
            <div className="chips">
              {subjects.map((x) => (
                <span key={x} className="chip" style={{ cursor: 'default', display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                  {x}
                  <button className="x" aria-label={`Remove ${x}`} disabled={inUse(x)} title={inUse(x) ? 'In use' : 'Remove'} onClick={() => setSubjects(subjects.filter((y) => y !== x))} style={{ padding: 0, opacity: inUse(x) ? 0.3 : 1 }}><Icon name="x" size={14} /></button>
                </span>
              ))}
            </div>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input type="text" placeholder="Add a subject" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSubject()} style={{ maxWidth: 260 }} />
              <button className="btn ghost" onClick={addSubject}>Add</button>
            </div>
            <div><Btn onClick={() => act.setSettings({ subjects })} disabled={JSON.stringify(subjects) === JSON.stringify(s.subjects)}>Save subjects</Btn></div>
          </div>
        </Panel>
        <Panel title="Reports and reminders">
          <div className="stack">
            <p className="muted small">The server checks every 15 minutes. It emails each report once its deadlines have passed, reminds students about deadlines, and reminds tutors about unmarked attendance. You can run the check now.</p>
            <div><Btn className="btn ghost" onClick={() => act.runJobs()}>Run the check now</Btn></div>
          </div>
        </Panel>
      </div>
    </>
  )
}
