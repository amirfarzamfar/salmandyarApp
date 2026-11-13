'use client';

import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { Bell, Clock, AlertTriangle, FileText } from 'lucide-react';
import { notificationService, UserNotification, NotificationType } from '@/services/notification.service';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';

interface NotificationCenterProps {
    appearance?: 'dashboard' | 'portal';
}

export function NotificationCenter({ appearance = 'dashboard' }: NotificationCenterProps) {
    const [notifications, setNotifications] = useState<UserNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
    const router = useRouter();

    const updateDropdownPosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;
        const viewportHeight = window.innerHeight;
        const isMobile = viewportWidth < 640;
        const width = Math.min(isMobile ? viewportWidth - 24 : 384, viewportWidth - 24);
        const left = isMobile
            ? 12
            : Math.max(12, Math.min(rect.left, viewportWidth - width - 12));
        const top = Math.min(rect.bottom + 8, Math.max(12, viewportHeight - 220));

        setDropdownPosition({
            top,
            left,
            width,
            maxHeight: Math.max(160, viewportHeight - top - 12),
        });
    }, []);

    const fetchUnreadCount = useCallback(async () => {
        try {
            const count = await notificationService.getUnreadCount();
            setUnreadCount(count);
        } catch {
            console.error('Failed to fetch notification count');
        }
    }, []);

    const fetchNotifications = useCallback(async () => {
        setLoading(true);
        try {
            const data = await notificationService.getMyNotifications(true);
            setNotifications(dedupeNotifications(data));
        } catch {
            console.error('Failed to fetch notifications');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timeout = window.setTimeout(() => void fetchUnreadCount(), 0);
        const interval = setInterval(fetchUnreadCount, 60000); // Poll every minute
        return () => {
            window.clearTimeout(timeout);
            clearInterval(interval);
        };
    }, [fetchUnreadCount]);

    useEffect(() => {
        const handleRefresh = () => {
            fetchUnreadCount();
            if (isOpen) fetchNotifications();
        };
        window.addEventListener('notifications:refresh', handleRefresh);
        return () => window.removeEventListener('notifications:refresh', handleRefresh);
    }, [fetchNotifications, fetchUnreadCount, isOpen]);

    useLayoutEffect(() => {
        if (!isOpen) return;

        updateDropdownPosition();
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };
        window.addEventListener('resize', updateDropdownPosition);
        window.addEventListener('scroll', updateDropdownPosition, true);
        document.addEventListener('keydown', handleEscape);

        return () => {
            window.removeEventListener('resize', updateDropdownPosition);
            window.removeEventListener('scroll', updateDropdownPosition, true);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen, updateDropdownPosition]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            const target = event.target as Node;
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(target) &&
                !panelRef.current?.contains(target)
            ) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, []);

    const toggleDropdown = () => {
        if (isOpen) {
            setIsOpen(false);
            return;
        }

        void fetchNotifications();
        setIsOpen(true);
    };

    const isPortalVitalAlert = (notification: UserNotification) =>
        appearance === 'portal'
        && notification.type === NotificationType.Alert
        && notification.title.includes('علائم حیاتی')
        && Boolean(notification.referenceId);

    const isPortalMedicationAlert = (notification: UserNotification) =>
        appearance === 'portal'
        && notification.type === NotificationType.Alert
        && !notification.title.includes('موجودی')
        && (notification.title.includes('دارو') || notification.title.includes('کاردکس'))
        && Boolean(notification.referenceId);

    const getNotificationLink = (notification: UserNotification) => {
        if (isPortalVitalAlert(notification)) {
            return `/portal?vitalId=${notification.referenceId}`;
        }

        if (isPortalMedicationAlert(notification)) {
            return `/portal?doseId=${notification.referenceId}`;
        }

        return notification.link;
    };

    const markNotificationAsSeen = async (notificationId: number) => {
        try {
            await notificationService.markAsRead(notificationId);
            setNotifications(prev => prev.filter(n => n.id !== notificationId));
            void fetchUnreadCount();
        } catch (error) {
            console.error('Failed to mark as read', error);
        }
    };

    const markAllNotificationsAsSeen = async () => {
        if (markingAll || unreadCount === 0) return;
        setMarkingAll(true);
        try {
            await notificationService.markAllAsRead();
            setNotifications([]);
            setUnreadCount(0);
            window.dispatchEvent(new Event('notifications:refresh'));
        } catch (error) {
            console.error('Failed to mark all as read', error);
        } finally {
            setMarkingAll(false);
        }
    };

    const handleNotificationClick = async (notification: UserNotification) => {
        if (!notification.isRead) {
            await markNotificationAsSeen(notification.id);
        }

        const destination = getNotificationLink(notification);
        if (destination) {
            router.push(destination);
            setIsOpen(false);
        }
    };

    const getIcon = (type: NotificationType) => {
        switch (type) {
            case NotificationType.Assessment: return <FileText className="w-5 h-5 text-teal-400" />;
            case NotificationType.Alert: return <AlertTriangle className="w-5 h-5 text-red-400" />;
            case NotificationType.Reminder: return <Clock className="w-5 h-5 text-yellow-400" />;
            default: return <Bell className="w-5 h-5 text-blue-400" />;
        }
    };

    const triggerClassName = appearance === 'portal'
        ? 'relative inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-gray-400 shadow-soft-sm transition-all duration-300 hover:bg-medical-50 hover:text-medical-600 hover:shadow-soft-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2'
        : 'relative p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors';

    const headerClassName = appearance === 'portal'
        ? 'flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-white p-3'
        : 'flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-800/50 p-3';

    return (
        <div className={`relative ${appearance === 'portal' ? 'z-[95]' : ''}`} ref={dropdownRef}>
            <button
                onClick={toggleDropdown}
                ref={triggerRef}
                className={triggerClassName}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label={`اعلان‌ها${unreadCount > 0 ? `، ${unreadCount} خوانده‌نشده` : ''}`}
            >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                        {unreadCount > 99 ? '۹۹+' : unreadCount.toLocaleString('fa-IR')}
                    </span>
                )}
            </button>

            {isOpen && dropdownPosition && typeof document !== 'undefined' && createPortal(
                <div
                    ref={panelRef}
                    role="dialog"
                    aria-label="اعلان‌ها"
                    className={`fixed z-[120] flex flex-col overflow-hidden shadow-2xl ${appearance === 'portal' ? 'rounded-2xl border border-gray-200 bg-white' : 'rounded-xl border border-slate-700 bg-slate-900'}`}
                    style={{
                        top: dropdownPosition.top,
                        left: dropdownPosition.left,
                        width: dropdownPosition.width,
                        maxHeight: dropdownPosition.maxHeight,
                    }}
                >
                    <div className={headerClassName}>
                        <h3 className={`font-bold text-sm ${appearance === 'portal' ? 'text-gray-900' : 'text-white'}`}>اعلان‌ها</h3>
                        <div className="flex items-center gap-2">
                            {unreadCount > 0 && (
                                <span className={`whitespace-nowrap text-xs ${appearance === 'portal' ? 'text-teal-700' : 'text-teal-400'}`}>
                                    {unreadCount.toLocaleString('fa-IR')} خوانده‌نشده
                                </span>
                            )}
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => void markAllNotificationsAsSeen()}
                                    disabled={markingAll}
                                    className={`min-h-10 rounded-full border px-3 py-1 text-[11px] font-medium transition disabled:opacity-50 ${appearance === 'portal' ? 'border-gray-200 text-gray-600 hover:bg-gray-100' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                                >
                                    {markingAll ? 'در حال انجام...' : 'خواندن همه'}
                                </button>
                            )}
                        </div>
                    </div>
                    
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                        {loading ? (
                            <div className={`p-4 text-center text-sm ${appearance === 'portal' ? 'text-gray-500' : 'text-slate-500'}`}>در حال بارگذاری...</div>
                        ) : notifications.length === 0 ? (
                            <div className={`p-8 text-center text-sm flex flex-col items-center ${appearance === 'portal' ? 'text-gray-500' : 'text-slate-500'}`}>
                                <Bell className="w-8 h-8 mb-2 opacity-20" />
                                اعلانی وجود ندارد
                            </div>
                        ) : (
                            <div className={appearance === 'portal' ? 'divide-y divide-gray-100' : 'divide-y divide-slate-800'}>
                                {notifications.map(notification => (
                                    <div 
                                        key={notification.id}
                                        onClick={() => void handleNotificationClick(notification)}
                                        className={`flex min-w-0 gap-2.5 p-3 transition-colors sm:gap-3 sm:p-4 ${getNotificationLink(notification) ? 'cursor-pointer' : 'cursor-default'} ${appearance === 'portal' ? 'hover:bg-gray-50' : 'hover:bg-slate-800/50'} ${!notification.isRead ? (appearance === 'portal' ? 'bg-red-50/30' : 'bg-slate-800/20') : ''}`}
                                    >
                                        <div className="mt-1 flex-shrink-0">
                                            {getIcon(notification.type)}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="mb-1 flex min-w-0 items-start justify-between gap-2">
                                                <p className={`min-w-0 flex-1 whitespace-normal break-words text-sm font-medium leading-6 ${appearance === 'portal' ? (!notification.isRead ? 'text-gray-900' : 'text-gray-700') : (!notification.isRead ? 'text-white' : 'text-slate-300')}`}>
                                                    {notification.title}
                                                </p>
                                                {!notification.isRead && (
                                                    <span className="w-2 h-2 bg-teal-500 rounded-full flex-shrink-0 mt-1.5"></span>
                                                )}
                                            </div>
                                            <p className={`mb-1 whitespace-pre-wrap break-words text-xs leading-6 ${appearance === 'portal' ? 'text-gray-600' : 'text-slate-300'}`}>
                                                {notification.message}
                                            </p>
                                            <p className={`break-words text-[10px] leading-5 ${appearance === 'portal' ? 'text-gray-500' : 'text-slate-400'}`}>
                                                {new Date(notification.createdAt).toLocaleString('fa-IR')}
                                            </p>
                                            <div className="mt-3 flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        void markNotificationAsSeen(notification.id);
                                                    }}
                                                    className={`min-h-10 rounded-full border px-3 py-1 text-[11px] font-medium transition ${appearance === 'portal' ? 'border-gray-200 text-gray-600 hover:bg-gray-100' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                                                >
                                                    رويت شد
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            , document.body)}
        </div>
    );
}

function dedupeNotifications(items: UserNotification[]) {
    const grouped = new Map<string, UserNotification>();

    for (const item of items) {
        const isLowStock = item.title.includes('موجودی دارو');
        const key = isLowStock ? `${item.referenceId ?? item.id}|${item.title}` : `${item.id}`;
        const existing = grouped.get(key);

        if (!existing || new Date(item.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
            grouped.set(key, item);
        }
    }

    return Array.from(grouped.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
