import {
  Bell, CirclePlus, CloudOff, History, House, LogOut, QrCode, ShieldCheck, UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useConfirm } from '../components/Confirm';
import Menu from '../components/Menu';
import { listAnnouncements } from '../lib/api';
import * as store from '../lib/offlineStore';
import { useLoad } from '../lib/useLoad';
import { useOnline } from '../lib/useOnline';
import { useAuth } from './AuthProvider';
import { hasAccess } from './RequireAuth';

const TABS = {
  student: [
    ['/student/dashboard', 'Home', House],
    ['/student/join', 'Check in', QrCode],
    ['/student/history', 'History', History],
  ],
  teacher: [
    ['/teacher/dashboard', 'Home', House],
    ['/teacher/session/new', 'New session', CirclePlus],
  ],
};

export default function Layout({ children }) {
  const { user } = useAuth();
  const online = useOnline();
  const ready = user && hasAccess(user);

  return (
    <div className={`shell ${ready ? 'with-tabs' : ''}`}>
      <header className="topbar">
        <Link className="brand" to="/"><img src="/logo.svg" alt="" width="36" height="36" />GeoTend</Link>
        {ready && (
          <nav className="tabs" aria-label="Main">
            {TABS[user.role].map(([to, label, Icon]) => (
              <NavLink key={to} to={to}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>
            ))}
          </nav>
        )}
        <div className="topbar-end">
          {ready && user.role === 'student' && <Notifications />}
          {user && <AccountMenu user={user} />}
        </div>
      </header>
      {!online && (
        <div className="offline-bar" role="status">
          <CloudOff size={18} aria-hidden="true" /> You are offline. Attendance needs a connection.
        </div>
      )}
      <main>{children}</main>
    </div>
  );
}

/** For students only: lecturers would just see their own posts. */
function Notifications() {
  const [seen, setSeen] = useState(() => store.get('seen', []));
  const { data = [] } = useLoad(['announcements'], () => listAnnouncements(), { saved: true, interval: 60_000 });
  const unread = data.filter((item) => !seen.includes(item.id)).length;
  const markSeen = () => {
    const ids = data.map((item) => item.id);
    store.set('seen', ids);
    setSeen(ids);
  };

  return (
    <Menu
      label={`Announcements, ${unread} new`} onOpen={markSeen}
      trigger={<><Bell size={20} aria-hidden="true" />{unread > 0 && <span className="count">{unread}</span>}</>}
    >
      <p className="menu-title">Announcements</p>
      {data.length === 0 && <p className="menu-note">Nothing yet</p>}
      {data.slice(0, 8).map((item) => (
        <Link key={item.id} to={`/student/course/${item.course_id}`}>
          <span><strong>{item.title}</strong><small>{item.course_code}</small></span>
        </Link>
      ))}
    </Menu>
  );
}

function AccountMenu({ user }) {
  const { signOut } = useAuth();
  const confirm = useConfirm();
  const logOut = async () => {
    const waiting = store.getQueue().length;
    if (waiting && !(await confirm({
      title: 'Log out and lose unsent announcements?',
      text: `${waiting} announcement${waiting > 1 ? 's have' : ' has'} not been published yet.`,
      action: 'Log out',
    }))) return;
    signOut();
  };

  return (
    <Menu label="Account" trigger={<span className="avatar">{(user.display_name[0] ?? '?').toUpperCase()}</span>}>
      <p className="menu-title">{user.display_name}<small>{user.email}</small></p>
      <Link to="/profile/edit"><UserRound size={18} aria-hidden="true" />Edit profile</Link>
      <Link to="/privacy"><ShieldCheck size={18} aria-hidden="true" />Your privacy</Link>
      <button type="button" className="danger-text" onClick={logOut}><LogOut size={18} aria-hidden="true" />Log out</button>
    </Menu>
  );
}
