import cron from "node-cron";
import { Reminder, Tutor, User } from "../models.js";
import { config } from "../config.js";
import { sendEmail } from "../lib/email.js";
import {
  adminDigestEmail,
  attendanceReminderEmail,
  reminderEmail,
} from "../lib/templates.js";
import { fmtDateTime } from "../lib/dates.js";
import { buildDataset } from "./dataset.js";
import { dispatchDueReports } from "./reports.js";

const once = async (key) => {
  try {
    await Reminder.create({ key });
    return true;
  } catch {
    return false;
  }
};
const day = (d = new Date()) => d.toISOString().slice(0, 10);

async function deadlineReminders(db) {
  const now = new Date();
  const horizon = new Date(now.getTime() + 24 * 36e5);
  let n = 0;
  for (const s of db.students.filter((x) => x.active)) {
    const user = await User.findOne({
      role: "student",
      refId: s.id,
      active: true,
    });
    if (!user || !user.passwordHash) continue;
    const items = [];
    for (const a of db.assignments) {
      const cls = db.classes.find((c) => c.id === a.classId);
      if (!cls?.studentIds.includes(s.id)) continue;
      const d = new Date(a.deadline);
      if (d <= now || d > horizon) continue;
      if (
        db.submissions.some(
          (x) => x.assignmentId === a.id && x.studentId === s.id,
        )
      )
        continue;
      items.push({ label: `${a.subject}: ${a.title}`, when: fmtDateTime(d) });
    }
    for (const t of db.testDefs) {
      if (!s.subjects.includes(t.subject)) continue;
      const d = new Date(t.deadline);
      if (d <= now || d > horizon) continue;
      if (
        db.tests.some(
          (x) =>
            x.defId === t.id &&
            x.studentId === s.id &&
            x.status !== "unreadable",
        )
      )
        continue;
      items.push({ label: t.title, when: fmtDateTime(d) });
    }
    if (!items.length) continue;
    if (!(await once(`deadline:${s.id}:${day()}`))) continue;
    await sendEmail({
      to: s.email,
      ...reminderEmail({ name: s.name.split(" ")[0], items }),
      kind: "reminder",
      studentId: s.id,
    });
    n++;
  }
  return n;
}

async function attendanceReminders(db) {
  const now = new Date();
  const unmarked = db.classes.filter(
    (c) =>
      new Date(c.start).getTime() + c.durationMin * 6e4 + 30 * 6e4 < now &&
      !db.attendance[c.id] &&
      c.studentIds.length,
  );
  const recent = unmarked.filter((c) => now - new Date(c.start) < 14 * 864e5);
  let n = 0;
  const byTutor = new Map();
  for (const c of recent) {
    const late = now - new Date(c.start) > 24 * 36e5;
    const key = late ? `att24:${c.id}` : `att:${c.id}`;
    if (!(await once(key))) continue;
    const list = byTutor.get(c.tutorId) || { items: [], late: false };
    list.items.push(`${c.subject}, ${fmtDateTime(c.start)}`);
    list.late = list.late || late;
    byTutor.set(c.tutorId, list);
  }
  for (const [tutorId, { items, late }] of byTutor) {
    const t = await Tutor.findById(tutorId);
    if (!t || !t.active) continue;
    await sendEmail({
      to: t.email,
      ...attendanceReminderEmail({ name: t.name, items, firstNudge: !late }),
      kind: "reminder",
    });
    n++;
  }
  if (
    recent.length &&
    config.email.adminAlert &&
    (await once(`admin-att:${day()}`))
  ) {
    const items = recent.map(
      (c) =>
        `${db.tutors.find((t) => t.id === c.tutorId)?.name}: ${c.subject}, ${fmtDateTime(c.start)}`,
    );
    await sendEmail({
      to: config.email.adminAlert,
      ...adminDigestEmail({ items }),
      kind: "reminder",
    });
  }
  return n;
}

let running = false;
export async function runJobs() {
  if (running) return { skipped: true };
  running = true;
  try {
    const db = await buildDataset({ role: "admin" });
    const reports = await dispatchDueReports();
    const deadlines = await deadlineReminders(db);
    const attendance = await attendanceReminders(db);
    return { reports, deadlines, attendance };
  } finally {
    running = false;
  }
}

export function startScheduler() {
  cron.schedule("*/15 * * * *", () =>
    runJobs()
      .then(
        (r) =>
          (r.reports || r.deadlines || r.attendance) && console.log("Jobs:", r),
      )
      .catch((e) => console.error("Job error:", e)),
  );
  console.log("Scheduler started (every 15 minutes)");
}
