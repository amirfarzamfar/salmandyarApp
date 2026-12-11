'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import {
  Plus, Pencil, Trash2, Save, X, GripVertical, ChevronDown,
  Smartphone, Tablet, Monitor, Loader2, Search, AlertTriangle, CornerDownRight, Link2, Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import adminContentApi, {
  type MenuListItem,
  type MenuDetail,
  type MenuItemNode,
  type MenuLocationValue,
  type MenuLinkTypeValue,
  type ContentSourceItem,
  type UpsertMenuPayload,
} from '@/lib/content-admin-api';
import { MENU_ICON_NAMES, resolveMenuIcon } from '@/lib/menu-icons';
import { serviceSeoProfiles } from '@/lib/data/content-data';
import type { ServiceSeoProfile } from '@/lib/types/content';

/** حداکثر عمق زیرمنو (هم‌راستا با MenuLinkResolver.MaxDepth در بک‌اند). */
const MAX_DEPTH = 2;

type Device = 'mobile' | 'tablet' | 'desktop';

type DrawerMode = 'create' | 'edit';

interface DraftItem {
  id: number;
  parentId: number | null;
  title: string;
  linkType: MenuLinkTypeValue;
  linkUrl: string;
  targetId: number | null;
  targetSlug: string | null;
  iconName: string;
  badgeText: string;
  isActive: boolean;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  openInNewTab: boolean;
  resolvedTitle: string | null;
  contentValid: boolean;
  children: DraftItem[];
}

const LOCATION_LABELS: Record<MenuLocationValue, string> = {
  Header: 'هدر (منوی اصلی)',
  Mobile: 'منوی موبایل',
  Footer: 'منوی فوتر',
};

const LINK_TYPE_LABELS: Record<MenuLinkTypeValue, string> = {
  Custom: 'لینک دلخواه',
  Article: 'مقاله',
  ArticleCategory: 'دسته‌بندی مقالات',
  Disease: 'بیماری',
  City: 'شهر',
  HealthTool: 'ابزار سلامت',
  ServiceLanding: 'لندینگ خدمات',
  Guide: 'راهنما',
  Author: 'نویسنده / پزشک',
  StaticPage: 'صفحه سایت / سئو',
};

const CONTENT_TYPES: MenuLinkTypeValue[] = [
  'Article', 'ArticleCategory', 'Disease', 'City', 'HealthTool', 'ServiceLanding', 'Guide', 'Author',
];

const ALL_LINK_TYPES: MenuLinkTypeValue[] = ['Custom', ...CONTENT_TYPES, 'StaticPage'];

const fa = (v: number | string) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** ساخت شناسه (Key) از عنوان؛ هم‌راستا با NormalizeKey در بک‌اند. */
function normalizeKey(raw: string): string {
  let out = '';
  for (const ch of raw.trim().toLowerCase()) {
    if (/[\p{L}\p{N}]/u.test(ch)) out += ch;
    else if (ch === ' ' || ch === '-' || ch === '_') out += '-';
  }
  return out.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
}

/** ساخت مسیر محتوا بر اساس نوع و نامک (هم‌راستا با MenuLinkResolver). */
function contentPath(type: MenuLinkTypeValue, slug: string): string {
  switch (type) {
    case 'Article': return `/articles/${slug}`;
    case 'ArticleCategory': return `/articles/category/${slug}`;
    case 'Disease': return `/diseases/${slug}`;
    case 'City': return `/cities/${slug}`;
    case 'HealthTool': return `/tools/${slug}`;
    case 'ServiceLanding': return `/services/${slug}`;
    case 'Guide': return `/guides/${slug}`;
    case 'Author': return `/authors/${slug}`;
    default: return '';
  }
}

function draftUrl(node: { linkType: MenuLinkTypeValue; linkUrl: string; targetSlug: string | null }): string {
  if (node.linkType === 'Custom' || node.linkType === 'StaticPage') return node.linkUrl;
  return node.targetSlug ? contentPath(node.linkType, node.targetSlug) : '';
}

let tempIdCounter = -1;
const nextTempId = () => tempIdCounter--;

function toDraft(node: MenuItemNode): DraftItem {
  return {
    id: node.id,
    parentId: node.parentId,
    title: node.title ?? '',
    linkType: node.linkType,
    linkUrl: node.linkUrl ?? '',
    targetId: node.targetId,
    targetSlug: node.targetSlug,
    iconName: node.iconName ?? '',
    badgeText: node.badgeText ?? '',
    isActive: node.isActive,
    showOnMobile: node.showOnMobile,
    showOnTablet: node.showOnTablet,
    showOnDesktop: node.showOnDesktop,
    openInNewTab: node.openInNewTab,
    resolvedTitle: node.resolvedTitle,
    contentValid: node.contentValid,
    children: (node.children ?? []).map(toDraft),
  };
}

function collectIds(items: DraftItem[], acc: Map<number, number | null>, parentId: number | null) {
  for (const item of items) {
    acc.set(item.id, parentId);
    collectIds(item.children, acc, item.id);
  }
}

function cloneTree(items: DraftItem[]): DraftItem[] {
  return items.map((i) => ({ ...i, children: cloneTree(i.children) }));
}

function containsId(node: DraftItem, id: number): boolean {
  if (node.id === id) return true;
  return node.children.some((c) => containsId(c, id));
}

function removeFromTree(items: DraftItem[], id: number): { tree: DraftItem[]; removed: DraftItem | null } {
  let removed: DraftItem | null = null;
  const walk = (nodes: DraftItem[]): DraftItem[] => {
    const out: DraftItem[] = [];
    for (const node of nodes) {
      if (node.id === id) {
        removed = { ...node, children: cloneTree(node.children) };
        continue;
      }
      out.push({ ...node, children: walk(node.children) });
    }
    return out;
  };
  const tree = walk(items);
  return { tree, removed };
}

function findLocation(items: DraftItem[], id: number, parentId: number | null = null): { parentId: number | null; index: number } | null {
  for (let i = 0; i < items.length; i++) {
    if (items[i].id === id) return { parentId, index: i };
    const found = findLocation(items[i].children, id, items[i].id);
    if (found) return found;
  }
  return null;
}

