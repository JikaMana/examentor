import { useState } from 'react'
import { useStore } from '../../store'
import { Badge, Btn, Empty, Field, Modal, PageHead, Panel, SubjectChips, SubjectDot } from '../../components/ui'
import { InviteResult } from './Students'

export default function Tutors() {
  const { db, act } = useStore()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', email: '', subjects: [] })
  const [invite, setInvite] = useState(null)
  const taken = db.users.some((u) => u.email.toLowerCase() === f.email.trim().toLowerCase())
  const ok = f.name.trim() && f.email.trim() && !taken && f.subjects.length

  const add = async () => {
    const r = await act.addTutor(f)
    if (r.ok) { setOpen(false); setF({ name: '', email: '', subjects: [] }); setInvite({ title: `${r.data.tutor.name} added`, invites: [r.data.invite] }) }
  }
  const resend = async (u) => {
    const r = await act.resendInvite(u.id)
    if (r.ok) setInvite({ title: 'Invite sent', invites: [r.data] })
  }

  return (
    <>
      <PageHead title="Tutors" sub="Each tutor sees only their own students."><button className="btn" onClick={() => setOpen(true)}>Add tutor</button></PageHead>
      <Panel flush>
        {db.tutors.length === 0 ? <Empty title="No tutors yet">Add a tutor so classes can be assigned.</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th>Tutor</th><th>Subjects</th><th>Classes</th><th>Students</th><th>Account</th><th></th></tr></thead>
            <tbody>{db.tutors.map((t) => {
              const cls = db.classes.filter((c) => c.tutorId === t.id)
              const students = new Set(cls.flatMap((c) => c.studentIds))
              const u = db.users.find((x) => x.role === 'tutor' && x.refId === t.id)
              return (
                <tr key={t.id} style={t.active ? undefined : { opacity: 0.55 }}>
                  <td><b>{t.name}</b><div className="muted small">{t.email}</div></td>
                  <td className="small">{t.subjects.map((x) => <span key={x} className="subj"><SubjectDot subject={x} />{x}</span>)}</td>
                  <td className="num">{cls.length}</td><td className="num">{students.size}</td>
                  <td>{!t.active ? <Badge tone="low">Inactive</Badge> : u?.invited ? <Badge tone="mid">Invited</Badge> : <Badge tone="good">Active</Badge>}</td>
                  <td className="right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                    {u?.invited && <Btn className="btn sm ghost" onClick={() => resend(u)}>Resend invite</Btn>}
                    <Btn className="btn sm ghost" onClick={() => act.updateTutor(t.id, { active: !t.active })}>{t.active ? 'Deactivate' : 'Reactivate'}</Btn>
                  </div></td>
                </tr>
              )
            })}</tbody>
          </table></div>
        )}
      </Panel>
      {open && (
        <Modal title="Add tutor" onClose={() => setOpen(false)} footer={<><button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button><Btn disabled={!ok} onClick={add}>Add and send invite</Btn></>}>
          <div className="stack">
            <Field label="Name"><input type="text" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Email" hint={taken ? 'An account with this email already exists.' : undefined}><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Subjects they teach"><SubjectChips options={[...new Set([...db.settings.subjects, "Further Mathematics"])]} value={f.subjects} onChange={(v) => setF({ ...f, subjects: v })} /></Field>
          </div>
        </Modal>
      )}
      {invite && <InviteResult title={invite.title} intro="An invite email was sent." invites={invite.invites} onClose={() => setInvite(null)} />}
    </>
  )
}
