import { useEffect, useState } from "react";
import { useStore } from "../../store";
import { Btn, Field, PageHead, Panel } from "../../components/ui";

const emptyProfile = {
  name: "",
  email: "",
  phone: "",
  bankName: "",
  accountNumber: "",
  accountName: "",
};
const naira = (amount) => `₦${Number(amount || 0).toLocaleString("en-NG")}`;

export default function TutorProfile() {
  const { db, user, act } = useStore();
  const tutor = db.tutors.find((item) => item.id === user.refId);
  const [form, setForm] = useState(emptyProfile);
  useEffect(() => {
    if (tutor) {
      setForm({
        name: tutor.name || "",
        email: tutor.email || "",
        phone: tutor.phone || "",
        bankName: tutor.bankName || "",
        accountNumber: tutor.accountNumber || "",
        accountName: tutor.accountName || "",
      });
    }
  }, [tutor]);
  const change = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const payRows = db.tutorPay || [];
  const monthlyPay = payRows.reduce((total, row) => total + row.tutorShare, 0);

  return (
    <>
      <PageHead title="My account and pay" sub="Keep your contact and bank details up to date." />
      <div className="stack lg">
        <Panel title={`Monthly pay · ${naira(monthlyPay)}`} flush>
          {payRows.length ? (
            <div className="tablewrap">
              <table>
                <thead><tr><th>Subject</th><th>Paid students</th><th>Standard fee</th><th>Ideal revenue</th><th>Your share (60%)</th></tr></thead>
                <tbody>{payRows.map((row) => (
                  <tr key={row.subject}><td><b>{row.subject}</b></td><td className="num">{row.paidStudents}</td><td className="num">{naira(row.standardFee)}</td><td className="num">{naira(row.idealRevenue)}</td><td className="num"><b>{naira(row.tutorShare)}</b></td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="muted">No paid students are enrolled in your classes this month.</p>}
        </Panel>
        <Panel title="Profile and bank account">
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              act.updateTutorProfile(form);
            }}>
            <div className="form-grid">
              <Field label="Name"><input value={form.name} onChange={change("name")} required /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={change("email")} required /></Field>
              <Field label="Phone"><input type="tel" value={form.phone} onChange={change("phone")} /></Field>
              <Field label="Bank name"><input value={form.bankName} onChange={change("bankName")} /></Field>
              <Field label="Account number"><input inputMode="numeric" value={form.accountNumber} onChange={change("accountNumber")} /></Field>
              <Field label="Account name"><input value={form.accountName} onChange={change("accountName")} /></Field>
            </div>
            <div><Btn type="submit">Save account details</Btn></div>
          </form>
        </Panel>
      </div>
    </>
  );
}
