import { useCallback, useEffect, useState } from "react";
import { api, downloadApiFile } from "../../api";
import { useStore } from "../../store";
import { Badge, Btn, Empty, PageHead, Panel } from "../../components/ui";

const currentPeriod = () => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}`;
};
const naira = (amount) => `₦${Number(amount || 0).toLocaleString("en-NG")}`;

export default function Database() {
  const { act } = useStore();
  const [period, setPeriod] = useState(currentPeriod);
  const [data, setData] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api("GET", `/admin/database?period=${encodeURIComponent(period)}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  const students = (data?.students || []).filter((student) =>
    `${student.name} ${student.email} ${student.parentName}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const download = async () => {
    setExporting(true);
    setError("");
    try {
      await downloadApiFile(
        `/admin/database/export.xlsx?period=${encodeURIComponent(period)}`,
        `examentor-finance-${period}.xlsx`,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  };
  const changePayment = async (student) => {
    const status = student.feeStatus === "paid" ? "unpaid" : "paid";
    const result = await act.setStudentPayment(student.id, period, status);
    if (result.ok) await load();
  };

  return (
    <>
      <PageHead
        title="Student and tutor database"
        sub="Monthly fees, tutor pay, class capacity and current contact details.">
        <div className="row">
          <label className="small">
            Billing month
            <input
              type="month"
              value={period}
              onChange={(event) => event.target.value && setPeriod(event.target.value)}
              style={{ display: "block", marginTop: 4 }}
            />
          </label>
          <Btn busy={exporting} onClick={download}>Download Excel</Btn>
        </div>
      </PageHead>
      {error && <div className="error" role="alert">{error}</div>}
      {data && (
        <div className="stack lg">
          <div className="statrow">
            <div className="stat"><b className="num">{naira(data.summary.totalFeesExpected)}</b><span>Fees expected</span></div>
            <div className="stat"><b className="num">{naira(data.summary.totalFeesReceived)}</b><span>Fees received</span></div>
            <div className="stat"><b className="num">{naira(data.summary.totalTutorPay)}</b><span>Tutor pay</span></div>
            <div className="stat"><b className="num">{naira(data.summary.balanceForBurhanTutors)}</b><span>Burhan Tutors balance</span></div>
          </div>

          <Panel
            title={`Students · ${students.length}`}
            flush
            actions={
              <input
                type="search"
                aria-label="Search students"
                placeholder="Search students"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                style={{ width: 200, minHeight: 36 }}
              />
            }>
            {loading ? <p className="muted">Loading current database…</p> : students.length === 0 ? <Empty title="No students found" /> : (
              <div className="tablewrap">
                <table>
                  <thead><tr><th>Student</th><th>Parent / report contact</th><th>Plan and subjects</th><th>Monthly fee</th><th>Fee status</th><th>CBT activation</th><th>Status</th></tr></thead>
                  <tbody>{students.map((student) => (
                    <tr key={student.id}>
                      <td><b>{student.name}</b><div className="muted small">{student.email}</div><div className="muted small">{student.phone}</div></td>
                      <td>{student.parentName}<div className="muted small">{student.parentEmail}</div><div className="muted small">{student.parentPhone}</div></td>
                      <td><Badge>{student.plan}</Badge><div className="muted small">{student.subjects}</div></td>
                      <td className="num">{naira(student.monthlyFee)}</td>
                      <td><button className={`btn sm ${student.feeStatus === "paid" ? "ghost" : ""}`} onClick={() => changePayment(student)}>{student.feeStatus === "paid" ? "Paid · mark unpaid" : "Unpaid · mark paid"}</button></td>
                      <td>{student.activation}</td>
                      <td>{student.status}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Tutors and monthly pay" flush>
            {data.tutors.length === 0 ? <Empty title="No tutors registered" /> : (
              <div className="tablewrap">
                <table>
                  <thead><tr><th>Tutor</th><th>Contact and bank details</th><th>Subjects</th><th>Students</th><th>Monthly pay</th><th>Status</th></tr></thead>
                  <tbody>{data.tutors.map((tutor) => (
                    <tr key={tutor.id}>
                      <td><b>{tutor.name}</b><div className="muted small">{tutor.email}</div></td>
                      <td>{tutor.phone}<div className="muted small">{tutor.bankName} · {tutor.accountNumber}</div><div className="muted small">{tutor.accountName}</div></td>
                      <td>{tutor.subjects}</td><td className="num">{tutor.studentsInClass}</td><td className="num">{naira(tutor.monthlyPay)}</td><td>{tutor.status}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Classes and capacity" flush>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Subject</th><th>Class 1</th><th>Class 2</th><th>Tutor</th><th>Enrolment</th></tr></thead>
                <tbody>{data.classes.map((item) => (
                  <tr key={item.subject}><td><b>{item.subject}</b></td><td>{item.class1}</td><td>{item.class2}</td><td>{item.tutor || "Not assigned"}</td><td>{item.enrolled}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
