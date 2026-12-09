import { useState } from "react";
import { useStore } from "../../store";
import {
  Badge,
  Btn,
  Empty,
  Modal,
  PageHead,
  Panel,
  SubjectDot,
} from "../../components/ui";
import { fmtDate, fmtTime, weekOf } from "../../lib/dates";

export default function TutorClasses() {
  const { db, now, user, act } = useStore();
  const me = db.tutors.find((t) => t.id === user.refId);
  const week = weekOf(now, db.settings.programmeStart);
  const mine = db.classes
    .filter((c) => c.tutorId === me.id)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const started = (c) => new Date(c.start) <= now;
  const marked = (c) => !!db.attendance[c.id];
  const pending = mine.filter(
    (c) =>
      started(c) &&
      !marked(c) &&
      new Date(c.start).getTime() + c.durationMin * 6e4 < now,
  );
  const thisWeek = mine.filter((c) => c.week === week && !pending.includes(c));
  const [open, setOpen] = useState(null);

  const Row = ({ c }) => {
    const m = db.attendance[c.id];
    const full = m
      ? Object.values(m.marks).filter((x) => x.status === "full").length
      : 0;
    const part = m
      ? Object.values(m.marks).filter((x) => x.status === "part").length
      : 0;
    const abs = m
      ? Object.values(m.marks).filter((x) => x.status === "absent").length
      : 0;
    return (
      <div className="row between">
        <div>
          <b>
            <SubjectDot subject={c.subject} />
            {c.subject}
          </b>{" "}
          <span className="muted small">· {c.topic}</span>
          <div className="muted small">
            {fmtDate(c.start)}, {fmtTime(c.start)} · {c.studentIds.length}{" "}
            students
          </div>
        </div>
        <div className="row">
          {m && (
            <span className="small muted">
              {full} full · {part} part · {abs} absent
            </span>
          )}
          {started(c) ? (
            <button
              className={`btn sm ${m ? "ghost" : ""}`}
              onClick={() => setOpen(c)}>
              {m ? "Edit attendance" : "Take attendance"}
            </button>
          ) : (
            <Badge>Upcoming</Badge>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHead
        title="My classes"
        sub={`${me?.name} · ${me?.subjects.join(", ")}`}
      />
      <div className="stack lg">
        {pending.length > 0 && (
          <Panel
            title={`Attendance not marked (${pending.length})`}
            flush>
            <div className="list">
              {pending.map((c) => (
                <Row
                  key={c.id}
                  c={c}
                />
              ))}
            </div>
          </Panel>
        )}
        <Panel
          title={`Week ${week}`}
          flush>
          {thisWeek.length === 0 ? (
            <Empty title="No classes this week" />
          ) : (
            <div className="list">
              {thisWeek.map((c) => (
                <Row
                  key={c.id}
                  c={c}
                />
              ))}
            </div>
          )}
        </Panel>
      </div>
      {open && (
        <AttendanceModal
          cls={open}
          onClose={() => setOpen(null)}
          tutorId={me.id}
        />
      )}
    </>
  );
}

function AttendanceModal({ cls, onClose, tutorId }) {
  const { db, act } = useStore();
  const existing = db.attendance[cls.id]?.marks || {};
  const [marks, setMarks] = useState(() =>
    Object.fromEntries(cls.studentIds.map((s) => [s, existing[s] || null])),
  );
  const set = (s, v) => setMarks((m) => ({ ...m, [s]: v }));
  const complete = cls.studentIds.every(
    (s) => marks[s] && (marks[s].status !== "part" || marks[s].part),
  );

  return (
    <Modal
      title={`${cls.subject} · ${fmtDate(cls.start)}`}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn ghost"
            onClick={onClose}>
            Cancel
          </button>
          <Btn
            disabled={!complete}
            onClick={async () => {
              const r = await act.markAttendance(cls.id, marks);
              if (r.ok) onClose();
            }}>
            Save attendance
          </Btn>
        </>
      }>
      <div className="stack">
        {cls.studentIds.map((sid) => {
          const st = db.students.find((s) => s.id === sid);
          const m = marks[sid];
          return (
            <div
              key={sid}
              className="mark">
              <b>{st.name}</b>
              <div
                className="opts"
                role="group"
                aria-label={`Attendance for ${st.name}`}>
                <button
                  className="opt full"
                  aria-pressed={m?.status === "full"}
                  onClick={() => set(sid, { status: "full" })}>
                  Full
                </button>
                <button
                  className="opt part"
                  aria-pressed={m?.status === "part"}
                  onClick={() => set(sid, { status: "part", part: m?.part })}>
                  Part
                </button>
                <button
                  className="opt absent"
                  aria-pressed={m?.status === "absent"}
                  onClick={() => set(sid, { status: "absent" })}>
                  Absent
                </button>
              </div>
              {m?.status === "part" && (
                <div className="parts">
                  <span className="small muted">Attended</span>
                  {["1/3", "1/2", "2/3"].map((p) => (
                    <button
                      key={p}
                      className="chip"
                      aria-pressed={m.part === p}
                      onClick={() => set(sid, { status: "part", part: p })}>
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!complete && (
          <p className="muted small">
            Mark every student, and pick 1/3, 1/2 or 2/3 for anyone with part
            attendance.
          </p>
        )}
      </div>
    </Modal>
  );
}
