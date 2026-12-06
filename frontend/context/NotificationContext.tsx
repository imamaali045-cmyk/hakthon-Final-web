import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { notificationApi } from '../services/api';
import { useAuth } from './AuthContext';
import type { AppNotification } from '../types';

type BookingListener = () => void;

const NOTIFICATION_POLL_INTERVAL_MS = 4000;

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  liveBanner: AppNotification | null;
  dismissBanner: () => void;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  subscribeBookingEvents: (listener: BookingListener) => () => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveBanner, setLiveBanner] = useState<AppNotification | null>(null);
  const bookingListenersRef = useRef<Set<BookingListener>>(new Set());
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const refreshNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await notificationApi.list();
      const seen = new Set<string>();
      const unique = data.notifications.filter((item) => {
        const id = String(item._id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });

      if (initializedRef.current) {
        const newlyArrived = unique.filter(
          (item) => !seenNotificationIdsRef.current.has(String(item._id))
        );
        if (newlyArrived.length > 0) {
          const newestUnread = newlyArrived.find((item) => !item.isRead) || newlyArrived[0];
          if (newestUnread) {
            setLiveBanner(newestUnread);
          }
          const hasBookingOrPaymentUpdate = newlyArrived.some(
            (item) =>
              item.type === 'booking_created' ||
              item.type === 'booking_status' ||
              item.type === 'payment_receipt' ||
              item.type === 'provider_verification'
          );
          if (hasBookingOrPaymentUpdate) {
            bookingListenersRef.current.forEach((cb) => cb());
          }
        }
      }

      seenNotificationIdsRef.current = new Set(unique.map((item) => String(item._id)));
      initializedRef.current = true;

      setNotifications(unique);
      setUnreadCount(data.unreadCount);
    } catch {
      // Ignore transient polling errors
    }
  }, [token]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setNotifications([]);
      setUnreadCount(0);
      setLiveBanner(null);
      seenNotificationIdsRef.current = new Set();
      initializedRef.current = false;
      return;
    }

    refreshNotifications();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        refreshNotifications();
      }
    }, NOTIFICATION_POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshNotifications();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, token, refreshNotifications]);

  useEffect(() => {
    if (!liveBanner) return;
    const timer = window.setTimeout(() => setLiveBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [liveBanner]);

  const markAsRead = useCallback(async (id: string) => {
    const res = await notificationApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount(res.unreadCount);
  }, []);

  const markAllAsRead = useCallback(async () => {
    await notificationApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }, []);

  const subscribeBookingEvents = useCallback((listener: BookingListener) => {
    bookingListenersRef.current.add(listener);
    return () => {
      bookingListenersRef.current.delete(listener);
    };
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        liveBanner,
        dismissBanner: () => setLiveBanner(null),
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        subscribeBookingEvents,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}
