import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useStore } from '../store'
import { Btn, Field } from '../components/ui'
import { AuthShell } from './AuthShell'

export default function ResetPassword() {
  const { token } = useParams()
  const { act } = useStore()
  const navigate = useNavigate()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    setBusy(true)
    try { await submitInner(e) } finally { setBusy(false) }
  }
  const submitInner = async (e) => {
    e?.preventDefault()
    setError('')
    if (pw.length < 8) return setError('Use at least 8 characters.')
    if (pw !== pw2) return setError('The two passwords do not match.')
    const r = await act.resetPassword(token, pw)
    if (!r.ok) setError(r.error)
    else navigate(`/${r.user.role}`, { replace: true })
  }
  return (
    <AuthShell headline="Choose a new password." text="Pick something you have not used before.">
      <form className="stack" onSubmit={submit}>
        <h2 style={{ fontSize: '1.7rem' }}>New password</h2>
        <Field label="Password" hint="At least 8 characters"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></Field>
        <Field label="Confirm password"><input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required /></Field>
        {error && <div className="error" role="alert">{error} {error.includes('not valid') && <Link to="/forgot">Ask for a new link</Link>}</div>}
        <Btn type="submit" busy={busy}>Save password</Btn>
      </form>
    </AuthShell>
  )
}
