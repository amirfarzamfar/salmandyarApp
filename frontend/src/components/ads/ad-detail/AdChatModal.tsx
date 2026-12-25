'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, MessageSquareMore, X } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { adMarketplaceService } from '@/services/ad-marketplace.service';
import { AdMarketplaceRealtimeProvider } from '@/components/ads/marketplace/AdMarketplaceRealtime';
import { AdMarketplaceChatPanel } from '@/components/ads/marketplace/AdMarketplaceChatPanel';

interface AdChatModalProps {
  open: boolean;
  onClose: () => void;
  /** شناسهٔ آگهی که باید گفت‌وگوی مربوط به آن باز شود. */
  adListingId: string;
}

type LookupState = 'loading' | 'ready' | 'empty';

/**
 * گفت‌وگوی درون‌صفحه‌ای همان آگهی.
 *
 * با کلیک روی «چت» (پس از احراز هویت) باز می‌شود، گفت‌وگوی موجود همان آگهی را می‌یابد و
 * آن را بدون ساخت گفت‌وگوی تکراری و بدون ترک صفحهٔ آگهی نمایش می‌دهد. اگر گفت‌وگویی
 * وجود نداشته باشد پیام راهنما نمایش داده می‌شود.
 */
export function AdChatModal({ open, onClose, adListingId }: AdChatModalProps) {
  const { user } = useUser();
  const [state, setState] = useState<LookupState>('loading');
  const [conversationId, setConversationId] = useState<string | null>(null);

  // هنگام بستن، وضعیت برای بازکردن بعدی تازه می‌شود.
  const handleClose = useCallback(() => {
    setState('loading');
    setConversationId(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open || !user?.id) return;
    let active = true;

    adMarketplaceService
      .getConversations()
      .then((conversations) => {
        if (!active) return;
        const match = conversations.find((item) => item.adListingId === adListingId);
        if (match) {
          setConversationId(match.id);
          setState('ready');
        } else {
          setState('empty');
        }
      })
      .catch(() => {
        if (active) setState('empty');
      });

    return () => {
      active = false;
    };
  }, [open, adListingId, user?.id]);

  if (typeof document === 'undefined') return null;

  // رندر در ریشهٔ document: مودال از stacking context والدها (مثل نوار اقدام موبایل با z-40)
  // خارج می‌شود تا در موبایل تمام‌صفحه و بالای نوبار نمایش داده شود.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={handleClose}
          role="presentation"
        >
          <motion.div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.98 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            onClick={(event) => event.stopPropagation()}
            className="flex h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:h-[80vh] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
                <MessageSquareMore size={18} className="text-teal-600" />
                گفت‌وگوی این آگهی
              </h2>
              <button
                type="button"
                onClick={handleClose}
                aria-label="بستن"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden p-3">
              {state === 'loading' ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : state === 'ready' && conversationId && user?.id ? (
                <AdMarketplaceRealtimeProvider>
                  <AdMarketplaceChatPanel
                    conversationId={conversationId}
                    currentUserId={user.id}
                    className="h-full"
                  />
                </AdMarketplaceRealtimeProvider>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <MessageSquareMore size={22} />
                  </span>
                  <p className="text-sm leading-7 text-slate-500">
                    هنوز گفت‌وگویی برای این آگهی ندارید. برای شروع گفت‌وگو، «ثبت درخواست» را از همین صفحه انجام دهید.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