function insertIntoTree(items: DraftItem[], parentId: number | null, index: number, node: DraftItem): DraftItem[] {
  if (parentId === null) {
    const out = items.slice();
    out.splice(index, 0, node);
    return out;
  }
  return items.map((i) => {
    if (i.id === parentId) {
      const children = i.children.slice();
      children.splice(index, 0, node);
      return { ...i, children };
    }
    return { ...i, children: insertIntoTree(i.children, parentId, index, node) };
  });
}

function updateNode(items: DraftItem[], id: number, patch: Partial<DraftItem>): DraftItem[] {
  return items.map((i) => {
    if (i.id === id) return { ...i, ...patch };
    return { ...i, children: updateNode(i.children, id, patch) };
  });
}

function depthOf(items: DraftItem[], id: number, depth = 0): number {
  for (const item of items) {
    if (item.id === id) return depth;
    const d = depthOf(item.children, id, depth + 1);
    if (d >= 0) return d;
  }
  return -1;
}

function validateTree(items: DraftItem[]): string | null {
  for (const item of items) {
    if (item.linkType === 'Custom' || item.linkType === 'StaticPage') {
      if (!item.linkUrl.trim()) return 'برای آیتم‌های «لینک دلخواه / صفحه سایت» وارد کردن لینک الزامی است.';
    } else if (!item.targetId || item.targetId <= 0) {
      return `برای آیتم با منبع «${LINK_TYPE_LABELS[item.linkType]}» انتخاب محتوا الزامی است.`;
    }
    const childError = validateTree(item.children);
    if (childError) return childError;
  }
  return null;
}

interface FlatNode {
  node: DraftItem;
  parentDraftId: number | null;
  order: number;
}

/** پیمایش سطح‌به‌سطح (BFS) تا والدها پیش از فرزندان ذخیره شوند. */
function flattenBfs(items: DraftItem[]): FlatNode[] {
  const out: FlatNode[] = [];
  const queue: { node: DraftItem; parentDraftId: number | null; order: number }[] = items.map((node, index) => ({
    node,
    parentDraftId: null,
    order: index,
  }));
  while (queue.length > 0) {
    const current = queue.shift()!;
    out.push({ node: current.node, parentDraftId: current.parentDraftId, order: current.order });
    current.node.children.forEach((child, index) => {
      queue.push({ node: child, parentDraftId: current.node.id, order: index });
    });
  }
  return out;
}

