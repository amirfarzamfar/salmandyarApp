"use client";

import { Toaster } from "react-hot-toast";

export function ToastProvider() {
  return (
    <Toaster
      position="top-center"
      reverseOrder={false}
      toastOptions={{
        // رنگ‌ها از توکن‌های معنایی تم خوانده می‌شوند تا در حالت روشن و تاریک
        // به‌صورت خودکار هماهنگ بمانند (react-hot-toast استایل را درون‌خطی اعمال می‌کند).
        style: {
          background: 'var(--surface-elevated)',
          color: 'var(--foreground)',
          fontFamily: 'var(--font-vazirmatn)',
          borderRadius: '1rem',
          boxShadow: '0 10px 30px -10px rgba(0,0,0,0.35)',
          border: '1px solid var(--border)',
          padding: '12px 16px',
          fontSize: '0.875rem',
          fontWeight: 600,
        },
        success: {
          iconTheme: {
            primary: 'var(--success)',
            secondary: 'var(--surface-elevated)',
          },
        },
        error: {
          iconTheme: {
            primary: 'var(--destructive)',
            secondary: 'var(--surface-elevated)',
          },
        },
      }}
    />
  );
}
