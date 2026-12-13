import { Link } from "react-router-dom";
import { useState } from "react";
import { useStore } from "../../store";
import { Badge, Btn, Empty, Modal, PageHead, Panel } from "../../components/ui";
import { weekInfo } from "../../lib/scoring";
import { fmtDateTime, weekOf } from "../../lib/dates";

export default function AdminHome() {
  const { db, now, act, toast } = useStore();
  const [approving, setApproving] = useState("");
  const [approved, setApproved] = useState(null);
  const week = weekOf(now, db.settings.programmeStart);
  const unmarked = db.classes.filter(
    (c) =>
      new Date(c.start).getTime() + c.durationMin * 6e4 < now &&
      !db.attendance[c.id],
  );
  const alerts = db.alerts.filter((a) => !a.resolved);
  const ungraded = db.submissions.filter((s) => s.score == null).length;
  const atRisk = db.students
    .map((s) => ({ s, w: weekInfo(db, s.id, week, now) }))
    .filter((x) => x.w.score != null && x.w.score < 50);
  const pending = db.students.filter((s) => s.registrationStatus === "pending");
  const approve = async (student) => {
    setApproving(student.id);
    const result = await act.approveStudent(student.id);
    setApproving("");
    if (result.ok) setApproved({ student, invites: result.data.invites });
  };

  return (
    <>
      <PageHead
        title="Overview"
        sub={`${week === 0 ? "Before the programme starts" : "This week"}`}
      />
      <div className="stack lg">
        {pending.length > 0 && (
          <Panel
            title={`Registrations awaiting approval (${pending.length})`}
            flush>
            <div className="list">
              {pending.map((student) => {
                const parent = db.parents.find(
                  (item) => item.id === student.parentId,
                );
                return (
                  <div
                    key={student.id}
                    className="row between">
                    <div>
                      <b>{student.name}</b>
                      <div className="muted small">
                        {student.email} · Guardian:{" "}
                        {parent?.name || "Not provided"}
                        {parent?.email ? ` (${parent.email})` : ""}
                      </div>
                      <div className="muted small">
                        {student.subjects.join(", ")}
                      </div>
                    </div>
                    <Btn
                      className="btn sm"
                      busy={approving === student.id}
                      disabled={!!approving}
                      onClick={() => approve(student)}>
                      Approve and invite
                    </Btn>
                  </div>
                );
              })}
            </div>
          </Panel>
        )}
        <div className="statrow">
          <div className="stat">
            <b className="num">{db.students.length}</b>
            <span>Students</span>
          </div>
          <div className="stat">
            <b className="num">{db.tutors.length}</b>
            <span>Tutors</span>
          </div>
          <div className="stat">
            <b
              className="num"
              style={{ color: unmarked.length ? "var(--low)" : undefined }}>
              {unmarked.length}
            </b>
            <span>Classes not marked</span>
          </div>
          <div className="stat">
            <b
              className="num"
              style={{ color: alerts.length ? "var(--low)" : undefined }}>
              {alerts.length}
            </b>
            <span>Results to review</span>
          </div>
          <div className="stat">
            <b className="num">{ungraded}</b>
            <span>Uploads awaiting grades</span>
          </div>
        </div>
        <div className="cols">
          <Panel
            title="Tutors who have not submitted attendance"
            flush>
            {unmarked.length === 0 ? (
              <Empty title="All attendance is in" />
            ) : (
              <div className="list">
                {unmarked.map((c) => {
                  const t = db.tutors.find((x) => x.id === c.tutorId);
                  return (
                    <div
                      key={c.id}
                      className="row between">
                      <div>
                        <b>{t.name}</b>
                        <div className="muted small">
                          {c.subject} · {fmtDateTime(c.start)}
                        </div>
                      </div>
                      <Badge tone="low">Not marked</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
          <Panel
            title="Results needing review"
            flush
            actions={
              <Link
                to="/admin/review"
                className="btn sm ghost">
                Open
              </Link>
            }>
            {alerts.length === 0 ? (
              <Empty title="Nothing to review" />
            ) : (
              <div className="list">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className="row between">
                    <div>
                      <b>
                        {db.students.find((s) => s.id === a.studentId).name}
                      </b>
                      <div className="muted small">
                        Screenshot could not be read · {fmtDateTime(a.at)}
                      </div>
                    </div>
                    <Badge tone="mid">Unreadable</Badge>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <Panel
          title="Students below 50% this week so far"
          flush>
          {atRisk.length === 0 ? (
            <Empty title="No student is below 50%" />
          ) : (
            <div className="list">
              {atRisk.map(({ s, w }) => (
                <div
                  key={s.id}
                  className="row between">
                  <b>{s.name}</b>
                  <Badge tone="low">{w.score}%</Badge>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      {approved && (
        <Modal
          title={`${approved.student.name} approved`}
          onClose={() => setApproved(null)}
          footer={
            <button
              className="btn"
              onClick={() => setApproved(null)}>
              Done
            </button>
          }>
          <div className="stack">
            <p>
              Setup invitations were sent. Share a link directly if an email
              does not arrive.
            </p>
            {approved.invites.map((invite) => (
              <div
                key={invite.email}
                className="stack"
                style={{ gap: 6 }}>
                <b>
                  {invite.name}{" "}
                  <span className="muted small">({invite.email})</span>
                </b>
                <div
                  className="row"
                  style={{ flexWrap: "nowrap" }}>
                  <input
                    type="text"
                    readOnly
                    value={invite.link}
                    onFocus={(event) => event.target.select()}
                  />
                  <button
                    className="btn sm ghost"
                    onClick={() =>
                      navigator.clipboard
                        ?.writeText(invite.link)
                        .then(() => toast("Link copied."))
                    }>
                    Copy
                  </button>
                </div>
                {invite.emailStatus !== "sent" && (
                  <p className="muted small">
                    Email status: {invite.emailStatus}. Copy and share the link
                    directly.
                  </p>
                )}
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
