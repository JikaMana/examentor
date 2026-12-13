import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  api,
  setToken,
  getToken,
  setUnauthorizedHandler,
  clearFileCache,
  ApiError,
} from "./api";

const Ctx = createContext(null);
export const DemoCtx = createContext(null);
const iso = (s) => (s ? new Date(s).toISOString() : s);

export function StoreProvider({ children }) {
  const [db, setDb] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [toasts, setToasts] = useState([]);
  const refreshing = useRef(false);

  const toast = useCallback((message, tone = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      tone === "error" ? 6500 : 3200,
    );
  }, []);
  const dismissToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  const signOut = useCallback(() => {
    setToken(null);
    clearFileCache();
    setUser(null);
    setDb(null);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken() || refreshing.current) return;
    refreshing.current = true;
    try {
      const data = await api("GET", "/bootstrap");
      const { user: u, ...rest } = data;
      setUser(u);
      setDb(rest);
      setLoadError("");
    } catch (e) {
      if (e.status !== 401) setLoadError(e.message);
    } finally {
      refreshing.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
      toast("Your session ended. Please sign in again.", "error");
    });
  }, [signOut, toast]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 30000);
    const poll = setInterval(
      () => document.visibilityState === "visible" && refresh(),
      60000,
    );
    const onVisible = () =>
      document.visibilityState === "visible" && (setNow(new Date()), refresh());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Runs a server call, refreshes the data, and reports the outcome. Never throws.
  const run = useCallback(
    async (fn, success) => {
      try {
        const data = await fn();
        await refresh();
        if (success) toast(success);
        return { ok: true, data };
      } catch (e) {
        toast(e.message, "error");
        return { ok: false, error: e.message };
      }
    },
    [refresh, toast],
  );

  const act = useMemo(
    () => ({
      // account
      async login(email, password) {
        try {
          const d = await api("POST", "/auth/login", {
            body: { email, password },
          });
          setToken(d.token);
          setLoading(true);
          await refresh();
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      logout: signOut,
      async acceptInvite(token, password) {
        try {
          const d = await api("POST", `/auth/invite/${token}`, {
            body: { password },
          });
          setToken(d.token);
          setLoading(true);
          await refresh();
          return { ok: true, user: d.user };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      async resetPassword(token, password) {
        try {
          const d = await api("POST", `/auth/reset/${token}`, {
            body: { password },
          });
          setToken(d.token);
          setLoading(true);
          await refresh();
          return { ok: true, user: d.user };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      async forgot(email) {
        try {
          await api("POST", "/auth/forgot", { body: { email } });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      async registerStudentSelf(form) {
        try {
          await api("POST", "/auth/register", { body: form });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      async changePassword(current, password) {
        try {
          const d = await api("POST", "/auth/change-password", {
            body: { current, password },
          });
          setToken(d.token);
          toast("Password changed.");
          return { ok: true };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },

      // admin
      registerStudent: (f) =>
        run(() => api("POST", "/admin/students", { body: f })),
      approveStudent: (id) =>
        run(
          () => api("POST", `/admin/students/${id}/approve`),
          "Student approved. Invite emails sent.",
        ),
      updateStudent: (id, patch, msg = "Saved.") =>
        run(() => api("PATCH", `/admin/students/${id}`, { body: patch }), msg),
      updateStudentSlot: (id, subject, slot) =>
        run(
          () =>
            api("PATCH", `/admin/students/${id}/slot`, {
              body: { subject, slot },
            }),
          "Student class updated.",
        ),
      setStudentPayment: (studentId, period, status) =>
        run(
          () =>
            api("PATCH", `/admin/database/payments/${studentId}`, {
              body: { period, status },
            }),
          "Payment status saved.",
        ),
      resendInvite: (userId) =>
        run(() => api("POST", `/admin/users/${userId}/resend-invite`)),
      addTutor: (f) => run(() => api("POST", "/admin/tutors", { body: f })),
      updateTutor: (id, patch) =>
        run(
          () => api("PATCH", `/admin/tutors/${id}`, { body: patch }),
          "Saved.",
        ),
      addClass: (f) =>
        run(
          () =>
            api("POST", "/admin/classes", {
              body: { ...f, start: iso(f.start) },
            }),
          "Class added.",
        ),
      updateClass: (id, patch, applyFuture) =>
        run(
          () =>
            api("PATCH", `/admin/classes/${id}`, {
              body: {
                ...patch,
                start: patch.start ? iso(patch.start) : undefined,
                applyFuture: !!applyFuture,
              },
            }),
          "Timetable updated.",
        ),
      deleteClass: (id) =>
        run(() => api("DELETE", `/admin/classes/${id}`), "Class deleted."),
      addTestDef: (f) =>
        run(() => api("POST", "/admin/test-defs", { body: f }), "Test added."),
      updateTestDef: (id, patch) =>
        run(
          () => api("PATCH", `/admin/test-defs/${id}`, { body: patch }),
          "Deadline saved.",
        ),
      deleteTestDef: (id) =>
        run(() => api("DELETE", `/admin/test-defs/${id}`), "Test removed."),
      generateTests: (fromWeek, toWeek) =>
        run(() =>
          api("POST", "/admin/test-defs/generate", {
            body: { fromWeek, toWeek },
          }),
        ),
      addMockDef: (f) =>
        run(
          () => api("POST", "/admin/mock-defs", { body: f }),
          "Mock scheduled.",
        ),
      updateMockDef: (id, patch) =>
        run(
          () => api("PATCH", `/admin/mock-defs/${id}`, { body: patch }),
          "Saved.",
        ),
      generateMocks: (fromWeek, toWeek) =>
        run(() =>
          api("POST", "/admin/mock-defs/generate", {
            body: { fromWeek, toWeek },
          }),
        ),
      setSettings: (patch) =>
        run(
          () => api("PATCH", "/admin/settings", { body: patch }),
          "Settings saved.",
        ),
      correctTest: (id, body) =>
        run(
          () => api("PATCH", `/admin/tests/${id}`, { body }),
          "Numbers saved.",
        ),
      resolveAlert: (id) =>
        run(() => api("POST", `/admin/alerts/${id}/resolve`)),
      sendReport: (kind, studentId, ref) =>
        run(async () => {
          const r = await api("POST", "/admin/reports/send", {
            body: { kind, studentId, ref },
          });
          if (r.status === "failed")
            throw new ApiError(`Email failed: ${r.error}`, 502);
          return r;
        }, "Report emailed."),
      runJobs: () =>
        run(
          () => api("POST", "/admin/jobs/run"),
          "Checked for due reports and reminders.",
        ),

      // tutor
      markAttendance: (classId, marks) =>
        run(
          () => api("PUT", `/attendance/${classId}`, { body: { marks } }),
          "Attendance saved.",
        ),
      createAssignment: (f) =>
        run(
          () =>
            api("POST", "/assignments", {
              body: { ...f, deadline: iso(f.deadline) },
            }),
          "Assignment created.",
        ),
      gradeSubmission: (id, score, total) =>
        run(
          () =>
            api("PATCH", `/submissions/${id}/grade`, {
              body: { score, total },
            }),
          "Grade saved.",
        ),
      updateTutorProfile: (patch) =>
        run(
          () => api("PATCH", "/tutor/profile", { body: patch }),
          "Profile saved.",
        ),

      // student
      submitAssignment: (assignmentId, files) =>
        run(() => {
          const form = new FormData();
          files.forEach((f, i) =>
            form.append("photos", f, `page-${i + 1}.jpg`),
          );
          return api("POST", `/assignments/${assignmentId}/submit`, { form });
        }),
      async uploadTest({ type, defId, file }) {
        try {
          const form = new FormData();
          form.append("type", type);
          form.append("defId", defId);
          form.append("image", file, "result.jpg");
          const data = await api("POST", "/tests/upload", { form });
          await refresh();
          return { ok: true, ...data };
        } catch (e) {
          toast(e.message, "error");
          return { ok: false, error: e.message, request: true };
        }
      },
    }),
    [refresh, run, signOut, toast],
  );

  const value = { db, user, now, act, loading, loadError, refresh, toast };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        className="toasts"
        role="status"
        aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast ${t.tone}`}>
            <span>{t.message}</span>
            <button
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss">
              ×
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useStore = () => {
  const demo = useContext(DemoCtx);
  const production = useContext(Ctx);
  return demo || production;
};
