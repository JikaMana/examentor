import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { Btn, Field } from '../components/ui'
import { AuthShell } from './AuthShell'

export default function ForgotPassword() {
  const { act } = useStore()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    setBusy(true)
    try { await submitInner(e) } finally { setBusy(false) }
  }
  const submitInner = async (e) => {
    e?.preventDefault()
    setError('')
    const r = await act.forgot(email)
    if (r.ok) setSent(true)
    else setError(r.error)
  }
  return (
    <AuthShell headline="Forgot your password?" text="Enter your email and we will send you a link to choose a new one.">
      {sent ? (
        <>
          <h2>Check your email</h2>
          <p className="muted">If an account exists for {email}, a link is on its way. It works for one hour.</p>
          <Link className="btn" to="/login">Back to sign in</Link>
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          <h2 style={{ fontSize: '1.7rem' }}>Reset your password</h2>
          <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Field>
          {error && <div className="error" role="alert">{error}</div>}
          <Btn type="submit" busy={busy}>Send reset link</Btn>
          <Link to="/login" className="small">Back to sign in</Link>
        </form>
      )}
    </AuthShell>
  )
}
