import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { appConfig, validateCloudConfig } from '../config.js';
import { authenticateDemoUser, dataApi } from '../services/dataApi.js';
import { getOidcUser, startOidcLogin, startOidcLogout } from '../services/authService.js';

const AuthContext = createContext(null);
const SESSION_KEY = 'shawarma-stage5-demo-session';

function readDemoSession() {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(appConfig.isCloud ? null : readDemoSession);
  const [loading, setLoading] = useState(appConfig.isCloud);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      if (!appConfig.isCloud) return;
      const missing = validateCloudConfig();
      if (missing.length) {
        setAuthError(`Missing cloud settings: ${missing.join(', ')}`);
        setLoading(false);
        return;
      }

      try {
        const oidcUser = await getOidcUser();
        if (!oidcUser) return;
        const profile = await dataApi.me();
        if (!cancelled) setUser(profile);
      } catch (error) {
        if (!cancelled) setAuthError(error.message || 'Could not restore the session.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initialize();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (appConfig.isCloud) return;
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  }, [user]);

  async function login(email, password, returnTo = '/dashboard') {
    setAuthError('');

    if (appConfig.isCloud) {
      await startOidcLogin(returnTo);
      return { ok: true, redirecting: true };
    }

    const match = await authenticateDemoUser(email, password);
    if (!match) return { ok: false, message: 'Incorrect email, password, or the account is disabled.' };

    setUser(match);
    return { ok: true };
  }

  const completeCloudLogin = useCallback(async () => {
    const profile = await dataApi.me();
    setUser(profile);
    return profile;
  }, []);

  async function logout() {
    setUser(null);
    if (appConfig.isCloud) await startOidcLogout();
  }

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      isCloudAuth: appConfig.isCloud,
      login,
      logout,
      completeCloudLogin,
      setAuthError,
    }),
    [user, loading, authError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
