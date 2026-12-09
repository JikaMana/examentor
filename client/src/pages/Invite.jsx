import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useStore } from '../store'
import { api } from '../api'
import { Btn, Field, Skeleton } from '../components/ui'
import { AuthShell } from './AuthShell'

export default function Invite() {
  const { token } = useParams()
  const { act } = useStore()
  const navigate = useNavigate()
  const [info, setInfo] = useState(undefined)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { api('GET', `/auth/invite/${token}`).then(setInfo).catch(() => setInfo(null)) }, [token])

  const submit = async (e) => {
    setBusy(true)
    try { await submitInner(e) } finally { setBusy(false) }
  }
  const submitInner = async (e) => {
    e?.preventDefault()
    setError('')
    if (pw.length < 8) return setError('Use at least 8 characters.')
    if (pw !== pw2) return setError('The two passwords do not match.')
    const r = await act.acceptInvite(token, pw)
    if (!r.ok) setError(r.error)
    else navigate(`/${r.user.role}`, { replace: true })
  }

  return (
    <AuthShell headline="Create your ExaMentor account." text="Choose a password to open your dashboard.">
      {info === undefined ? <Skeleton h={120} /> : info === null ? (
        <>
          <h2>This invite link is not valid</h2>
          <p className="muted">It may already have been used, or it expired after 7 days. If you already set a password, sign in. Otherwise use "Forgot password" and we will send a new link.</p>
          <div className="row"><Link className="btn" to="/login">Sign in</Link><Link className="btn ghost" to="/forgot">Forgot password</Link></div>
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          <div>
            <h2 style={{ fontSize: '1.7rem' }}>Welcome, {info.name}</h2>
            <p className="muted" style={{ marginTop: 6 }}>Your account email is {info.email}.</p>
          </div>
          <Field label="Password" hint="At least 8 characters"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></Field>
          <Field label="Confirm password"><input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required /></Field>
          {error && <div className="error" role="alert">{error}</div>}
          <Btn type="submit" busy={busy}>Create account</Btn>
        </form>
      )}
    </AuthShell>
  )
}
