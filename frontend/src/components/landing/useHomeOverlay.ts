'use client';

import { useEffect, useState } from 'react';

// بازه‌ای که لایه‌های شناور را با یک ورودی تاریخچهٔ هم‌آدرس مدیریت می‌کنیم
// (دکمهٔ Back اندروید/مرورگر فقط لایه را می‌بندد، نه اینکه از صفحه خارج شود).
const overlayRange = '(max-width: 1279px)';

export function useHomeOverlay(id: string, enabled = true) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const sync = () => setOpen(history.state?.homeLayers?.includes(id) ?? false);
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [enabled, id]);

  const change = (next: boolean) => {
    const state = history.state ?? {};
    const layers: string[] = state.homeLayers ?? [];
    if (next && enabled && !layers.includes(id) && matchMedia(overlayRange).matches) {
      history.pushState({ ...state, homeLayers: [...layers, id] }, '');
    } else if (!next && layers.includes(id)) {
      // لایه از ورودی فعلی حذف می‌شود؛ عمداً از history.back() استفاده نمی‌کنیم تا با
      // ناوبری داخلی Next.js (که همان لحظه pushState می‌کند) تعارض پیدا نکند.
      history.replaceState({ ...state, homeLayers: layers.filter(layer => layer !== id) }, '');
    }
    setOpen(next);
  };

  return [open, change] as const;
}
