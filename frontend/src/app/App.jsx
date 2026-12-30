import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ConfirmProvider } from '../components/Confirm';
import ErrorBoundary from '../components/ErrorBoundary';
import { LoadingScreen, Spinner } from '../components/Status';
import AuthPage from '../features/auth/AuthPage';
import { useAuth } from './AuthProvider';
import Layout from './Layout';
import RequireAuth, { homeFor } from './RequireAuth';

// Each page is its own download, so the first screen stays small.
const ResetPassword = lazy(() => import('../features/auth/ResetPassword'));
const PrivacyPage = lazy(() => import('../features/privacy/PrivacyPage'));
const ProfileEdit = lazy(() => import('../features/profile/ProfileEdit'));
const CoursePage = lazy(() => import('../features/courses/CoursePage'));
const StudentDashboard = lazy(() => import('../features/courses/StudentDashboard'));
const TeacherDashboard = lazy(() => import('../features/courses/TeacherDashboard'));
const SessionCreate = lazy(() => import('../features/attendance/SessionCreate'));
const SessionPage = lazy(() => import('../features/attendance/SessionPage'));
const CourseReport = lazy(() => import('../features/attendance/CourseReport'));
const StudentJoin = lazy(() => import('../features/attendance/StudentJoin'));
const StudentHistory = lazy(() => import('../features/attendance/StudentHistory'));

const Only = ({ role }) => <RequireAuth role={role}><Outlet /></RequireAuth>;

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user) : '/login'} replace />;
}

const NotFound = () => (
  <section className="card narrow center">
    <h1>Page not found</h1>
    <Link className="btn primary" to="/">Go home</Link>
  </section>
);

export default function App() {
  const { ready } = useAuth();
  const { pathname } = useLocation();
  if (!ready) return <LoadingScreen />;

  return (
    <ConfirmProvider>
      <Layout>
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<div className="center pad"><Spinner size={28} /></div>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<AuthPage key="login" type="login" />} />
              <Route path="/register" element={<AuthPage key="register" type="register" />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route element={<Only />}>
                <Route path="/profile/edit" element={<ProfileEdit />} />
              </Route>
              <Route path="/teacher" element={<Only role="teacher" />}>
                <Route path="dashboard" element={<TeacherDashboard />} />
                <Route path="course/:id" element={<CoursePage />} />
                <Route path="course/:id/report" element={<CourseReport />} />
                <Route path="session/new" element={<SessionCreate />} />
                <Route path="session/:id" element={<SessionPage />} />
              </Route>
              <Route path="/student" element={<Only role="student" />}>
                <Route path="dashboard" element={<StudentDashboard />} />
                <Route path="course/:id" element={<CoursePage />} />
                <Route path="join" element={<StudentJoin />} />
                <Route path="history" element={<StudentHistory />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </Layout>
    </ConfirmProvider>
  );
}
