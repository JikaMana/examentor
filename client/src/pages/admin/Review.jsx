import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, Modal, PageHead, Panel, SecureImage } from '../../components/ui'
import { fileUrl } from '../../api'
import { fmtDateTime } from '../../lib/dates'

export default function Review() {
  const { db, act } = useStore()
  const [edit, setEdit] = useState(null)
  const alerts = db.alerts.filter((a) => !a.resolved)
  const recent = db.tests.filter((t) => t.status !== 'unreadable').sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)).slice(0, 40)
  const title = (t) => (t.type === 'mock' ? db.mockDefs.find((m) => m.id === t.defId)?.title : db.testDefs.find((d) => d.id === t.defId)?.title) || 'Test'
  const name = (id) => db.students.find((s) => s.id === id)?.name

  return (
    <>
      <PageHead title="Review results" sub="Open any uploaded screenshot and correct the numbers if they were read wrongly." />
      <div className="stack lg">
        <Panel title={`Could not be read (${alerts.length})`} flush>
          {alerts.length === 0 ? <Empty title="Nothing waiting">Unreadable screenshots appear here, and the student is asked to upload a clearer one.</Empty> : (
            <div className="list">
              {alerts.map((a) => {
                const t = db.tests.find((x) => x.id === a.testId)
                return (
                  <div key={a.id} className="row between">
                    <div><b>{name(a.studentId)}</b><div className="muted small">{t ? title(t) : ''} · {fmtDateTime(a.at)}</div></div>
                    <div className="row">
                      {t && <button className="btn sm" onClick={() => setEdit(t)}>Enter numbers</button>}
                      <Btn className="btn sm ghost" onClick={() => act.resolveAlert(a.id)}>Dismiss</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Panel>
        <Panel title="Recent uploads" flush>
          <div className="tablewrap"><table>
            <thead><tr><th>Student</th><th>Test</th><th>Result</th><th>Uploaded</th><th></th></tr></thead>
            <tbody>{recent.map((t) => (
              <tr key={t.id}>
                <td><b>{name(t.studentId)}</b></td>
                <td>{title(t)}</td>
                <td className="num">{t.type === 'mock' ? `${t.mock?.overall}/400` : `${t.score}/${t.questions}`} {t.status === 'corrected' && <Badge>Corrected</Badge>} {t.readBy && t.status === 'read' && <Badge>Read by {t.readBy === 'ai' ? 'AI' : 'OCR'}</Badge>}</td>
                <td className="small">{fmtDateTime(t.uploadedAt)}</td>
                <td className="right"><button className="btn sm ghost" onClick={() => setEdit(t)}>Open</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Panel>
      </div>
      {edit && <Correct test={edit} title={title(edit)} student={name(edit.studentId)} onClose={() => setEdit(null)} />}
    </>
  )
}

function Correct({ test, title, student, onClose }) {
  const { act } = useStore()
  const [questions, setQuestions] = useState(test.questions ?? '')
  const [score, setScore] = useState(test.score ?? '')
  const [mock, setMock] = useState(test.mock?.scores || null)
  const overall = mock ? Object.values(mock).reduce((a, b) => a + (+b || 0), 0) : null
  const ok = questions !== '' && score !== '' && +score <= +questions && +questions > 0

  return (
    <Modal title={`${student}: ${title}`} onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn disabled={!ok} onClick={async () => { const r = await act.correctTest(test.id, { questions: +questions, score: +score, ...(mock ? { mockScores: Object.fromEntries(Object.entries(mock).map(([k, v]) => [k, +v])) } : {}) }); if (r.ok) onClose() }}>Save numbers</Btn></>}>
      <div className="stack">
        {test.image ? <SecureImage id={test.image} alt="Uploaded result screenshot" className="shot" onClick={async () => window.open(await fileUrl(test.image), '_blank')} /> : <p className="muted small">No screenshot on file.</p>}
        <div className="form-grid">
          <Field label="Number of questions"><input type="number" min="1" value={questions} onChange={(e) => setQuestions(e.target.value)} /></Field>
          <Field label="Score (correct answers)"><input type="number" min="0" value={score} onChange={(e) => setScore(e.target.value)} /></Field>
        </div>
        {mock && (
          <>
            <div className="form-grid">
              {Object.keys(mock).map((s) => <Field key={s} label={`${s} (out of 100)`}><input type="number" min="0" max="100" value={mock[s]} onChange={(e) => setMock({ ...mock, [s]: e.target.value })} /></Field>)}
            </div>
            <p>Overall: <b className="num">{overall}/400</b></p>
          </>
        )}
      </div>
    </Modal>
  )
}
