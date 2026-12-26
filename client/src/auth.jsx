import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';
import { api } from './api';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false);
  useEffect(() => {
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const login = (body) =>
    api('/auth/login', { method: 'POST', body });
  const register = (body) =>
    api('/auth/register', { method: 'POST', body });
  const forgotPassword = (body) =>
    api('/auth/forgot-password', { method: 'POST', body });
  const verifyResetCode = (body) =>
    api('/auth/verify-reset-code', { method: 'POST', body });
  const resetPassword = (body) =>
    api('/auth/reset-password', { method: 'POST', body });
  const resendVerification = (body) =>
    api('/auth/resend-verification', { method: 'POST', body });
  const verifyEmail = async (body) => {
    const { user: verifiedUser } = await api('/auth/verify-email', {
      method: 'POST',
      body,
    });
    setUser(verifiedUser);
  };
  const refreshUser = async () => {
    try {
      const { user: nextUser } = await api('/auth/me');
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    }
  };
  const logout = async () => {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
  };
  return (
    <Ctx.Provider
      value={{
        user,
        ready,
        login,
        register,
        forgotPassword,
        verifyResetCode,
        resetPassword,
        resendVerification,
        verifyEmail,
        refreshUser,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
