import { useState } from "react";
import { useStore } from "../../store";
import {
  Badge,
  Btn,
  Empty,
  Field,
  Modal,
  PageHead,
  Panel,
  SubjectChips,
  SubjectDot,
} from "../../components/ui";

export default function Students() {
  const { db, act } = useStore();
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState(null);
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState("");
  const [invites, setInvites] = useState(null);

  const rows = db.students.filter((s) =>
    (s.name + s.email).toLowerCase().includes(q.toLowerCase()),
  );
  const resend = async (userId) => {
    const r = await act.resendInvite(userId);
    if (r.ok) setInvites([r.data]);
  };

  return (
    <>
      <PageHead
        title="Students"
        sub="Register students. An invite goes to the student and the parent.">
        <button
          className="btn"
          onClick={() => setAdding(true)}>
          Register student
        </button>
      </PageHead>
      <Panel
        flush
        title={`${db.students.length} student${db.students.length === 1 ? "" : "s"}`}
        actions={
          <input
            type="search"
            aria-label="Search students"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ width: 200, minHeight: 36 }}
          />
        }>
        {rows.length === 0 ? (
          <Empty title={db.students.length ? "No match" : "No students yet"}>
            {db.students.length
              ? "Try a different name."
              : "Register your first student to get started."}
          </Empty>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Parent and report email</th>
                  <th>Subjects</th>
                  <th>Plan</th>
                  <th>Account</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const p = db.parents.find((x) => x.id === s.parentId);
                  const su = db.users.find(
                    (x) => x.role === "student" && x.refId === s.id,
                  );
                  const pu = db.users.find(
                    (x) => x.role === "parent" && x.refId === s.parentId,
                  );
                  const siblings = db.students.filter(
                    (x) => x.parentId === p?.id,
                  ).length;
                  return (
                    <tr
                      key={s.id}
                      style={s.active ? undefined : { opacity: 0.55 }}>
                      <td>
                        <b>{s.name}</b>
                        <div className="muted small">{s.email}</div>
                      </td>
                      <td>
                        {p?.name}
                        <div className="muted small">
                          {p?.email} · {p?.phone}
                          {siblings > 1 ? ` · ${siblings} children` : ""}
                        </div>
                      </td>
                      <td className="small">
                        {s.subjects.map((x) => (
                          <span
                            key={x}
                            className="subj">
                            <SubjectDot subject={x} />
                            {x}
                          </span>
                        ))}
                      </td>
                      <td>
                        <Badge>{s.plan}</Badge>
                      </td>
                      <td>
                        <div
                          className="stack"
                          style={{ gap: 4 }}>
                          {s.registrationStatus === "pending" ? (
                            <Badge tone="mid">Approval pending</Badge>
                          ) : !s.active ? (
                            <Badge tone="low">Inactive</Badge>
                          ) : su?.invited ? (
                            <Badge tone="mid">Student invited</Badge>
                          ) : (
                            <Badge tone="good">Student active</Badge>
                          )}
                          {pu?.invited && (
                            <Badge tone="mid">Parent invited</Badge>
                          )}
                        </div>
                      </td>
                      <td className="right">
                        <div
                          className="row"
                          style={{ justifyContent: "flex-end" }}>
                          {su?.invited && (
                            <Btn
                              className="btn sm ghost"
                              onClick={() => resend(su.id)}>
                              Resend invite
                            </Btn>
                          )}
                          {pu?.invited && (
                            <Btn
                              className="btn sm ghost"
                              onClick={() => resend(pu.id)}>
                              Resend parent invite
                            </Btn>
                          )}
                          <button
                            className="btn sm ghost"
                            onClick={() => setEdit(s)}>
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {adding && (
        <RegisterModal
          onClose={() => setAdding(false)}
          onDone={(r) => {
            setAdding(false);
            setCreated(r);
          }}
        />
      )}
      {edit && (
        <EditModal
          student={edit}
          onClose={() => setEdit(null)}
        />
      )}
      {created && (
        <InviteResult
          title={`${created.student.name} is registered`}
          intro={
            created.linkedExistingParent
              ? "The parent already has an account, so this child now appears under it. An invite email was sent to the student."
              : "Invite emails were sent to the student and the parent."
          }
          invites={created.invites}
          onClose={() => setCreated(null)}
        />
      )}
      {invites && (
        <InviteResult
          title="Invite sent"
          intro="A new invite email was sent."
          invites={invites}
          onClose={() => setInvites(null)}
        />
      )}
    </>
  );
}

export function InviteResult({ title, intro, invites, onClose }) {
  const { toast } = useStore();
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <button
          className="btn"
          onClick={onClose}>
          Done
        </button>
      }>
      <div className="stack">
        <p>{intro}</p>
        <p className="muted small">
          If an email does not arrive, copy the link and send it on WhatsApp.
          Each link works once, for 7 days.
        </p>
        {invites.map((i) => (
          <Field
            key={i.link}
            label={`${i.name} (${i.email})`}
            hint={
              i.emailStatus === "failed"
                ? "The email could not be sent. Share the link yourself."
                : i.emailStatus === "logged"
                  ? "Email is not configured on the server, so share this link yourself."
                  : undefined
            }>
            <div
              className="row"
              style={{ flexWrap: "nowrap" }}>
              <input
                type="text"
                readOnly
                value={i.link}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="btn sm ghost"
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(i.link)
                    .then(() => toast("Link copied."))
                }>
                Copy
              </button>
            </div>
          </Field>
        ))}
      </div>
    </Modal>
  );
}

