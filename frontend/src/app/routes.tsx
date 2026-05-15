import { createBrowserRouter } from "react-router";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import StudentCard from "./pages/StudentCard";
import Teachers from "./pages/Teachers";
import TeacherCard from "./pages/TeacherCard";
import Classes from "./pages/Classes";
import ClassDetail from "./pages/ClassDetail";
import Subjects from "./pages/Subjects";
import Schedule from "./pages/Schedule";
import Grades from "./pages/Grades";
import AttendanceScan from "./pages/AttendanceScan";
import StudentProfile from "./pages/StudentProfile";
import NotFound from "./pages/NotFound";
import TeacherPublic from "./pages/TeacherPublic";
import ParentDashboard from "./pages/ParentDashboard";
import ParentLeave from "./pages/ParentLeave";
import LeaveInbox from "./pages/LeaveInbox";
import ParentAccountsAdmin from "./pages/ParentAccountsAdmin";
import GradeAppeals from "./pages/GradeAppeals";
import Reports from "./pages/Reports";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/gv/:teacherCode",
    Component: TeacherPublic,
  },
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Dashboard },
      { path: "students/:id/card", Component: StudentCard },
      { path: "students", Component: Students },
      { path: "teachers/:id/card", Component: TeacherCard },
      { path: "teachers", Component: Teachers },
      { path: "classes/:id", Component: ClassDetail },
      { path: "classes", Component: Classes },
      { path: "subjects", Component: Subjects },
      { path: "schedule", Component: Schedule },
      { path: "grades", Component: Grades },
      { path: "attendance/scan", Component: AttendanceScan },
      { path: "student/profile", Component: StudentProfile },
      { path: "parent", Component: ParentDashboard },
      { path: "parent/leave", Component: ParentLeave },
      { path: "leave-inbox", Component: LeaveInbox },
      { path: "parent-accounts", Component: ParentAccountsAdmin },
      { path: "grade-appeals", Component: GradeAppeals },
      { path: "reports", Component: Reports },
      { path: "*", Component: NotFound },
    ],
  },
]);
