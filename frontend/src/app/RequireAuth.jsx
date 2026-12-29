import { Navigate, useLocation } from 'react-router-dom';
import AccountStatus from '../features/auth/AccountStatus';
import { useAuth } from './AuthProvider';

export const homeFor = (user) => (user.role === 'student' ? '/student/dashboard' : '/teacher/dashboard');

export const hasAccess = (user) => user.role === 'student'
  || (user.role === 'teacher' && user.teacher_status === 'approved');

/**
 * Sends people to the right page. This is only for convenience: the server
 * checks the login, role and ownership on every request.
 */
export default function RequireAuth({ role, children }) {
  const { pathname, search } = useLocation();
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  if (role && !hasAccess(user)) return <AccountStatus user={user} />;
  if (role === 'student' && user.role === role && user.profile_complete === false) return <Navigate to="/profile/edit" replace />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}
