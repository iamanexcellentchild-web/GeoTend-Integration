import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthProvider';
import { listAnnouncements } from '../lib/api';
import * as store from '../lib/offlineStore';
import { useLoad } from '../lib/useLoad';

const POLL_MS = 60_000;

export default function Navbar() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [seen, setSeen] = useState(() => store.get('seen', []));
  const { data } = useLoad(() => listAnnouncements(), [user.id], { cacheKey: 'notifications', interval: POLL_MS });
  const announcements = data ?? [];
  const unreadCount = announcements.filter((a) => !seen.includes(a.id)).length;
  const menuRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const openNotifications = () => {
    if (!notifOpen) {
      const ids = announcements.map((a) => a.id);
      store.set('seen', ids);
      setSeen(ids);
    }
    setNotifOpen(!notifOpen);
  };

  const handleLogout = () => {
    const waiting = store.getQueue().length;
    if (waiting && !window.confirm(`${waiting} saved announcement(s) have not been published. Log out and lose them?`)) return;
    signOut();
  };

  const displayName = user.display_name;
  const initial = displayName?.[0]?.toUpperCase() || '?';

  return (
    <div className="app-navbar">
      <div className="app-navbar-left">
        <span className="app-navbar-avatar">{initial}</span>
        <span className="app-navbar-name">{displayName}</span>
      </div>

      <div className="app-navbar-right">
        <div className="app-navbar-notif" ref={notifRef}>
          <button
            type="button"
            className="app-navbar-icon-btn"
            onClick={openNotifications}
            aria-label={`Notifications, ${unreadCount} unread`}
          >
            🔔
            {unreadCount > 0 && <span className="app-navbar-badge">{unreadCount}</span>}
          </button>
          {notifOpen && (
            <div className="app-navbar-dropdown app-navbar-notif-dropdown">
              <div className="app-navbar-dropdown-header">Announcements</div>
              {announcements.length === 0 ? (
                <div className="app-navbar-dropdown-empty">Nothing yet</div>
              ) : (
                announcements.slice(0, 8).map((a) => (
                  <Link
                    className="app-navbar-notif-item" key={a.id}
                    to={`/${user.role}/course/${a.course_id}`} onClick={() => setNotifOpen(false)}
                  >
                    <strong>{a.title}</strong>
                    <span className="muted">{a.course_code}</span>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        <div className="app-navbar-menu" ref={menuRef}>
          <button
            type="button"
            className="app-navbar-icon-btn app-navbar-hamburger"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menu"
          >
            <span />
            <span />
            <span />
          </button>
          {menuOpen && (
            <div className="app-navbar-dropdown app-navbar-menu-dropdown">
              <Link to="/profile/edit" className="app-navbar-dropdown-link" onClick={() => setMenuOpen(false)}>
                Edit profile
              </Link>
              <button type="button" className="app-navbar-dropdown-link app-navbar-logout" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
