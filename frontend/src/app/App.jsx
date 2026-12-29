import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import Navbar from '../components/Navbar';
import OfflineIndicator from '../components/OfflineIndicator';
import SessionAnalytics from '../features/analytics/SessionAnalytics';
import SessionCreate from '../features/attendance/SessionCreate';
import SessionLive from '../features/attendance/SessionLive';
import StudentCheckin from '../features/attendance/StudentCheckin';
import StudentHistory from '../features/attendance/StudentHistory';
import StudentJoin from '../features/attendance/StudentJoin';
import AuthPage from '../features/auth/AuthPage';
import ResetPassword from '../features/auth/ResetPassword';
import CoursePage from '../features/courses/CoursePage';
import StudentDashboard from '../features/courses/StudentDashboard';
import TeacherDashboard from '../features/courses/TeacherDashboard';
import ProfileEdit from '../features/profile/ProfileEdit';
import { useAuth } from './AuthProvider';
import RequireAuth, { homeFor } from './RequireAuth';

const teacher = (page) => <RequireAuth role="teacher">{page}</RequireAuth>;
const student = (page) => <RequireAuth role="student">{page}</RequireAuth>;

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user) : '/login'} replace />;
}

function NotFound() {
  return (
    <div className="page">
      <section className="card">
        <h2>Page not found</h2>
        <Link className="btn primary" to="/">Go home</Link>
      </section>
    </div>
  );
}

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="page center"><span className="spinner" /></div>;

  return (
    <div className="app-shell">
      <OfflineIndicator />
      <header className="topbar">
        <Link to="/">
          <p className="eyebrow">UNILAG classroom attendance</p>
          <h1>GeoTend</h1>
        </Link>
        {user ? <Navbar /> : (
          <nav className="top-nav" aria-label="Primary">
            <NavLink to="/register">Register</NavLink>
            <NavLink to="/login">Login</NavLink>
          </nav>
        )}
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<AuthPage key="login" type="login" />} />
        <Route path="/register" element={<AuthPage key="register" type="register" />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/profile/edit" element={<RequireAuth><ProfileEdit /></RequireAuth>} />
        <Route path="/teacher/dashboard" element={teacher(<TeacherDashboard />)} />
        <Route path="/teacher/course/:id" element={teacher(<CoursePage />)} />
        <Route path="/teacher/session/new" element={teacher(<SessionCreate />)} />
        <Route path="/teacher/session/:id/live" element={teacher(<SessionLive />)} />
        <Route path="/teacher/session/:id/analytics" element={teacher(<SessionAnalytics />)} />
        <Route path="/student/dashboard" element={student(<StudentDashboard />)} />
        <Route path="/student/course/:id" element={student(<CoursePage />)} />
        <Route path="/student/join" element={student(<StudentJoin />)} />
        <Route path="/student/session/:id/checkin" element={student(<StudentCheckin />)} />
        <Route path="/student/history" element={student(<StudentHistory />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
