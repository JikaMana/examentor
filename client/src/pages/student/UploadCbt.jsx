import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, PageHead, Panel } from '../../components/ui'
import { resizeImage } from '../../lib/image'
import { fmtDateTime, weekOf, weekTitle } from '../../lib/dates'

export default function UploadCbt() {
  const { db, now, user, act } = useStore()
  const me = db.students.find((s) => s.id === user.refId)
  const currentWeek = weekOf(now, db.settings.programmeStart)
  const hasResult = (defId) => db.tests.some((t) => t.studentId === me.id && t.defId === defId && t.status !== 'unreadable')
  const weeklyOpen = db.testDefs.filter((d) => me.subjects.includes(d.subject) && new Date(d.deadline) > now && !hasResult(d.id)).sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
  const mockOpen = me.subjects.length >= 4 ? db.mockDefs.filter((m) => new Date(m.deadline) > now && new Date(m.date) <= new Date(now.getTime() + 864e5) && !hasResult(m.id)) : []

  const [type, setType] = useState('weekly')
  const [defId, setDefId] = useState('')
  const options = type === 'weekly' ? weeklyOpen : mockOpen
  const selected = options.find((o) => o.id === defId) || options[0]

  const [photo, setPhoto] = useState(null)
  const [result, setResult] = useState(null)
  const reset = () => { setPhoto(null); setResult(null) }

  const onFile = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setResult(null)
    try { setPhoto(await resizeImage(f, 1800, 0.85)) } catch (err) { setResult({ error: err.message }) }
  }

  const read = async () => {
    setResult(null)
    const r = await act.uploadTest({ type, defId: selected.id, file: photo.blob })
    if (r.request) return // the error is already shown
    setResult(r)
  }

  const mine = db.tests.filter((t) => t.studentId === me.id).sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)).slice(0, 10)
  const titleOf = (t) => {
    if (t.type === 'mock') return db.mockDefs.find((m) => m.id === t.defId)?.title
    const definition = db.testDefs.find((d) => d.id === t.defId)
    return definition ? weekTitle(definition.title, definition.week, currentWeek) : ''
  }

  return (
    <>
      <PageHead title="Upload CBT result" sub="Take the test on MySchool CBT, then upload a screenshot of the result summary." />
      <div className="split wide">
        <Panel>
          <div className="stack">
            <div className="seg" role="group" aria-label="Test type" style={{ alignSelf: 'flex-start' }}>
              <button aria-pressed={type === 'weekly'} onClick={() => { setType('weekly'); reset() }}>Weekly test</button>
              <button aria-pressed={type === 'mock'} onClick={() => { setType('mock'); reset() }}>Full JAMB mock</button>
            </div>
            {options.length === 0 ? (
              <Empty title={type === 'weekly' ? 'No weekly test is open' : 'No mock is open'}>{type === 'weekly' ? 'Burhan Tutors sets each test and its deadline.' : 'The full mock opens on its scheduled day.'}</Empty>
            ) : (
              <>
                <Field label={type === 'weekly' ? 'Subject and test' : 'Mock'}>
                  <select value={selected?.id} onChange={(e) => { setDefId(e.target.value); reset() }}>
                    {options.map((o) => <option key={o.id} value={o.id}>{type === 'weekly' ? weekTitle(o.title, o.week, currentWeek) : o.title}</option>)}
                  </select>
                </Field>
                {selected && <p className="small muted">Due {fmtDateTime(selected.deadline)}</p>}
                <div className="drop">
                  <label className="btn dark" style={{ cursor: 'pointer' }}>
                    {photo ? 'Choose a different screenshot' : 'Choose screenshot'}
                    <input type="file" accept="image/*" onChange={onFile} />
                  </label>
                  <p className="muted small" style={{ marginTop: 10 }}>Show the whole result summary: your score and the number of questions{type === 'mock' ? ', with all four subject scores' : ''}.</p>
                </div>
                {photo && <img src={photo.preview} alt="Screenshot preview" className="shot" />}
                {!result?.ok && <Btn disabled={!photo} onClick={read}>Upload and read result</Btn>}
                {result?.error && <div className="error" role="alert">{result.error}</div>}
                {result && !result.ok && !result.error && (
                  <div className="error" role="alert">We could not read that screenshot. Upload a clearer one with the whole result summary in view. Burhan Tutors has been told and can enter the numbers for you.</div>
                )}
                {result?.ok && (
                  <div className="okbox">
                    <div>We read your result: <b className="num">{result.test.score}</b> correct out of <b className="num">{result.test.questions}</b> ({Math.round((result.test.score / result.test.questions) * 100)}%).</div>
                    {result.test.mock && <div style={{ marginTop: 6 }}>{Object.entries(result.test.mock.scores).map(([s, v]) => `${s} ${v}`).join(' · ')} · Overall <b className="num">{result.test.mock.overall}/400</b></div>}
                    <div className="small" style={{ marginTop: 6, fontWeight: 400 }}>If a number looks wrong, tell Burhan Tutors and they will correct it.</div>
                  </div>
                )}
              </>
            )}
          </div>
        </Panel>
        <Panel title="My uploads" flush>
          {mine.length === 0 ? <Empty title="No uploads yet" /> : (
            <div className="list">
              {mine.map((t) => (
                <div key={t.id} className="row between">
                  <div><b>{titleOf(t)}</b><div className="muted small">{fmtDateTime(t.uploadedAt)}</div></div>
                  {t.status === 'unreadable' ? <Badge tone="mid">Re-upload needed</Badge> : <span className="num"><b>{t.type === 'mock' ? `${t.mock?.overall}/400` : `${t.score}/${t.questions}`}</b> {t.status === 'corrected' && <Badge>Corrected</Badge>}</span>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
