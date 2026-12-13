import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useStore } from "./store";
import { StoreProvider } from "./store";
import { DemoProvider } from "./demo/DemoStore";
import { Layout } from "./components/Layout";
import Login from "./pages/Login";
import StudentRegister from "./pages/StudentRegister";
import Invite from "./pages/Invite";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import { PageLoading, Btn } from "./components/ui";
import AdminHome from "./pages/admin/AdminHome";
import Students from "./pages/admin/Students";
import Tutors from "./pages/admin/Tutors";
import Timetable from "./pages/admin/Timetable";
import Deadlines from "./pages/admin/Deadlines";
import Review from "./pages/admin/Review";
import AdminReports from "./pages/admin/AdminReports";
import Settings from "./pages/admin/Settings";
import Database from "./pages/admin/Database";
import TutorClasses from "./pages/tutor/TutorClasses";
import TutorAssignments from "./pages/tutor/TutorAssignments";
import TutorStudents from "./pages/tutor/TutorStudents";
import TutorProfile from "./pages/tutor/TutorProfile";
import StudentHome from "./pages/student/StudentHome";
import UploadAssignment from "./pages/student/UploadAssignment";
import UploadCbt from "./pages/student/UploadCbt";
import Progress from "./pages/student/Progress";
import ParentHome from "./pages/parent/ParentHome";
import ParentAttendance from "./pages/parent/ParentAttendance";
import ParentResults from "./pages/parent/ParentResults";
import ParentReports from "./pages/parent/ParentReports";

export default function App() {
  const { pathname } = useLocation();
  if (pathname === "/demo" || pathname.startsWith("/demo/")) {
    return (
      <DemoProvider>
        <Routes>
          <Route path="/demo" element={<Layout role="parent" />}>
            <Route index element={<ParentHome />} />
            <Route path="attendance" element={<ParentAttendance />} />
            <Route path="results" element={<ParentResults />} />
            <Route path="reports" element={<ParentReports />} />
            <Route path="*" element={<Navigate to="/demo" replace />} />
          </Route>
        </Routes>
      </DemoProvider>
    );
  }
  return (
    <StoreProvider>
      <AppRoutes />
    </StoreProvider>
  );
}

function AppRoutes() {
  const { user, loading, loadError, db, refresh } = useStore();
  if (loading)
    return (
      <div className="splash">
        <img
          src="/logo-light.png"
          alt="Burhan Tutors"
        />
        <div className="splash-bar" />
      </div>
    );
  if (user && !db) {
    return (
      <div className="splash">
        <img
          src="/logo-light.png"
          alt="Burhan Tutors"
        />
        <p>{loadError || "Could not load your data."}</p>
        <Btn onClick={refresh}>Try again</Btn>
      </div>
    );
  }
  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate
                to={`/${user.role}`}
                replace
              />
            ) : (
              <Login />
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate
                to={`/${user.role}`}
                replace
              />
            ) : (
              <StudentRegister />
            )
          }
        />
        <Route
          path="/invite/:token"
          element={<Invite />}
        />
        <Route
          path="/forgot"
          element={<ForgotPassword />}
        />
        <Route
          path="/reset/:token"
          element={<ResetPassword />}
        />

        <Route
          path="/admin"
          element={<Layout role="admin" />}>
          <Route
            index
            element={<AdminHome />}
          />
          <Route
            path="students"
            element={<Students />}
          />
          <Route
            path="tutors"
            element={<Tutors />}
          />
          <Route
            path="database"
            element={<Database />}
          />
          <Route
            path="timetable"
            element={<Timetable />}
          />
          <Route
            path="deadlines"
            element={<Deadlines />}
          />
          <Route
            path="review"
            element={<Review />}
          />
          <Route
            path="reports"
            element={<AdminReports />}
          />
          <Route
            path="settings"
            element={<Settings />}
          />
        </Route>

        <Route
          path="/tutor"
          element={<Layout role="tutor" />}>
          <Route
            index
            element={<TutorClasses />}
          />
          <Route
            path="assignments"
            element={<TutorAssignments />}
          />
          <Route
            path="students"
            element={<TutorStudents />}
          />
          <Route
            path="profile"
            element={<TutorProfile />}
          />
        </Route>

        <Route
          path="/student"
          element={<Layout role="student" />}>
          <Route
            index
            element={<StudentHome />}
          />
          <Route
            path="assignment"
            element={<UploadAssignment />}
          />
          <Route
            path="cbt"
            element={<UploadCbt />}
          />
          <Route
            path="progress"
            element={<Progress />}
          />
        </Route>

        <Route
          path="/parent"
          element={<Layout role="parent" />}>
          <Route
            index
            element={<ParentHome />}
          />
          <Route
            path="attendance"
            element={<ParentAttendance />}
          />
          <Route
            path="results"
            element={<ParentResults />}
          />
          <Route
            path="reports"
            element={<ParentReports />}
          />
        </Route>

        <Route
          path="*"
          element={
            <Navigate
              to={user ? `/${user.role}` : "/login"}
              replace
            />
          }
        />
      </Routes>
    </>
  );
}
