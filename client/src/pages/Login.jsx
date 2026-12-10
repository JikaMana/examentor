import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../store";
import { Btn, Field } from "../components/ui";
import { AuthShell } from "./AuthShell";

export default function Login() {
  const { act } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    setBusy(true);
    try {
      await submitInner(e);
    } finally {
      setBusy(false);
    }
  };
  const submitInner = async (e) => {
    e.preventDefault();
    setError("");
    const r = await act.login(email, password);
    if (!r.ok) setError(r.error);
  };

  return (
    <AuthShell
      headline="See how your child is really doing."
      text="Attendance after every class. A weekly report for every student. A monthly report that shows the improvement.">
      <div>
        <h2 style={{ fontSize: "1.7rem" }}>Sign in</h2>
        <p
          className="muted"
          style={{ marginTop: 6 }}>
          Use the email your invitation was sent to.
        </p>
      </div>
      <form
        className="stack"
        onSubmit={submit}>
        <Field label="Email">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>
        {error && (
          <div
            className="error"
            role="alert">
            {error}
          </div>
        )}
        <Btn
          type="submit"
          busy={busy}>
          Sign in
        </Btn>
        <Link
          to="/forgot"
          className="small">
          Forgot your password?
        </Link>
        <p className="small">
          New student? <Link to="/register">Register here</Link>
        </p>
      </form>
    </AuthShell>
  );
}
