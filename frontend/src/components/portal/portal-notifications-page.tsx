"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Bell, Check, Clock3, FileText, RefreshCw } from "lucide-react";
import {
  notificationService,
  NotificationType,
  UserNotification,
} from "@/services/notification.service";
import { PortalCard } from "@/components/portal/ui/portal-card";

const notificationsQueryKey = ["portal-notifications"];

const notificationMeta: Record<NotificationType, { label: string; icon: typeof Bell; color: string }> = {
  [NotificationType.System]: {
    label: "اطلاع‌رسانی",
    icon: Bell,
    color: "bg-slate-100 text-slate-600",
  },
  [NotificationType.Assessment]: {
    label: "گزارش جدید",
    icon: FileText,
    color: "bg-indigo-50 text-indigo-700",
  },
  [NotificationType.Reminder]: {
    label: "یادآوری",
    icon: Clock3,
    color: "bg-amber-50 text-amber-700",
  },
  [NotificationType.Alert]: {
    label: "هشدار سلامت",
    icon: AlertTriangle,
    color: "bg-rose-50 text-rose-700",
  },
};

export function PortalNotificationsPage() {
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedType, setSelectedType] = useState("all");
  const notificationsQuery = useQuery({
    queryKey: notificationsQueryKey,
    queryFn: () => notificationService.getMyNotifications(false),
  });

  const markAsRead = useMutation({
    mutationFn: (notificationId: number) => notificationService.markAsRead(notificationId),
    onSuccess: (_, notificationId) => {
      queryClient.setQueryData<UserNotification[]>(notificationsQueryKey, (notifications) =>
        notifications?.map((notification) =>
          notification.id === notificationId ? { ...notification, isRead: true } : notification
        )
      );
      window.dispatchEvent(new Event("notifications:refresh"));
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.setQueryData<UserNotification[]>(notificationsQueryKey, (notifications) =>
        notifications?.map((notification) => ({ ...notification, isRead: true }))
      );
      window.dispatchEvent(new Event("notifications:refresh"));
    },
  });

  const notifications = useMemo(() => {
    return [...(notificationsQuery.data ?? [])]
      .filter((notification) => !unreadOnly || !notification.isRead)
      .filter((notification) => selectedType === "all" || String(notification.type) === selectedType)
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  }, [notificationsQuery.data, selectedType, unreadOnly]);

  const unreadCount = (notificationsQuery.data ?? []).filter((notification) => !notification.isRead).length;

  return (
    <div className="space-y-5 px-4 pb-6 pt-2 sm:space-y-6 md:px-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-teal-700">مرکز پیام‌ها</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">اعلان‌ها</h1>
          <p className="mt-2 text-sm text-slate-500">یادآوری‌ها و پیام‌های مرتبط با مراقبت شما</p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800">
          {unreadCount.toLocaleString("fa-IR")} خوانده‌نشده
        </span>
      </header>

      <PortalCard className="flex flex-wrap items-center justify-between gap-3 border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="notification-type-filter">نوع اعلان</label>
          <select
            id="notification-type-filter"
            value={selectedType}
            onChange={(event) => setSelectedType(event.target.value)}
            className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-700 outline-none focus:border-teal-400"
          >
            <option value="all">همه دسته‌ها</option>
            {Object.entries(notificationMeta).map(([type, meta]) => (
              <option key={type} value={type}>{meta.label}</option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={unreadOnly}
            onClick={() => setUnreadOnly((value) => !value)}
            className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition ${
              unreadOnly
                ? "border-teal-200 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            فقط خوانده‌نشده‌ها
          </button>
        </div>
        <button
          type="button"
          onClick={() => markAllAsRead.mutate()}
          disabled={unreadCount === 0 || markAllAsRead.isPending}
          className="min-h-11 rounded-xl px-3 text-sm font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {markAllAsRead.isPending ? "در حال انجام..." : "خواندن همه"}
        </button>
      </PortalCard>

      {notificationsQuery.isPending ? (
        <div className="space-y-3" aria-label="در حال بارگذاری اعلان‌ها">
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
          <div className="h-28 animate-pulse rounded-2xl bg-white" />
        </div>
      ) : notificationsQuery.isError ? (
        <PortalCard role="alert" className="border border-rose-100 bg-rose-50 p-6 text-center">
          <p className="text-sm font-bold text-rose-800">دریافت اعلان‌ها انجام نشد.</p>
          <button
            type="button"
            onClick={() => void notificationsQuery.refetch()}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-rose-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            تلاش دوباره
          </button>
        </PortalCard>
      ) : notifications.length === 0 ? (
        <PortalCard className="border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-slate-700">اعلانی برای این فیلتر وجود ندارد</p>
          <p className="mt-1 text-xs text-slate-500">با دریافت پیام جدید، اینجا نمایش داده می‌شود.</p>
        </PortalCard>
      ) : (
        <section className="space-y-3" aria-label="فهرست اعلان‌ها">
          {notifications.map((notification) => {
            const meta = notificationMeta[notification.type] ?? notificationMeta[NotificationType.System];
            const Icon = meta.icon;

            return (
              <PortalCard
                key={notification.id}
                className={`border bg-white p-4 shadow-sm ${
                  notification.isRead ? "border-slate-100" : "border-teal-200 ring-1 ring-teal-50"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${meta.color}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-black text-slate-900">{notification.title}</h2>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                        {meta.label}
                      </span>
                      {!notification.isRead && (
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800">
                          جدید
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">{notification.message}</p>
                    <time
                      className="mt-2 block text-xs text-slate-400"
                      dateTime={notification.createdAt}
                    >
                      {new Intl.DateTimeFormat("fa-IR", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Tehran",
                      }).format(new Date(notification.createdAt))}
                    </time>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {notification.link && (
                        <Link
                          href={notification.link}
                          onClick={() => {
                            if (!notification.isRead) markAsRead.mutate(notification.id);
                          }}
                          className="inline-flex min-h-10 items-center rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-800 hover:bg-teal-100"
                        >
                          مشاهده جزئیات
                        </Link>
                      )}
                      {!notification.isRead && (
                        <button
                          type="button"
                          onClick={() => markAsRead.mutate(notification.id)}
                          disabled={markAsRead.isPending}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          خواندم
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </PortalCard>
            );
          })}
        </section>
      )}
    </div>
  );
}
