import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppNotification, User, UserRole } from '../types';
import { authService } from '../services/authService';
import { notificationService } from '../services/notificationService';
import { ensureSeedInitialized } from '../services/storageService';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  refreshTick: number;
  triggerRefresh: () => void;
  loginWithEmail: (email: string, password: string) => { success: boolean; error?: string };
  demoLogin: (role: UserRole) => void;
  logout: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadNotifications = useCallback((currentUser: User | null) => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    setNotifications(notificationService.getNotificationsForUser(currentUser));
  }, []);

  useEffect(() => {
    ensureSeedInitialized();
    const sessionUser = authService.getCurrentUser();
    setUser(sessionUser);
    loadNotifications(sessionUser);
    setLoading(false);
  }, [loadNotifications]);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
    const current = authService.getCurrentUser();
    setUser(current);
    loadNotifications(current);
  }, [loadNotifications]);

  const loginWithEmail = (email: string, password: string) => {
    const res = authService.loginWithEmail(email, password);
    if (res.success && res.user) {
      setUser(res.user);
      loadNotifications(res.user);
    }
    return { success: res.success, error: res.error };
  };

  const demoLogin = (role: UserRole) => {
    const u = authService.demoLoginByRole(role);
    if (u) {
      setUser(u);
      loadNotifications(u);
    }
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    setNotifications([]);
  };

  const markNotificationRead = (id: string) => {
    if (!user) return;
    notificationService.markAsRead(id, user.id);
    loadNotifications(user);
  };

  const markAllNotificationsRead = () => {
    if (!user) return;
    notificationService.markAllAsRead(user);
    loadNotifications(user);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadCount,
        refreshTick,
        triggerRefresh,
        loginWithEmail,
        demoLogin,
        logout,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
