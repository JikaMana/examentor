import { useState } from "react";
import { useStore } from "../../store";
import {
  Badge,
  Btn,
  Empty,
  PageHead,
  Panel,
  WeekNav,
  Modal,
} from "../../components/ui";
import {
  MonthlyReport,
  PrintButton,
  WeeklyReport,
} from "../../components/ReportView";
import { monthInfo, monthsAvailable, weekInfo } from "../../lib/scoring";
import { fmtDateTime, weekOf } from "../../lib/dates";

export default function AdminReports() {
  const { db, now, act } = useStore();
  const current = weekOf(now, db.settings.programmeStart);
  const [kind, setKind] = useState("weekly");
  const [week, setWeek] = useState(Math.max(1, current - 1));
  const months = monthsAvailable(db);
  const [month, setMonth] = useState(months[0] || 1);
  const [view, setView] = useState(null);

  const rows = db.students.map((s) => {
    const info =
      kind === "weekly"
        ? weekInfo(db, s.id, week, now)
        : monthInfo(db, s.id, month, now);
    const ref = kind === "weekly" ? week : month;
    const sent = db.emails.filter(
      (e) =>
        e.kind === kind &&
        e.studentId === s.id &&
        e.ref === ref &&
        e.status !== "failed",
    );
    return { s, info, ref, sent };
  });

  return (
    <>
      <PageHead
        title="Reports"
        sub="Reports are emailed automatically once every deadline has passed. Resend or send early from here.">
        <div
          className="seg"
          role="group"
          aria-label="Report type">
          <button
            aria-pressed={kind === "weekly"}
            onClick={() => setKind("weekly")}>
            Weekly
          </button>
          <button
            aria-pressed={kind === "monthly"}
            onClick={() => setKind("monthly")}>
            Monthly
          </button>
        </div>
        {kind === "weekly" ? (
          <WeekNav
            week={week}
            setWeek={setWeek}
            max={current}
            current={current}
          />
        ) : (
          <div
            className="seg"
            role="group"
            aria-label="Month">
            {months.map((m) => (
              <button
                key={m}
                aria-pressed={m === month}
                onClick={() => setMonth(m)}>
                Month {m}
              </button>
            ))}
          </div>
        )}
      </PageHead>
      <Panel flush>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Score</th>
                <th>Status</th>
                <th>Emailed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter(({ s }) => s.active)
                .map(({ s, info, ref, sent }) => {
                  const parent = db.parents.find((p) => p.id === s.parentId);
                  return (
                    <tr key={s.id}>
                      <td>
                        <b>{s.name}</b>
                        <div className="muted small">{parent.email}</div>
                      </td>
                      <td className="num">
                        {info.score == null ? "–" : `${info.score}%`}
                      </td>
                      <td>
                        {info.ready ? (
                          <Badge tone="good">Ready</Badge>
                        ) : (
                          <Badge tone="mid">Waiting: {info.waitingFor}</Badge>
                        )}
                      </td>
                      <td className="small">
                        {sent.length ? (
                          `${fmtDateTime(sent[sent.length - 1].at)}${sent.length > 1 ? ` (sent ${sent.length}×)` : ""}`
                        ) : (
                          <span className="muted">Not sent</span>
                        )}
                      </td>
                      <td className="right">
                        <div
                          className="row"
                          style={{ justifyContent: "flex-end" }}>
                          <button
                            className="btn sm ghost"
                            onClick={() => setView({ s, ref })}>
                            View
                          </button>
                          <Btn
                            className="btn sm"
                            disabled={info.score == null && !info.ready}
                            onClick={() => act.sendReport(kind, s.id, ref)}>
                            {sent.length
                              ? "Resend"
                              : info.ready
                                ? "Send"
                                : "Send early"}
                          </Btn>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Panel>
      {view && (
        <div
          className="scrim"
          onMouseDown={(e) => e.target === e.currentTarget && setView(null)}
          style={{ alignItems: "start", overflow: "auto" }}>
          <div style={{ width: "min(900px,100%)", margin: "24px 0" }}>
            <div
              className="row between no-print"
              style={{ marginBottom: 10 }}>
              <button
                className="btn ghost"
                style={{ background: "#fff" }}
                onClick={() => setView(null)}>
                Close
              </button>
              <span style={{ background: "#fff", borderRadius: 8 }}>
                <PrintButton />
              </span>
            </div>
            {kind === "weekly" ? (
              <WeeklyReport
                db={db}
                studentId={view.s.id}
                week={view.ref}
                now={now}
              />
            ) : (
              <MonthlyReport
                db={db}
                studentId={view.s.id}
                month={view.ref}
                now={now}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