export default function MenusAdminPage() {
  const queryClient = useQueryClient();
  const [menus, setMenus] = useState<MenuListItem[]>([]);
  const [loadingMenus, setLoadingMenus] = useState(true);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<MenuDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [form, setForm] = useState<UpsertMenuPayload>({
    title: '',
    key: '',
    description: '',
    location: 'Header',
    isActive: true,
    showOnMobile: true,
    showOnTablet: true,
    showOnDesktop: true,
  });

  const [items, setItems] = useState<DraftItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewDevice, setPreviewDevice] = useState<Device>('desktop');

  const [drawer, setDrawer] = useState<{ open: boolean; mode: DrawerMode; node: DraftItem | null; parentId: number | null }>({
    open: false,
    mode: 'create',
    node: null,
    parentId: null,
  });

  const dragIdRef = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<{ id: number; pos: 'before' | 'after' } | null>(null);

  // دیالوگ ساخت منوی جدید (به‌جای window.prompt)
  const [createOpen, setCreateOpen] = useState(false);

  // دیالوگ تأیید عمومی (به‌جای window.confirm)
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
    resolve: (v: boolean) => void;
  } | null>(null);

  const askConfirm = (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean }) =>
    new Promise<boolean>((resolve) =>
      setConfirmState({
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel ?? 'تأیید',
        danger: opts.danger ?? false,
        resolve,
      })
    );

  const closeConfirm = (result: boolean) => {
    confirmState?.resolve(result);
    setConfirmState(null);
  };

  const loadMenus = async () => {
    setLoadingMenus(true);
    try {
      const list = await adminContentApi.listMenus();
      setMenus(list ?? []);
      return list ?? [];
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در دریافت فهرست منوها');
      return [];
    } finally {
      setLoadingMenus(false);
    }
  };

  /**
   * تازه‌سازی کش منوی عمومی سایت پس از هر تغییر در پنل ادمین.
   * هدر و فوتر سایت فقط از همین منبع (queryKey: ['siteMenus']) تغذیه می‌شوند؛ بنابراین با
   * بی‌اعتبارسازی این کلید، تغییرات ادمین بلافاصله در کل سایت (دسکتاپ و موبایل) اعمال می‌شود.
   */
  const refreshPublicMenus = () => queryClient.invalidateQueries({ queryKey: ['siteMenus'] });

  const loadDetail = async (id: number) => {
    setLoadingDetail(true);
    try {
      const data = await adminContentApi.getMenu(id);
      setDetail(data);
      setForm({
        title: data.title,
        key: data.key,
        description: data.description ?? '',
        location: data.location,
        isActive: data.isActive,
        showOnMobile: data.showOnMobile,
        showOnTablet: data.showOnTablet,
        showOnDesktop: data.showOnDesktop,
        displayOrder: data.displayOrder,
      });
      setItems((data.items ?? []).map(toDraft));
      setDirty(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در دریافت اطلاعات منو');
      setDetail(null);
      setItems([]);
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    (async () => {
      const list = await loadMenus();
      if (list.length > 0) {
        setSelectedId(list[0].id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId != null) loadDetail(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const selectMenu = async (id: number) => {
    if (id === selectedId) return;
    if (dirty) {
      const ok = await askConfirm({
        title: 'تغییرات ذخیره‌نشده',
        message: 'با جابه‌جایی بین منوها، تغییرات ذخیره‌نشده از بین می‌رود. ادامه می‌دهید؟',
        confirmLabel: 'ادامه و صرف‌نظر',
        danger: true,
      });
      if (!ok) return;
    }
    setSelectedId(id);
  };

  const submitCreateMenu = async (payload: UpsertMenuPayload) => {
    try {
      const res = await adminContentApi.createMenu(payload);
      toast.success('منو با موفقیت ایجاد شد');
      setCreateOpen(false);
      refreshPublicMenus();
      const list = await loadMenus();
      if (res?.id) setSelectedId(res.id);
      else if (list.length > 0) setSelectedId(list[0].id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در ایجاد منو');
    }
  };

  const deleteMenu = async (menu: MenuListItem) => {
    const ok = await askConfirm({
      title: 'حذف منو',
      message: `منوی «${menu.title}» و همه آیتم‌های آن حذف شود؟ این عملیات قابل بازگشت نیست.`,
      confirmLabel: 'حذف منو',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminContentApi.deleteMenu(menu.id);
      toast.success('منو حذف شد');
      refreshPublicMenus();
      if (selectedId === menu.id) {
        setSelectedId(null);
        setDetail(null);
        setItems([]);
      }
      const list = await loadMenus();
      if (!selectedId || selectedId === menu.id) setSelectedId(list[0]?.id ?? null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در حذف منو');
    }
  };

  const toggleMenuActive = async (menu: MenuListItem) => {
    try {
      await adminContentApi.updateMenu(menu.id, {
        title: menu.title,
        key: menu.key,
        description: menu.description ?? '',
        location: menu.location,
        isActive: !menu.isActive,
        showOnMobile: menu.showOnMobile,
        showOnTablet: menu.showOnTablet,
        showOnDesktop: menu.showOnDesktop,
        displayOrder: menu.displayOrder,
      });
      await loadMenus();
      refreshPublicMenus();
      toast.success(menu.isActive ? 'منو غیرفعال شد' : 'منو فعال شد');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در تغییر وضعیت منو');
    }
  };

  const saveAll = async () => {
    if (!detail) return;
    if (!form.title.trim()) {
      toast.error('عنوان منو الزامی است');
      return;
    }
    const itemError = validateTree(items);
    if (itemError) {
      toast.error(itemError);
      return;
    }

    setSaving(true);
    try {
      // ۱) ذخیره تنظیمات منو
      await adminContentApi.updateMenu(detail.id, { ...form, title: form.title.trim() });

      // ۲) محاسبه حذف‌ها بر اساس تفاضل شناسه‌های اولیه و پیش‌نویس فعلی
      const originalParent = new Map<number, number | null>();
      collectIds(detail.items.map(toDraft), originalParent, null);
      const draftIds = new Set<number>();
      const collectDraft = (nodes: DraftItem[]) => {
        for (const n of nodes) {
          draftIds.add(n.id);
          collectDraft(n.children);
        }
      };
      collectDraft(items);

      const toDelete = [...originalParent.keys()].filter((id) => !draftIds.has(id));
      // فقط ریشه‌ی حذف‌شده‌ها را پاک می‌کنیم؛ فرزندان با Cascade حذف می‌شوند.
      const deleteRoots = toDelete.filter((id) => {
        const parent = originalParent.get(id);
        return parent == null || !toDelete.includes(parent);
      });

      // ۳) ایجاد/به‌روزرسانی به ترتیب BFS (والد پیش از فرزند)
      const idMap = new Map<number, number>();
      const flat = flattenBfs(items);
      for (const { node, parentDraftId, order } of flat) {
        const realParent = parentDraftId != null ? idMap.get(parentDraftId) ?? parentDraftId : null;
        const payload = {
          parentId: realParent,
          title: node.title.trim() || null,
          linkType: node.linkType,
          linkUrl: node.linkType === 'Custom' || node.linkType === 'StaticPage' ? node.linkUrl.trim() : null,
          targetId: node.linkType === 'Custom' || node.linkType === 'StaticPage' ? null : node.targetId,
          targetSlug: node.linkType === 'Custom' || node.linkType === 'StaticPage' ? null : node.targetSlug,
          iconName: node.iconName || null,
          badgeText: node.badgeText || null,
          displayOrder: order,
          isActive: node.isActive,
          showOnMobile: node.showOnMobile,
          showOnTablet: node.showOnTablet,
          showOnDesktop: node.showOnDesktop,
          openInNewTab: node.openInNewTab,
        };

        if (node.id < 0) {
          const res = await adminContentApi.createMenuItem(detail.id, payload);
          idMap.set(node.id, res?.id);
        } else {
          idMap.set(node.id, node.id);
          await adminContentApi.updateMenuItem(node.id, payload);
        }
      }

      // ۴) حذف موارد حذف‌شده (پس از جابه‌جایی فرزندان، تا Cascade اشتباه رخ ندهد)
      for (const id of deleteRoots) {
        await adminContentApi.deleteMenuItem(id);
      }

      toast.success('تغییرات با موفقیت ذخیره شد');
      refreshPublicMenus();
      await Promise.all([loadDetail(detail.id), loadMenus()]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'خطا در ذخیره تغییرات');
    } finally {
      setSaving(false);
    }
  };

  const cancelChanges = async () => {
    if (dirty) {
      const ok = await askConfirm({
        title: 'لغو تغییرات',
        message: 'تغییرات ذخیره‌نشده لغو و مقادیر قبلی بازگردانی شود؟',
        confirmLabel: 'بله، لغو کن',
        danger: true,
      });
      if (!ok) return;
    }
    if (detail) loadDetail(detail.id);
    else setDirty(false);
  };

  const markDirty = () => setDirty(true);

  /* ===== مدیریت آیتم‌ها ===== */

  const openCreateItem = (parentId: number | null) => {
    if (parentId != null) {
      const depth = depthOf(items, parentId);
      if (depth >= MAX_DEPTH) {
        toast.error(`حداکثر عمق مجاز منو ${fa(MAX_DEPTH + 1)} سطح است`);
        return;
      }
    }
    setDrawer({ open: true, mode: 'create', node: null, parentId });
  };

  const openEditItem = (node: DraftItem) => {
    setDrawer({ open: true, mode: 'edit', node, parentId: node.parentId });
  };

  const submitDrawer = (value: DraftItem) => {
    if (drawer.mode === 'create') {
      const parentId = drawer.parentId ?? null;
      const node: DraftItem = { ...value, id: nextTempId(), parentId, children: [] };
      if (parentId === null) {
        setItems((prev) => [...prev, node]);
      } else {
        setItems((prev) => {
          const appendChild = (nodes: DraftItem[]): DraftItem[] =>
            nodes.map((n) =>
              n.id === parentId ? { ...n, children: [...n.children, node] } : { ...n, children: appendChild(n.children) }
            );
          return appendChild(prev);
        });
      }
    } else if (drawer.node) {
      setItems((prev) => updateNode(prev, drawer.node!.id, value));
    }
    markDirty();
    setDrawer({ open: false, mode: 'create', node: null, parentId: null });
  };

  const deleteItem = async (node: DraftItem) => {
    const label = node.title || node.resolvedTitle || 'این آیتم';
    const ok = await askConfirm({
      title: 'حذف آیتم منو',
      message: `«${label}» و زیرمنوهای آن حذف شود؟`,
      confirmLabel: 'حذف',
      danger: true,
    });
    if (!ok) return;
    setItems((prev) => removeFromTree(prev, node.id).tree);
    markDirty();
  };

  const moveItem = (dragId: number, targetId: number, pos: 'before' | 'after') => {
    if (dragId === targetId) return;
    const { tree, removed } = removeFromTree(items, dragId);
    if (!removed) return;
    // جلوگیری از انتقال به داخل زیرشاخه‌ی خود
    if (containsId(removed, targetId)) return;
    const loc = findLocation(tree, targetId);
    if (!loc) return;

    const targetDepth = depthOf(tree, targetId);
    const subtreeHeight = maxDepthOf(removed);
    if (targetDepth + subtreeHeight > MAX_DEPTH) {
      toast.error(`حداکثر عمق مجاز منو ${fa(MAX_DEPTH + 1)} سطح است`);
      return;
    }

    const index = pos === 'before' ? loc.index : loc.index + 1;
    setItems(insertIntoTree(tree, loc.parentId, index, removed));
    markDirty();
  };

  const selectedMenu = menus.find((m) => m.id === selectedId) ?? null;

  return (
    <div className="min-h-screen bg-gray-50/60 p-4 sm:p-6" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* سرصفحه */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-gray-900">مدیریت منوها</h1>
            <p className="text-sm text-gray-500 mt-1">
              ساخت و ویرایش منوهای هدر، موبایل و فوتر به‌همراه اتصال به محتوای سایت.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={16} />
              منوی جدید
            </Button>
          </div>
        </div>

        {/* فهرست منوها */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
          <h2 className="font-bold text-gray-800 mb-4">فهرست منوها</h2>
          {loadingMenus ? (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <Loader2 size={16} className="animate-spin" /> در حال بارگذاری…
            </div>
          ) : menus.length === 0 ? (
            <div className="text-center text-gray-400 text-sm py-8">
              هنوز منویی ساخته نشده است. با دکمه «منوی جدید» شروع کنید.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {menus.map((menu) => {
                const active = menu.id === selectedId;
                return (
                  <div
                    key={menu.id}
                    onClick={() => selectMenu(menu.id)}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      active ? 'border-teal-400 bg-teal-50/50 ring-1 ring-teal-200' : 'border-gray-100 hover:border-teal-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900 truncate">{menu.title}</span>
                          <span
                            className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              menu.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {menu.isActive ? 'فعال' : 'غیرفعال'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">{LOCATION_LABELS[menu.location]}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {fa(menu.itemCount)} آیتم • {fa(menu.rootItemCount)} آیتم اصلی
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleMenuActive(menu);
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-teal-600 hover:bg-white transition"
                          title={menu.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                        >
                          {menu.isActive ? <X size={16} /> : <Save size={16} />}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMenu(menu);
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-white transition"
                          title="حذف منو"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ویرایشگر منو */}
        {selectedMenu && (
          <>
            {loadingDetail ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 flex items-center justify-center gap-2 text-gray-400">
                <Loader2 size={18} className="animate-spin" /> در حال بارگذاری منو…
              </div>
            ) : detail ? (
              <>
                {/* تنظیمات منو */}
                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-gray-800">تنظیمات منو</h2>
                    <span className="text-xs text-gray-400">
                      شناسه: <span dir="ltr">{detail.key}</span>
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block">
                      <span className="text-xs font-bold text-gray-600">عنوان نمایشی</span>
                      <input
                        value={form.title}
                        onChange={(e) => {
                          setForm({ ...form, title: e.target.value });
                          markDirty();
                        }}
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-gray-600">شناسه (Key)</span>
                      <input
                        value={form.key ?? ''}
                        onChange={(e) => {
                          setForm({ ...form, key: e.target.value });
                          markDirty();
                        }}
                        dir="ltr"
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-gray-600">محل نمایش</span>
                      <select
                        value={form.location}
                        onChange={(e) => {
                          setForm({ ...form, location: e.target.value as MenuLocationValue });
                          markDirty();
                        }}
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                      >
                        {(['Header', 'Mobile', 'Footer'] as MenuLocationValue[]).map((loc) => (
                          <option key={loc} value={loc}>
                            {LOCATION_LABELS[loc]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block sm:col-span-2 lg:col-span-3">
                      <span className="text-xs font-bold text-gray-600">توضیحات</span>
                      <input
                        value={form.description ?? ''}
                        onChange={(e) => {
                          setForm({ ...form, description: e.target.value });
                          markDirty();
                        }}
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <ToggleChip
                      label="فعال"
                      checked={form.isActive !== false}
                      onChange={(v) => {
                        setForm({ ...form, isActive: v });
                        markDirty();
                      }}
                    />
                    <div className="h-5 w-px bg-gray-100" />
                    <ToggleChip
                      label="نمایش در موبایل"
                      checked={form.showOnMobile !== false}
                      onChange={(v) => {
                        setForm({ ...form, showOnMobile: v });
                        markDirty();
                      }}
                    />
                    <ToggleChip
                      label="نمایش در تبلت"
                      checked={form.showOnTablet !== false}
                      onChange={(v) => {
                        setForm({ ...form, showOnTablet: v });
                        markDirty();
                      }}
                    />
                    <ToggleChip
                      label="نمایش در دسکتاپ"
                      checked={form.showOnDesktop !== false}
                      onChange={(v) => {
                        setForm({ ...form, showOnDesktop: v });
                        markDirty();
                      }}
                    />
                  </div>
                </section>

                {/* آیتم‌ها */}
                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-bold text-gray-800">آیتم‌های منو</h2>
                    <Button size="sm" variant="outline" onClick={() => openCreateItem(null)}>
                      <Plus size={14} />
                      افزودن آیتم
                    </Button>
                  </div>

                  {items.length === 0 ? (
                    <div className="text-center text-gray-400 text-sm py-8">
                      آیتمی وجود ندارد. با «افزودن آیتم» شروع کنید.
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {items.map((node, index) => (
                        <ItemTreeNode
                          key={node.id}
                          node={node}
                          depth={0}
                          index={index}
                          dragOver={dragOver}
                          dragIdRef={dragIdRef}
                          onDragStart={(id) => (dragIdRef.current = id)}
                          onDragOver={(id, pos) => setDragOver({ id, pos })}
                          onDragEnd={() => {
                            setDragOver(null);
                            dragIdRef.current = null;
                          }}
                          onDrop={(targetId, pos) => {
                            const dragId = dragIdRef.current;
                            setDragOver(null);
                            dragIdRef.current = null;
                            if (dragId != null) moveItem(dragId, targetId, pos);
                          }}
                          onEdit={openEditItem}
                          onDelete={deleteItem}
                          onAddChild={openCreateItem}
                          onToggleActive={(n) => {
                            setItems((prev) => updateNode(prev, n.id, { isActive: !n.isActive }));
                            markDirty();
                          }}
                        />
                      ))}
                    </ul>
                  )}
                </section>

                {/* پیش‌نمایش */}
                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="font-bold text-gray-800">پیش‌نمایش منو</h2>
                    <div className="flex items-center gap-1 bg-gray-100 rounded-full p-1">
                      {([
                        { key: 'mobile', label: 'موبایل', icon: Smartphone },
                        { key: 'tablet', label: 'تبلت', icon: Tablet },
                        { key: 'desktop', label: 'دسکتاپ', icon: Monitor },
                      ] as { key: Device; label: string; icon: any }[]).map(({ key, label, icon: Icon }) => (
                        <button
                          key={key}
                          onClick={() => setPreviewDevice(key)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition ${
                            previewDevice === key ? 'bg-white text-teal-600 shadow-sm' : 'text-gray-500'
                          }`}
                        >
                          <Icon size={14} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <MenuPreview items={items} device={previewDevice} location={form.location} title={form.title} />
                </section>
              </>
            ) : null}
          </>
        )}
      </div>

      {/* ذخیره‌سازی چسبان */}
      {detail && (
        <div className="sticky bottom-0 inset-x-0 z-30 mt-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white/95 backdrop-blur px-4 py-3 shadow-lg">
              <span className="text-xs text-gray-500">
                {dirty ? 'تغییرات ذخیره‌نشده دارید' : 'همه تغییرات ذخیره شده است'}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={cancelChanges} disabled={!dirty || saving}>
                  <X size={14} />
                  لغو تغییرات
                </Button>
                <Button size="sm" onClick={saveAll} disabled={!dirty || saving}>
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  ذخیره تغییرات
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* کشوی ویرایش آیتم */}
      {drawer.open && (
        <ItemDrawer
          mode={drawer.mode}
          initial={drawer.node}
          onClose={() => setDrawer({ open: false, mode: 'create', node: null, parentId: null })}
          onSubmit={submitDrawer}
        />
      )}

      {/* دیالوگ ساخت منوی جدید */}
      <CreateMenuDialog
        open={createOpen}
        existingKeys={menus.map((m) => m.key)}
        onClose={() => setCreateOpen(false)}
        onSubmit={submitCreateMenu}
      />

      {/* دیالوگ تأیید عمومی */}
      <ConfirmDialog
        state={confirmState}
        onCancel={() => closeConfirm(false)}
        onConfirm={() => closeConfirm(true)}
      />
    </div>
  );
}

/* ================= اجزای کمکی ================= */

function maxDepthOf(node: DraftItem): number {
  if (node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map(maxDepthOf));
}

function ToggleChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold transition ${
        checked ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200' : 'bg-gray-100 text-gray-500'
      }`}
    >
      <span className={`w-3.5 h-3.5 rounded-full ${checked ? 'bg-teal-500' : 'bg-gray-300'}`} />
      {label}
    </button>
  );
}

interface ItemTreeNodeProps {
  node: DraftItem;
  depth: number;
  index: number;
  dragOver: { id: number; pos: 'before' | 'after' } | null;
  dragIdRef: { current: number | null };
  onDragStart: (id: number) => void;
  onDragOver: (id: number, pos: 'before' | 'after') => void;
  onDragEnd: () => void;
  onDrop: (targetId: number, pos: 'before' | 'after') => void;
  onEdit: (node: DraftItem) => void;
  onDelete: (node: DraftItem) => void;
  onAddChild: (parentId: number) => void;
  onToggleActive: (node: DraftItem) => void;
}

function ItemTreeNode(props: ItemTreeNodeProps) {
  const { node, depth, dragOver } = props;
  const [expanded, setExpanded] = useState(true);
  const Icon = resolveMenuIcon(node.iconName || null);
  const title = node.title || node.resolvedTitle || '(بدون عنوان)';
  const url = draftUrl(node);
  const isDragTarget = dragOver?.id === node.id;
  const hasChildren = node.children.length > 0;

  return (
    <li>
      <div
        draggable
        onDragStart={() => props.onDragStart(node.id)}
        onDragEnd={props.onDragEnd}
        onDragOver={(e) => {
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
          props.onDragOver(node.id, pos);
        }}
        onDrop={(e) => {
          e.preventDefault();
          props.onDrop(node.id, dragOver?.pos ?? 'after');
        }}
        className={`group flex items-center gap-2 rounded-xl border bg-white px-3 py-2 transition ${
          isDragTarget
            ? dragOver?.pos === 'before'
              ? 'border-t-2 border-t-teal-500 border-gray-100'
              : 'border-b-2 border-b-teal-500 border-gray-100'
            : 'border-gray-100 hover:border-teal-200'
        }`}
        style={{ marginRight: depth * 22 }}
      >
        <span className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500">
          <GripVertical size={16} />
        </span>

        {hasChildren ? (
          <button onClick={() => setExpanded((v) => !v)} className="text-gray-400 hover:text-teal-600">
            <ChevronDown size={16} className={`transition ${expanded ? '' : '-rotate-90'}`} />
          </button>
        ) : (
          <span className="w-4" />
        )}

        {Icon ? <Icon size={16} className="text-teal-600 shrink-0" /> : null}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-sm font-bold truncate ${node.isActive ? 'text-gray-800' : 'text-gray-400 line-through'}`}>
              {title}
            </span>
            {node.badgeText ? (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700 font-bold">{node.badgeText}</span>
            ) : null}
            {!node.contentValid && node.linkType !== 'Custom' && node.linkType !== 'StaticPage' ? (
              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold">
                <AlertTriangle size={10} /> محتوا نامعتبر
              </span>
            ) : null}
          </div>
          <div className="text-[11px] text-gray-400 truncate mt-0.5" dir="ltr">
            {url || '—'}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0 opacity-70 group-hover:opacity-100">
          <button
            onClick={() => props.onToggleActive(node)}
            className={`p-1.5 rounded-lg transition ${node.isActive ? 'text-emerald-600 hover:bg-emerald-50' : 'text-gray-400 hover:bg-gray-100'}`}
            title={node.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
          >
            <span className={`block w-2.5 h-2.5 rounded-full ${node.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`} />
          </button>
          {depth < MAX_DEPTH ? (
            <button
              onClick={() => props.onAddChild(node.id)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-teal-600 hover:bg-teal-50 transition"
              title="افزودن زیرمنو"
            >
              <CornerDownRight size={16} />
            </button>
          ) : null}
          <button
            onClick={() => props.onEdit(node)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-teal-600 hover:bg-teal-50 transition"
            title="ویرایش"
          >
            <Pencil size={16} />
          </button>
          <button
            onClick={() => props.onDelete(node)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
            title="حذف"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {hasChildren && expanded ? (
        <ul className="mt-1.5 space-y-1.5">
          {node.children.map((child, i) => (
            <ItemTreeNode key={child.id} {...props} node={child} depth={depth + 1} index={i} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function MenuPreview({
  items,
  device,
  location,
  title,
}: {
  items: DraftItem[];
  device: Device;
  location: MenuLocationValue;
  title: string;
}) {
  const visible = (nodes: DraftItem[]): DraftItem[] =>
    nodes
      .filter((n) => (device === 'mobile' ? n.showOnMobile : device === 'tablet' ? n.showOnTablet : n.showOnDesktop))
      .map((n) => ({ ...n, children: visible(n.children) }))
      .filter((n) => n.isActive || n.children.length > 0);

  const list = visible(items);
  const width = device === 'mobile' ? 'w-[360px]' : device === 'tablet' ? 'w-[720px]' : 'w-full';

  return (
    <div className="rounded-2xl bg-gray-50 border border-gray-100 p-4 overflow-x-auto">
      <div className={`${width} max-w-full mx-auto rounded-2xl bg-white border border-gray-100 shadow-sm p-4`}>
        <div className="text-xs font-bold text-gray-400 mb-3">
          {LOCATION_LABELS[location]} • {title || 'بدون عنوان'}
        </div>
        {list.length === 0 ? (
          <p className="text-xs text-gray-400">آیتمی برای نمایش در این دستگاه وجود ندارد.</p>
        ) : device === 'desktop' && location !== 'Footer' ? (
          <div className="flex flex-wrap items-center gap-3">
            {list.map((n) => (
              <div key={n.id} className="flex flex-col gap-1">
                <span className="text-sm font-bold text-gray-800">{n.title || n.resolvedTitle || '—'}</span>
                {n.children.length > 0 ? (
                  <div className="pr-3 space-y-0.5">
                    {n.children.map((c) => (
                      <div key={c.id} className="text-xs text-gray-500">
                        ↳ {c.title || c.resolvedTitle || '—'}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <ul className="space-y-1">
            {list.map((n) => (
              <li key={n.id}>
                <div className="text-sm font-bold text-gray-800 py-1">{n.title || n.resolvedTitle || '—'}</div>
                {n.children.length > 0 ? (
                  <ul className="pr-4 space-y-0.5">
                    {n.children.map((c) => (
                      <li key={c.id} className="text-xs text-gray-500">
                        {c.title || c.resolvedTitle || '—'}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

interface ItemDrawerProps {
  mode: DrawerMode;
  initial: DraftItem | null;
  onClose: () => void;
  onSubmit: (node: DraftItem) => void;
}

function emptyDraft(): DraftItem {
  return {
    id: 0,
    parentId: null,
    title: '',
    linkType: 'Custom',
    linkUrl: '',
    targetId: null,
    targetSlug: null,
    iconName: '',
    badgeText: '',
    isActive: true,
    showOnMobile: true,
    showOnTablet: true,
    showOnDesktop: true,
    openInNewTab: false,
    resolvedTitle: null,
    contentValid: true,
    children: [],
  };
}

function ItemDrawer({ mode, initial, onClose, onSubmit }: ItemDrawerProps) {
  const [form, setForm] = useState<DraftItem>(initial ?? emptyDraft());
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ContentSourceItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [staticPages, setStaticPages] = useState<{ title: string; url: string }[]>([]);

  const isContent = (CONTENT_TYPES as string[]).includes(form.linkType);

  /**
   * منبع «لندینگ خدمات» همان فهرست مدیریت محتوا (مقالات لندینگ خدمات و SEO) است؛
   * نه خدمات ثبت‌شده در مدیریت خدمات. بنابراین گزینه‌ها از همان فهرست ساخته می‌شوند.
   */
  const landingOptions: ContentSourceItem[] = form.linkType === 'ServiceLanding'
    ? (() => {
        const term = query.trim().toLowerCase();
        return (serviceSeoProfiles as ServiceSeoProfile[])
          .filter((p) => !!p?.slug)
          .map((p) => ({
            id: 0,
            title: p.serviceDefinition?.title || p.metaTitle || p.slug,
            slug: p.slug,
            url: `/services/${p.slug}`,
            subtitle: 'لندینگ خدمات',
          }))
          .filter((x) => !term || x.title.toLowerCase().includes(term) || x.slug.toLowerCase().includes(term));
      })()
    : results;

  useEffect(() => {
    if (form.linkType === 'StaticPage' && staticPages.length === 0) {
      adminContentApi
        .getMenuStaticPages()
        .then((pages) => setStaticPages(pages ?? []))
        .catch(() => setStaticPages([]));
    }
  }, [form.linkType, staticPages.length]);

  useEffect(() => {
    // منبع «لندینگ خدمات» از مدیریت محتوا خوانده می‌شود و نیازی به درخواست API خدمات ندارد.
    if (!isContent || form.linkType === 'ServiceLanding') {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      adminContentApi
        .searchMenuContentSources(form.linkType, query || undefined)
        .then((items) => {
          if (!cancelled) setResults(items ?? []);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.linkType, query, isContent]);

  const filteredStatic = staticPages.filter((p) => p.title.includes(query.trim()));

  const submit = () => {
    // لندینگ‌های خدمات با «نامک» شناسایی می‌شوند؛ بخشی از آن‌ها رکورد دیتابیس ندارند
    // و شناسه‌شان صفر است، بنابراین اعتبارسنجی این نوع بر اساس نامک انجام می‌شود.
    if (form.linkType === 'ServiceLanding') {
      if (!form.targetSlug) {
        toast.error('انتخاب لندینگ خدمات الزامی است');
        return;
      }
    } else if (isContent && (!form.targetId || form.targetId <= 0)) {
      toast.error('انتخاب محتوا الزامی است');
      return;
    }
    if ((form.linkType === 'Custom' || form.linkType === 'StaticPage') && !form.linkUrl.trim()) {
      toast.error('لینک الزامی است');
      return;
    }
    onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex" dir="rtl">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">{mode === 'create' ? 'افزودن آیتم منو' : 'ویرایش آیتم منو'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <label className="block">
            <span className="text-xs font-bold text-gray-600">عنوان نمایشی</span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="مثلاً: مجله سلامت"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            />
            <span className="text-[11px] text-gray-400 mt-1 block">
              در صورت خالی بودن، عنوان از محتوای انتخاب‌شده خوانده می‌شود.
            </span>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-gray-600">منبع محتوا</span>
            <select
              value={form.linkType}
              onChange={(e) =>
                setForm({
                  ...form,
                  linkType: e.target.value as MenuLinkTypeValue,
                  targetId: null,
                  targetSlug: null,
                  linkUrl: '',
                  resolvedTitle: null,
                  contentValid: true,
                })
              }
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            >
              {ALL_LINK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {LINK_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          {/* انتخابگر محتوا */}
          {isContent ? (
            <div className="space-y-2">
              <div className="relative">
                <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`جست‌وجو در ${LINK_TYPE_LABELS[form.linkType]}…`}
                  className="w-full rounded-xl border border-gray-200 pr-9 pl-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                />
              </div>
              <div className="max-h-56 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-50">
                {searching ? (
                  <div className="p-3 text-xs text-gray-400 flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> در حال جست‌وجو…
                  </div>
                ) : landingOptions.length === 0 ? (
                  <div className="p-3 text-xs text-gray-400">موردی یافت نشد.</div>
                ) : (
                  landingOptions.map((item) => {
                    const selected = form.linkType === 'ServiceLanding'
                      ? form.targetSlug === item.slug
                      : form.targetId === item.id;
                    return (
                      <button
                        key={`${item.id}-${item.url}`}
                        onClick={() =>
                          setForm({
                            ...form,
                            targetId: item.id > 0 ? item.id : null,
                            targetSlug: item.slug,
                            linkUrl: '',
                            resolvedTitle: item.title,
                            title: form.title || item.title,
                            contentValid: true,
                          })
                        }
                        className={`w-full text-right px-3 py-2 text-sm transition ${
                          selected ? 'bg-teal-50 text-teal-700 font-bold' : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="truncate">{item.title}</div>
                        <div className="text-[11px] text-gray-400 truncate" dir="ltr">
                          {item.url}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              {form.targetSlug || form.targetId ? (
                <p className="text-[11px] text-teal-600">
                  انتخاب‌شده: {form.resolvedTitle || form.title} (<span dir="ltr">{form.targetSlug}</span>)
                </p>
              ) : null}
            </div>
          ) : form.linkType === 'StaticPage' ? (
            <div className="space-y-2">
              <div className="relative">
                <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جست‌وجوی صفحه سایت…"
                  className="w-full rounded-xl border border-gray-200 pr-9 pl-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                />
              </div>
              <div className="max-h-56 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-50">
                {filteredStatic.length === 0 ? (
                  <div className="p-3 text-xs text-gray-400">موردی یافت نشد.</div>
                ) : (
                  filteredStatic.map((page) => (
                    <button
                      key={page.url}
                      onClick={() => setForm({ ...form, linkUrl: page.url, title: form.title || page.title })}
                      className={`w-full text-right px-3 py-2 text-sm transition ${
                        form.linkUrl === page.url ? 'bg-teal-50 text-teal-700 font-bold' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="truncate">{page.title}</div>
                      <div className="text-[11px] text-gray-400 truncate" dir="ltr">
                        {page.url}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <label className="block">
              <span className="text-xs font-bold text-gray-600 flex items-center gap-1">
                <Link2 size={13} /> آدرس لینک
              </span>
              <input
                value={form.linkUrl}
                onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                placeholder="/articles یا https://example.com"
                dir="ltr"
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-gray-600">آیکون</span>
              <select
                value={form.iconName}
                onChange={(e) => setForm({ ...form, iconName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
              >
                <option value="">— بدون آیکون —</option>
                {MENU_ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-gray-600">برچسب (Badge)</span>
              <input
                value={form.badgeText}
                onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
                placeholder="مثلاً: جدید"
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ToggleChip label="فعال" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
            <ToggleChip
              label="باز شدن در تب جدید"
              checked={form.openInNewTab}
              onChange={(v) => setForm({ ...form, openInNewTab: v })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ToggleChip label="موبایل" checked={form.showOnMobile} onChange={(v) => setForm({ ...form, showOnMobile: v })} />
            <ToggleChip label="تبلت" checked={form.showOnTablet} onChange={(v) => setForm({ ...form, showOnTablet: v })} />
            <ToggleChip label="دسکتاپ" checked={form.showOnDesktop} onChange={(v) => setForm({ ...form, showOnDesktop: v })} />
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-gray-100 px-5 py-4 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X size={14} />
            لغو
          </Button>
          <Button size="sm" onClick={submit}>
            <Save size={14} />
            {mode === 'create' ? 'افزودن' : 'ذخیره'}
          </Button>
        </div>
      </aside>
    </div>
  );
}

/* ================= دیالوگ‌های حرفه‌ای ================= */

interface CreateMenuDialogProps {
  open: boolean;
  existingKeys: string[];
  onClose: () => void;
  onSubmit: (payload: UpsertMenuPayload) => void;
}

function CreateMenuDialog({ open, existingKeys, onClose, onSubmit }: CreateMenuDialogProps) {
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [location, setLocation] = useState<MenuLocationValue>('Header');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [showOnMobile, setShowOnMobile] = useState(true);
  const [showOnTablet, setShowOnTablet] = useState(true);
  const [showOnDesktop, setShowOnDesktop] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // بازنشانی فرم هر بار که دیالوگ باز می‌شود.
  useEffect(() => {
    if (open) {
      setTitle('');
      setKey('');
      setKeyTouched(false);
      setLocation('Header');
      setDescription('');
      setIsActive(true);
      setShowOnMobile(true);
      setShowOnTablet(true);
      setShowOnDesktop(true);
      setSubmitting(false);
    }
  }, [open]);

  const effectiveKey = keyTouched ? key : normalizeKey(title);
  const duplicateKey = effectiveKey.length > 0 && existingKeys.includes(effectiveKey);
  const canSubmit = title.trim().length > 0 && !duplicateKey;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        key: keyTouched ? key.trim() || null : null,
        description: description.trim() || null,
        location,
        isActive,
        showOnMobile,
        showOnTablet,
        showOnDesktop,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl" dir="rtl">
        <DialogHeader className="text-right sm:text-right">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-2xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/25">
              <Sparkles size={20} className="text-white" />
            </div>
            <div>
              <DialogTitle className="text-right">ایجاد منوی جدید</DialogTitle>
              <DialogDescription className="text-right mt-0.5">
                منو را برای یکی از موقعیت‌های هدر، موبایل یا فوتر بسازید و سپس آیتم‌ها را اضافه کنید.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-bold text-gray-600">عنوان نمایشی</span>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: منوی خدمات خانه"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-gray-600 flex items-center justify-between">
              <span>شناسه (Key)</span>
              <span className="text-[10px] font-normal text-gray-400">در صورت خالی بودن، از عنوان ساخته می‌شود</span>
            </span>
            <input
              value={effectiveKey}
              onChange={(e) => {
                setKeyTouched(true);
                setKey(e.target.value);
              }}
              dir="ltr"
              placeholder="home-services"
              className={`mt-1 w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none ${
                duplicateKey
                  ? 'border-red-300 focus:border-red-400 focus:ring-2 focus:ring-red-100'
                  : 'border-gray-200 focus:border-teal-400 focus:ring-2 focus:ring-teal-100'
              }`}
            />
            {duplicateKey ? (
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-red-600">
                <AlertTriangle size={11} /> منویی با این شناسه از قبل وجود دارد.
              </span>
            ) : null}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-gray-600">محل نمایش</span>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as MenuLocationValue)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-teal-400 focus:outline-none"
              >
                {(['Header', 'Mobile', 'Footer'] as MenuLocationValue[]).map((loc) => (
                  <option key={loc} value={loc}>
                    {LOCATION_LABELS[loc]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-gray-600">وضعیت</span>
              <div className="mt-1">
                <ToggleChip label="منو فعال باشد" checked={isActive} onChange={setIsActive} />
              </div>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-gray-600">توضیحات (اختیاری)</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیح کوتاه برای این منو"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-teal-400 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-gray-600">نمایش در:</span>
            <ToggleChip label="موبایل" checked={showOnMobile} onChange={setShowOnMobile} />
            <ToggleChip label="تبلت" checked={showOnTablet} onChange={setShowOnTablet} />
            <ToggleChip label="دسکتاپ" checked={showOnDesktop} onChange={setShowOnDesktop} />
          </div>
        </div>

        <DialogFooter className="gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X size={14} />
            لغو
          </Button>
          <Button size="sm" onClick={submit} disabled={!canSubmit || submitting}>
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            ایجاد منو
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ConfirmDialogProps {
  state: {
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
  } | null;
  onCancel: () => void;
  onConfirm: () => void;
}

function ConfirmDialog({ state, onCancel, onConfirm }: ConfirmDialogProps) {
  return (
    <Dialog open={!!state} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="max-w-md" dir="rtl">
        {state ? (
          <>
            <DialogHeader className="text-right sm:text-right">
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center shadow-lg ${
                    state.danger
                      ? 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/25'
                      : 'bg-gradient-to-br from-teal-500 to-teal-600 shadow-teal-500/25'
                  }`}
                >
                  <AlertTriangle size={20} className="text-white" />
                </div>
                <div>
                  <DialogTitle className="text-right">{state.title}</DialogTitle>
                  <DialogDescription className="text-right mt-1 leading-relaxed">{state.message}</DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <DialogFooter className="gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={onCancel}>
                انصراف
              </Button>
              <Button
                size="sm"
                onClick={onConfirm}
                className={state.danger ? 'bg-rose-600 shadow-md hover:bg-rose-700' : undefined}
              >
                {state.confirmLabel}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
