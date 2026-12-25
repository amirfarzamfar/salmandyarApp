'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { HubConnection } from '@microsoft/signalr';
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from '@/lib/network';
import { getStoredToken } from '@/lib/auth-session';
import { useUser } from '@/components/auth/UserContext';
import type {
  AdMarketplaceIncomingMessage,
  AdMarketplaceReadReceipt,
  AdMarketplaceRequestUpdate,
} from '@/types/ad-marketplace';

type Handler<T> = (payload: T) => void;

interface AdMarketplaceRealtimeContextValue {
  isConnected: boolean;
  /** عضویت در گروه مکالمه برای دریافت پیام‌های زنده. */
  joinConversation: (conversationId: string) => Promise<void>;
  leaveConversation: (conversationId: string) => Promise<void>;
  subscribeMessage: (handler: Handler<AdMarketplaceIncomingMessage>) => () => void;
  subscribeRead: (handler: Handler<AdMarketplaceReadReceipt>) => () => void;
  subscribeRequestUpdate: (handler: Handler<AdMarketplaceRequestUpdate>) => () => void;
}

const noop = () => () => {};

const AdMarketplaceRealtimeContext = createContext<AdMarketplaceRealtimeContextValue>({
  isConnected: false,
  joinConversation: async () => {},
  leaveConversation: async () => {},
  subscribeMessage: noop,
  subscribeRead: noop,
  subscribeRequestUpdate: noop,
});

/**
 * اتصال بلادرنگ مشترک ماژول گفت‌وگوی آگهی (Hub: «/adChatHub»).
 * یک اتصال واحد برای همهٔ مصرف‌کننده‌ها برقرار می‌کند و رویدادها را توزیع می‌نماید؛
 * در صورت قطع/اتصال مجدد، عضویت گروه‌های مکالمه دوباره برقرار می‌شود.
 */
export function AdMarketplaceRealtimeProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useUser();
  const [isConnected, setIsConnected] = useState(false);

  const connectionRef = useRef<HubConnection | null>(null);
  const joinedRef = useRef<Set<string>>(new Set());

  const messageHandlers = useRef<Set<Handler<AdMarketplaceIncomingMessage>>>(new Set());
  const readHandlers = useRef<Set<Handler<AdMarketplaceReadReceipt>>>(new Set());
  const requestHandlers = useRef<Set<Handler<AdMarketplaceRequestUpdate>>>(new Set());

  useEffect(() => {
    if (!isRealtimeEnabled() || !isAuthenticated || !user?.id) {
      return;
    }

    const token = getStoredToken();
    if (!token) {
      return;
    }

    const connection = createHubConnection({
      hubPath: '/adChatHub',
      accessTokenFactory: () => token,
    });
    connectionRef.current = connection;
    let isActive = true;
    let startPromise: Promise<void> | null = null;

    const dispatchMessage = (payload: AdMarketplaceIncomingMessage) => {
      messageHandlers.current.forEach((handler) => handler(payload));
    };
    const dispatchRead = (payload: AdMarketplaceReadReceipt) => {
      readHandlers.current.forEach((handler) => handler(payload));
    };
    const dispatchRequestUpdate = (payload: AdMarketplaceRequestUpdate) => {
      requestHandlers.current.forEach((handler) => handler(payload));
    };

    connection.on('ReceiveAdMarketplaceMessage', dispatchMessage);
    connection.on('ReceiveAdMarketplaceRead', dispatchRead);
    connection.on('ReceiveAdMarketplaceRequestUpdate', dispatchRequestUpdate);

    const joinAll = async () => {
      for (const conversationId of joinedRef.current) {
        try {
          await connection.invoke('JoinConversation', conversationId);
        } catch (err) {
          reportSignalRError('SignalR ad-chat rejoin error', err);
        }
      }
    };

    connection.onreconnected(() => {
      if (!isActive) return;
      setIsConnected(true);
      void joinAll();
    });
    connection.onclose(() => {
      if (isActive) setIsConnected(false);
    });

    const start = async () => {
      try {
        startPromise = connection.start();
        await startPromise;

        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }

        await connection.invoke('JoinMyGroup');
        await joinAll();
        setIsConnected(true);
      } catch (err) {
        if (isActive) {
          reportSignalRError('SignalR ad-chat connection error', err);
        }
      } finally {
        startPromise = null;
      }
    };

    void start();

    return () => {
      isActive = false;
      setIsConnected(false);
      connectionRef.current = null;
      connection.off('ReceiveAdMarketplaceMessage', dispatchMessage);
      connection.off('ReceiveAdMarketplaceRead', dispatchRead);
      connection.off('ReceiveAdMarketplaceRequestUpdate', dispatchRequestUpdate);
      void (async () => {
        await stopHubConnectionSafely(connection, startPromise);
      })();
    };
  }, [isAuthenticated, user?.id]);

  const joinConversation = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    joinedRef.current.add(conversationId);
    const connection = connectionRef.current;
    if (connection) {
      try {
        await connection.invoke('JoinConversation', conversationId);
      } catch (err) {
        reportSignalRError('SignalR ad-chat join error', err);
      }
    }
  }, []);

  const leaveConversation = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    joinedRef.current.delete(conversationId);
    const connection = connectionRef.current;
    if (connection) {
      try {
        await connection.invoke('LeaveConversation', conversationId);
      } catch (err) {
        reportSignalRError('SignalR ad-chat leave error', err);
      }
    }
  }, []);

  const subscribeMessage = useCallback((handler: Handler<AdMarketplaceIncomingMessage>) => {
    messageHandlers.current.add(handler);
    return () => messageHandlers.current.delete(handler);
  }, []);

  const subscribeRead = useCallback((handler: Handler<AdMarketplaceReadReceipt>) => {
    readHandlers.current.add(handler);
    return () => readHandlers.current.delete(handler);
  }, []);

  const subscribeRequestUpdate = useCallback((handler: Handler<AdMarketplaceRequestUpdate>) => {
    requestHandlers.current.add(handler);
    return () => requestHandlers.current.delete(handler);
  }, []);

  const value = useMemo<AdMarketplaceRealtimeContextValue>(
    () => ({
      isConnected,
      joinConversation,
      leaveConversation,
      subscribeMessage,
      subscribeRead,
      subscribeRequestUpdate,
    }),
    [isConnected, joinConversation, leaveConversation, subscribeMessage, subscribeRead, subscribeRequestUpdate],
  );

  return (
    <AdMarketplaceRealtimeContext.Provider value={value}>{children}</AdMarketplaceRealtimeContext.Provider>
  );
}

export function useAdMarketplaceRealtime() {
  return useContext(AdMarketplaceRealtimeContext);
}
