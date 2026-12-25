import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedUser = localStorage.getItem('ims_user');
      const token = localStorage.getItem('ims_token');
      if (!storedUser || !token) {
        setLoading(false);
        return;
      }
      try {
        setUser(JSON.parse(storedUser));
        const res = await API.get('/auth/me');
        if (res.data?.user) {
          const u = res.data.user;
          const normalized = {
            id: u.id ?? u.Users_ID,
            username: u.username ?? u.Username,
            role: u.role ?? u.Roles,
          };
          setUser(normalized);
          localStorage.setItem('ims_user', JSON.stringify(normalized));
        }
      } catch {
        localStorage.removeItem('ims_token');
        localStorage.removeItem('ims_user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, []);

  const login = async (username, password) => {
    const res = await API.post('/auth/login', { username, password });
    const { token, user: userData } = res.data;
    localStorage.setItem('ims_token', token);
    localStorage.setItem('ims_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('ims_token');
    localStorage.removeItem('ims_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, isAdmin: user?.role === 'Admin' }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
