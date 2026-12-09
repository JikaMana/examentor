import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, PageHead, Panel, SubjectDot } from '../../components/ui'
import { resizeImage } from '../../lib/image'
import { fmtDateTime } from '../../lib/dates'

export default function UploadAssignment() {
  const { db, now, user, act } = useStore()
  const me = db.students.find((s) => s.id === user.refId)
  const mine = db.assignments
    .filter((a) => db.classes.find((c) => c.id === a.classId)?.studentIds.includes(me.id) && new Date(a.createdAt) <= now)
    .map((a) => ({ a, sub: db.submissions.find((s) => s.assignmentId === a.id && s.studentId === me.id) }))
    .sort((x, y) => new Date(y.a.deadline) - new Date(x.a.deadline))
  const uploadable = mine.filter((x) => !(x.sub && x.sub.score != null) && now - new Date(x.a.deadline) < 14 * 864e5)

  const [pick, setPick] = useState(uploadable.find((x) => new Date(x.a.deadline) > now)?.a.id || uploadable[0]?.a.id || '')
  const [photos, setPhotos] = useState([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')
  const chosen = uploadable.find((x) => x.a.id === pick)
  const late = chosen && new Date(chosen.a.deadline) < now

  const onFiles = async (e) => {
    setError('')
    setBusy(true)
    try {
      const out = []
      for (const f of Array.from(e.target.files)) out.push(await resizeImage(f))
      setPhotos((p) => [...p, ...out].slice(0, 6))
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
    e.target.value = ''
  }

  const submit = async () => {
    const r = await act.submitAssignment(pick, photos.map((p) => p.blob))
    if (r.ok) { setDone({ late }); setPhotos([]) }
  }

  return (
    <>
      <PageHead title="Upload assignment" sub="Solve it on paper, take a clear photo of each page, and upload before the deadline." />
      <div className="split wide">
        <Panel>
          {uploadable.length === 0 ? <Empty title="No assignment to upload">New assignments appear here after class.</Empty> : (
            <div className="stack">
              <Field label="Which assignment?">
                <select value={pick} onChange={(e) => { setPick(e.target.value); setDone(null) }}>
                  {uploadable.map((x) => <option key={x.a.id} value={x.a.id}>{x.a.subject}: {x.a.title}{x.sub ? ' (already uploaded)' : ''}</option>)}
                </select>
              </Field>
              {chosen && <p className="small">Deadline {fmtDateTime(chosen.a.deadline)}. {late ? <Badge tone="mid">Late. It will be marked late.</Badge> : <Badge>Open</Badge>}</p>}
              <div className="drop">
                <label className="btn dark" style={{ cursor: 'pointer' }}>
                  {photos.length ? 'Add another page' : 'Take or choose photos'}
                  <input type="file" accept="image/*" multiple onChange={onFiles} />
                </label>
                <p className="muted small" style={{ marginTop: 10 }}>Up to 6 photos. On a phone you can use the camera.</p>
              </div>
              {busy && <p className="muted">Preparing photos…</p>}
              {error && <div className="error" role="alert">{error}</div>}
              {photos.length > 0 && (
                <div className="thumbs">
                  {photos.map((p, i) => (
                    <div key={p.preview} style={{ position: 'relative' }}>
                      <img src={p.preview} alt={`Page ${i + 1}`} />
                      <button className="rm" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} aria-label={`Remove page ${i + 1}`}>×</button>
                    </div>
                  ))}
                </div>
              )}
              {done && <div className="okbox">{done.late ? 'Uploaded as late. Your tutor will grade it.' : 'Uploaded. Your tutor will grade it.'}</div>}
              <Btn disabled={!photos.length || !pick || busy} onClick={submit}>Submit {photos.length > 0 ? `${photos.length} photo${photos.length > 1 ? 's' : ''}` : ''}</Btn>
            </div>
          )}
        </Panel>
        <Panel title="My assignments" flush>
          {mine.length === 0 ? <Empty title="Nothing yet" /> : (
            <div className="list">
              {mine.slice(0, 12).map(({ a, sub }) => (
                <div key={a.id} className="row between">
                  <div><b><SubjectDot subject={a.subject} />{a.subject}</b><div className="muted small">{a.title}</div></div>
                  <div className="right">
                    {sub?.score != null ? <b className="num">{sub.score}/{sub.total}</b> : null}
                    <div>{sub ? (sub.score != null ? <Badge tone={sub.late ? 'mid' : 'good'}>{sub.late ? 'Graded, late' : 'Graded'}</Badge> : <Badge>{sub.late ? 'Uploaded late' : 'Awaiting grading'}</Badge>) : new Date(a.deadline) < now ? <Badge tone="low">Not submitted</Badge> : <Badge>Open</Badge>}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
