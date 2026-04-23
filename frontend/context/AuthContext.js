import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { clearStorageByBaseKeys } from '../lib/userStorage';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');
        if (token && userData) {
          setUser(JSON.parse(userData));
          // Optionally verify token with backend here
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, []);

  const login = async (email, password) => {
    // Clear all app data before login to prevent data leakage between users
    clearAllAppData();
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
    router.push('/dashboard');
  };

  const signup = async (email, password, name) => {
    // Clear all app data before signup to prevent data leakage between users
    clearAllAppData();
    const { data } = await api.post('/auth/signup', { email, password, name });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
    router.push('/dashboard');
  };

  const logout = () => {
    // Clear all app data to prevent data leakage
    clearAllAppData();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    router.push('/login');
  };

  // Clear all app-specific localStorage data
  const clearAllAppData = () => {
    clearStorageByBaseKeys([
      'STUDY_SESSIONS_V1',
      'EXAM_PREP_DATA_V1',
      'DAILY_DISTRACTIONS_V1',
      'HABIT_HISTORY_V1',
      'HABIT_LOCKS_V1',
      'PROFILE_BADGES_V1',
      'RESULTS_DATA_V1',
      'TIME_ENTRIES_V1',
      'TIME_TRACKER_STATE_V1'
    ]);
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
