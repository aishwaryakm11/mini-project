import {hydrate} from '../services/workspace.js';
/**
 * useAuth.jsx — src/hooks/useAuth.jsx
 *
 * AuthProvider: wraps the app and owns the single auth state.
 * useAuth():    hook for any component to read user, loading, and call
 *               login() / register() / logout().
 *
 * Session restore on mount:
 *   If an access_token exists in localStorage, call GET /api/auth/me
 *   to hydrate the user object.  On any failure, clear tokens (the
 *   apiClient will have already redirected on UNAUTHENTICATED — here we
 *   just ensure the state is clean if me() throws for any other reason).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {clearDrafts} from '../services/draftStore.js';
import { tokenStore } from '../services/apiClient.js';
import * as authService from '../services/authService.js';

/** @type {React.Context<AuthContextValue>} */
const AuthContext = createContext(null);

/**
 * @typedef {Object} AuthContextValue
 * @property {{ role: string, full_name: string, email: string, student_id: string|null } | null} user
 * @property {boolean} loading   — true while the initial session restore is in progress
 * @property {function} login    — async (email, password) → user object
 * @property {function} register — async ({ usn, email, phone, password }) → registration data
 * @property {function} logout   — async () → void
 */

export function AuthProvider({ children }) {
  const restoring=useRef(false);
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);  // starts true for session restore

  // ── Session restore on mount ───────────────────────────────────────────
  useEffect(() => {
    async function restore() {
      if (!tokenStore.getAccess()) {
        setLoading(false);
        return;
      }
      try {
        const userData = await authService.me();
        await hydrate(userData.student_id);
        setUser(userData);
      } catch {
        // apiClient may have already redirected; just clear state.
        tokenStore.clear();
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    if(!restoring.current){restoring.current=true;restore();}
  }, []);

  // ── login ──────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const data = await authService.login({ email, password });
    tokenStore.setTokens(data.access_token, data.refresh_token);
    await hydrate(data.user.student_id,data.workspace);
    setUser(data.user);
    return data.user;
  }, []);

  // ── register ───────────────────────────────────────────────────────────
  // Returns the registration data; does NOT log the user in (SDD §6.2).
  const register = useCallback(async ({ usn, email, phone, password }) => {
    return await authService.register({ usn, email, phone, password });
  }, []);

  // ── logout ─────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    clearDrafts();hydrate(null);
    try {
      await authService.logout();
    } catch {
      // Ignore server errors — we always clear locally (SDD §6.3).
    } finally {
      tokenStore.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** @returns {AuthContextValue} */
export function useStudentId() {
  return useContext(AuthContext)?.user?.student_id;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
