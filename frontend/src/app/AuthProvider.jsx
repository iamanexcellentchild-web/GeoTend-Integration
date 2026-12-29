import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../lib/api';
import { refreshSession, setAccessToken, setSessionEndHandler } from '../lib/apiClient';
import * as store from '../lib/offlineStore';
import { queryClient } from '../lib/useLoad';

const AuthContext = createContext(null);
const LOGOUT_PENDING = 'geotend-logout-pending';

export const useAuth = () => useContext(AuthContext);

/** Finish a logout that was requested while offline. */
async function finishPendingLogout() {
  if (!localStorage.getItem(LOGOUT_PENDING)) return false;
  await api.logout();
  localStorage.removeItem(LOGOUT_PENDING);
  return true;
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [ready, setReady] = useState(false);

  // The role always comes from the server's answer, never from a form.
  const setUser = useCallback((next) => {
    if (next) store.saveUser(next);
    else {
      store.forgetUser();
      queryClient.clear();
    }
    setUserState(next);
  }, []);

  const restore = useCallback(async () => {
    try {
      if (await finishPendingLogout()) return;
      await refreshSession();
      setUser(await api.getMe());
    } catch (error) {
      if (!error.isNetwork) setUser(null);
      else if (!localStorage.getItem(LOGOUT_PENDING)) setUserState(store.getUser());
    }
  }, [setUser]);

  useEffect(() => {
    setSessionEndHandler(() => setUser(null));
    restore().finally(() => setReady(true));
    window.addEventListener('online', restore);
    return () => window.removeEventListener('online', restore);
  }, [restore, setUser]);

  const signIn = useCallback((result) => {
    localStorage.removeItem(LOGOUT_PENDING);
    setAccessToken(result.access);
    setUser(result.user);
  }, [setUser]);

  const signOut = useCallback(async () => {
    localStorage.setItem(LOGOUT_PENDING, '1');
    try {
      await finishPendingLogout();
    } catch {
      // Offline: the login cookie is cleared as soon as we reconnect.
    }
    setAccessToken(null);
    store.clearAll();
    queryClient.clear();
    setUserState(null);
  }, []);

  const value = useMemo(
    () => ({ user, ready, signIn, signOut, setUser }),
    [user, ready, signIn, signOut, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
