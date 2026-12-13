import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useStore } from "../store";
import { Btn, Field, SubjectChips } from "../components/ui";
import { AuthShell } from "./AuthShell";

export default function StudentRegister() {
  const { act } = useStore();
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    parentName: "",
    parentEmail: "",
    parentPhone: "",
    subjects: [],
    plan: "Full JAMB Package",
  });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("GET", "/auth/registration-options")
      .then((data) => {
        setSubjects(data.subjects);
        setForm((current) => ({
          ...current,
          subjects: data.subjects.includes("English")
            ? ["English", ...data.subjects.filter((subject) => subject !== "English").slice(0, 3)]
            : data.subjects.slice(0, 4),
        }));
      })
      .catch((e) => setError(e.message));
  }, []);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = await act.registerStudentSelf(form);
    setBusy(false);
    if (result.ok) setSent(true);
    else setError(result.error);
  };

  return (
    <AuthShell
      className="auth-register"
      headline="Start your learning journey."
      text="Register your details and choose your JAMB subjects. An administrator will review your request before account setup.">
      {sent ? (
        <div className="stack">
          <div>
            <h2 style={{ fontSize: "1.7rem" }}>Registration received</h2>
            <p
              className="muted"
              style={{ marginTop: 8 }}>
              Your request is waiting for admin approval. You cannot sign in
              yet. We will email you when you can finish setting up your
              account.
            </p>
          </div>
          <Link
            className="btn"
            to="/login">
            Back to sign in
          </Link>
        </div>
      ) : (
        <>
          <div>
            <h2 style={{ fontSize: "1.7rem" }}>Student registration</h2>
            <p
              className="muted"
              style={{ marginTop: 6 }}>
              Your parent or guardian will receive progress reports.
            </p>
          </div>
          <form
            className="stack"
            onSubmit={submit}>
            <Field label="Your full name">
              <input
                type="text"
                value={form.name}
                onChange={set("name")}
                autoComplete="name"
                required
              />
            </Field>
            <Field
              label="Your email"
              hint="We will send your account setup link here after approval.">
              <input
                type="email"
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Your phone">
              <input
                type="tel"
                value={form.phone}
                onChange={set("phone")}
                autoComplete="tel"
              />
            </Field>
            <div className="form-grid">
              <Field label="Parent or guardian name">
                <input
                  type="text"
                  value={form.parentName}
                  onChange={set("parentName")}
                  required
                />
              </Field>
              <Field label="Parent or guardian phone">
                <input
                  type="tel"
                  value={form.parentPhone}
                  onChange={set("parentPhone")}
                  autoComplete="tel"
                />
              </Field>
            </div>
            <Field
              label="Parent or guardian email"
              hint="Weekly and monthly reports will be sent here.">
              <input
                type="email"
                value={form.parentEmail}
                onChange={set("parentEmail")}
                required
              />
            </Field>
            <Field
              label="Plan"
              hint={form.plan === "Full JAMB Package" ? "Includes English, three other subjects, and CBT activation." : "Custom plans are priced by subject count."}>
              <select value={form.plan} onChange={set("plan")}>
                <option>Full JAMB Package</option>
                <option>Custom</option>
              </select>
            </Field>
            <Field
              label="JAMB subjects"
              hint={form.plan === "Full JAMB Package" ? "Choose English and exactly three other subjects." : "Choose the subjects for your plan."}>
              {subjects.length ? (
                <SubjectChips
                  options={subjects}
                  value={form.subjects}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, subjects: value }))
                  }
                />
              ) : (
                <p className="muted small">Loading subjects…</p>
              )}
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
              busy={busy}
              disabled={!subjects.length || !form.subjects.length || (form.plan === "Full JAMB Package" && (form.subjects.length !== 4 || !form.subjects.includes("English")))}>
              Send registration request
            </Btn>
            <p className="small">
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </form>
        </>
      )}
    </AuthShell>
  );
}
