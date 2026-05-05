import React, { createContext, useContext, useState, useCallback } from 'react';
import API from 'utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ef_user')); } catch { return null; }
  });

  const login = useCallback(async (role, email, password) => {
    const { data } = await API.post(`/auth/${role}/login`, { email, password });
    localStorage.setItem('ef_token', data.token);
    localStorage.setItem('ef_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ef_token');
    localStorage.removeItem('ef_user');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