function RegisterModal({ onClose, onDone }) {
  const { db, act } = useStore();
  const [f, setF] = useState({
    name: "",
    email: "",
    phone: "",
    parentName: "",
    parentPhone: "",
    reportEmail: "",
    subjects: [
      "English",
      ...db.settings.subjects.filter((subject) => subject !== "English").slice(0, 3),
    ],
    plan: "Full JAMB Package",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const existing = db.parents.find(
    (p) => p.email.toLowerCase() === f.reportEmail.trim().toLowerCase(),
  );
  const emailTaken = db.users.some(
    (u) => u.email.toLowerCase() === f.email.trim().toLowerCase(),
  );
  const ok =
    f.name &&
    f.email &&
    !emailTaken &&
    f.reportEmail &&
    (existing || (f.parentName && f.parentPhone)) &&
    f.subjects.length > 0 &&
    (f.plan !== "Full JAMB Package" ||
      (f.subjects.length === 4 && f.subjects.includes("English")));
  const submit = async () => {
    const r = await act.registerStudent(f);
    if (r.ok) onDone(r.data);
  };
  return (
    <Modal
      title="Register student"
      onClose={onClose}
      footer={
        <>
          <button
            className="btn ghost"
            onClick={onClose}>
            Cancel
          </button>
          <Btn
            disabled={!ok}
            onClick={submit}>
            Register and send invites
          </Btn>
        </>
      }>
      <div className="stack">
        <div className="form-grid">
          <Field label="Student name">
            <input
              type="text"
              value={f.name}
              onChange={set("name")}
            />
          </Field>
          <Field label="Student phone">
            <input
              type="tel"
              value={f.phone}
              onChange={set("phone")}
            />
          </Field>
          <Field
            label="Student email"
            hint={
              emailTaken
                ? "An account with this email already exists."
                : undefined
            }>
            <input
              type="email"
              value={f.email}
              onChange={set("email")}
            />
          </Field>
        </div>
        <Field
          label="Parent's report email"
          hint="Weekly and monthly reports go here. The parent account uses this email.">
          <input
            type="email"
            value={f.reportEmail}
            onChange={set("reportEmail")}
          />
        </Field>
        {existing ? (
          <div className="okbox">
            {existing.name} already has an account. This student will be added
            under it.
          </div>
        ) : (
          <div className="form-grid">
            <Field label="Parent name">
              <input
                type="text"
                value={f.parentName}
                onChange={set("parentName")}
              />
            </Field>
            <Field label="Parent phone">
              <input
                type="tel"
                value={f.parentPhone}
                onChange={set("parentPhone")}
              />
            </Field>
          </div>
        )}
        <Field label="Plan">
          <select
            value={f.plan}
            onChange={set("plan")}>
            <option>Full JAMB Package</option>
            <option>Custom</option>
          </select>
        </Field>
        <Field
          label="Subjects"
          hint="JAMB candidates take English and three other subjects.">
          <SubjectChips
            options={db.settings.subjects}
            value={f.subjects}
            onChange={(v) => setF({ ...f, subjects: v })}
          />
        </Field>
      </div>
    </Modal>
  );
}

function EditModal({ student, onClose }) {
  const { db, act } = useStore();
  const parent = db.parents.find((p) => p.id === student.parentId);
  const [f, setF] = useState({
    name: student.name,
    phone: student.phone || "",
    plan: student.plan,
    subjects: student.subjects,
    parentName: parent?.name || "",
    parentPhone: parent?.phone || "",
  });
  const save = async () => {
    const r = await act.updateStudent(student.id, f);
    if (r.ok) onClose();
  };
  const toggle = async () => {
    const r = await act.updateStudent(
      student.id,
      { active: !student.active },
      student.active ? "Student deactivated." : "Student reactivated.",
    );
    if (r.ok) onClose();
  };
  return (
    <Modal
      title={`Edit ${student.name}`}
      onClose={onClose}
      footer={
        <>
          <Btn
            className="btn danger"
            onClick={toggle}>
            {student.active ? "Deactivate" : "Reactivate"}
          </Btn>
          <Btn
            onClick={save}
            disabled={!f.name || !f.subjects.length}>
            Save changes
          </Btn>
        </>
      }>
      <div className="stack">
        <Field label="Student name">
          <input
            type="text"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <Field label="Student phone">
          <input
            type="tel"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Parent name">
            <input
              type="text"
              value={f.parentName}
              onChange={(e) => setF({ ...f, parentName: e.target.value })}
            />
          </Field>
          <Field label="Parent phone">
            <input
              type="tel"
              value={f.parentPhone}
              onChange={(e) => setF({ ...f, parentPhone: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Plan">
          <select
            value={f.plan}
            onChange={(e) => setF({ ...f, plan: e.target.value })}>
            <option>Full JAMB Package</option>
            <option>Custom</option>
          </select>
        </Field>
        <Field
          label="Subjects"
          hint="Changing subjects updates upcoming classes only. Past records stay as they are.">
          <SubjectChips
            options={db.settings.subjects}
            value={f.subjects}
            onChange={(v) => setF({ ...f, subjects: v })}
          />
        </Field>
        <Field label="Class slot by subject">
          <div className="stack">
            {student.subjects.map((subject) => {
              const enrollment = db.subjectClasses.find(
                (item) =>
                  item.subject ===
                    (student.plan === "Full JAMB Package" && subject === "Mathematics"
                      ? "Further Mathematics"
                      : subject) &&
                  item.studentIds.includes(student.id),
              );
              const classSubject =
                student.plan === "Full JAMB Package" && subject === "Mathematics"
                  ? "Further Mathematics"
                  : subject;
              return (
                <div key={subject} className="row between">
                  <span>{subject}</span>
                  <select
                    value={enrollment?.slot || "class1"}
                    onChange={(event) =>
                      act.updateStudentSlot(student.id, classSubject, event.target.value)
                    }>
                    <option value="class1">Class 1</option>
                    <option value="class2">Class 2</option>
                  </select>
                </div>
              );
            })}
          </div>
        </Field>
        <p className="muted small">
          The student email and the parent's report email cannot be changed
          here. Register a new account if either changes.
        </p>
      </div>
    </Modal>
  );
}
