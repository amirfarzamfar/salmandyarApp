"use client";

import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  AlertCircle,
  Play,
  ExternalLink,
  Image as ImageIcon,
  ListChecks,
  ListOrdered,
} from "lucide-react";

// Local, self-contained block types compatible with AcademyTrainingForm.tsx
export type CalloutStyle = "info" | "warning" | "success" | "danger";
export type VideoProvider = "youtube" | "vimeo" | "direct" | "loom";
export type TrainingContentBlock =
  | { id: string; type: "paragraph" | "h2" | "h3"; content: string }
  | { id: string; type: "list" | "orderedList"; items: string[] }
  | { id: string; type: "callout"; title?: string; content: string; style: CalloutStyle }
  | { id: string; type: "image"; url: string; alt?: string; caption?: string }
  | { id: string; type: "video"; url: string; provider: VideoProvider; poster?: string; title?: string };

export type TocItem = { key: string; title: string; level: number };

export function extractTocFromBlocks(blocks: TrainingContentBlock[]): TocItem[] {
  const result: TocItem[] = [];
  blocks.forEach((b, idx) => {
    if (b.type === "h2") {
      result.push({ key: b.id, title: b.content.trim() || `بخش ${idx + 1}`, level: 2 });
    } else if (b.type === "h3") {
      result.push({ key: b.id, title: b.content.trim() || `زیربخش ${idx + 1}`, level: 3 });
    } else if (b.type === "callout" && b.title?.trim()) {
      result.push({ key: b.id, title: b.title.trim(), level: 3 });
    }
  });
  return result;
}

const CALLOUT_STYLES: Record<
  CalloutStyle,
  { wrap: string; iconBg: string; icon: React.ReactNode; label: string }
> = {
  info: {
    wrap: "border-medical-200 bg-medical-50 dark:border-medical-900/40 dark:bg-medical-950/30 text-medical-900 dark:text-medical-100",
    iconBg: "bg-medical-500 text-white",
    icon: <Info size={16} />,
    label: "نکته مهم",
  },
  warning: {
    wrap: "border-amber-200 bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-gray-900 dark:border-amber-900/50 text-amber-900 dark:text-amber-100",
    iconBg: "bg-amber-500 text-white",
    icon: <AlertTriangle size={16} />,
    label: "هشدار",
  },
  success: {
    wrap: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-gray-900 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-100",
    iconBg: "bg-emerald-500 text-white",
    icon: <CheckCircle2 size={16} />,
    label: "اصول درست",
  },
  danger: {
    wrap: "border-rose-200 bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-gray-900 dark:border-rose-900/50 text-rose-900 dark:text-rose-100",
    iconBg: "bg-rose-500 text-white",
    icon: <AlertCircle size={16} />,
    label: "عدم انجام",
  },
};

function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace("www.", "");
    if (host === "youtu.be") return u.pathname.slice(1) || null;
    if (host.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      if (u.pathname.startsWith("/embed/")) return u.pathname.split("/")[2] ?? null;
      if (u.pathname.startsWith("/shorts/")) return u.pathname.split("/")[2] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

function getVimeoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.includes("vimeo.com")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    if (/^\d+$/.test(parts[parts.length - 1])) return parts[parts.length - 1];
    return null;
  } catch {
    return null;
  }
}

function VideoEmbed({ b }: { b: Extract<TrainingContentBlock, { type: "video" }> }) {
  if (b.provider === "youtube") {
    const id = getYouTubeId(b.url);
    if (id) {
      return (
        <div className="relative w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 aspect-video bg-black">
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube.com/embed/${id}?rel=0`}
            title={b.title || "ویدئو آموزشی"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
  }
  if (b.provider === "vimeo") {
    const id = getVimeoId(b.url);
    if (id) {
      return (
        <div className="relative w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 aspect-video bg-black">
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://player.vimeo.com/video/${id}`}
            title={b.title || "ویدئو آموزشی"}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
  }
  if (b.provider === "direct") {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden bg-black aspect-video">
        <video
          className="h-full w-full"
          controls
          src={b.url}
          poster={b.poster}
          playsInline
        >
          مرورگر شما پشتیبانی نمی‌کند.
        </video>
      </div>
    );
  }
  // Loom + generic fallback
  return (
    <a
      href={b.url}
      target="_blank"
      rel="noreferrer"
      className="group relative flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 p-4 hover:bg-gray-100 dark:hover:bg-gray-800/60 transition-colors"
    >
      <div className="h-12 w-12 rounded-2xl bg-medical-500 text-white flex items-center justify-center shrink-0">
        <Play size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-bold text-sm text-gray-900 dark:text-gray-100 truncate">
          {b.title || "تماشای ویدئو آموزشی"}
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400 truncate" dir="ltr">
          {b.url}
        </div>
      </div>
      <ExternalLink
        size={18}
        className="text-gray-400 group-hover:text-medical-500 shrink-0 transition-colors"
      />
    </a>
  );
}

function BlockListItem({
  items,
  ordered,
}: {
  items: string[];
  ordered: boolean;
}) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag
      className={cn(
        "space-y-2 pr-3 list-none",
        ordered ? "counter-reset-li" : "",
      )}
    >
      {items.map((it, i) => (
        <li
          key={i}
          className="relative flex gap-3 text-[15px] md:text-base leading-8 text-gray-800 dark:text-gray-200"
        >
          <span
            className={cn(
              "shrink-0 mt-1 inline-flex items-center justify-center rounded-full font-black",
              ordered
                ? "h-6 w-6 bg-medical-500 text-white text-[11px]"
                : "h-2 w-2 mt-2 rounded-full bg-medical-500",
            )}
          >
            {ordered ? String(i + 1) : null}
          </span>
          <span className="flex-1">{it}</span>
        </li>
      ))}
    </Tag>
  );
}

export function TrainingBlocksRenderer({
  blocks,
  activeId,
  className,
}: {
  blocks: TrainingContentBlock[];
  activeId?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "space-y-8 text-[15px] md:text-base leading-8 text-gray-800 dark:text-gray-200 font-medium",
        className,
      )}
    >
      {blocks.map((b) => (
        <BlockElement key={b.id} block={b} isActive={activeId === b.id} />
      ))}
    </div>
  );
}

function BlockElement({
  block,
  isActive,
}: {
  block: TrainingContentBlock;
  isActive?: boolean;
}) {
  const baseIdWrap = cn(
    "scroll-mt-28 transition-all duration-300",
    isActive ? "ring-2 ring-medical-300/50 dark:ring-medical-500/20 rounded-2xl" : "",
  );
  switch (block.type) {
    case "h2":
      return (
        <h2
          id={block.id}
          className={cn(
            baseIdWrap,
            "text-2xl md:text-[28px] font-black text-gray-900 dark:text-gray-100 mt-10 mb-4 pb-2 border-b-2 border-medical-100 dark:border-medical-900/60",
          )}
        >
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-medical-500 text-white text-sm font-black shadow-sm shadow-medical-500/40">
              #
            </span>
            <span>{block.content}</span>
          </span>
        </h2>
      );
    case "h3":
      return (
        <h3
          id={block.id}
          className={cn(
            baseIdWrap,
            "text-xl md:text-2xl font-black text-gray-900 dark:text-gray-100 mt-8 mb-3",
          )}
        >
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-medical-400" />
            {block.content}
          </span>
        </h3>
      );
    case "paragraph":
      return (
        <p
          id={block.id}
          className={cn(
            baseIdWrap,
            "whitespace-pre-wrap",
          )}
        >
          {block.content}
        </p>
      );
    case "list":
      return (
        <div id={block.id} className={baseIdWrap}>
          <BlockListItem items={block.items.filter((x) => x && x.trim())} ordered={false} />
        </div>
      );
    case "orderedList":
      return (
        <div id={block.id} className={baseIdWrap}>
          <BlockListItem items={block.items.filter((x) => x && x.trim())} ordered />
        </div>
      );
    case "callout": {
      const style = CALLOUT_STYLES[block.style || "info"];
      return (
        <aside
          id={block.id}
          className={cn(
            "rounded-[1.75rem] border-2 p-4 md:p-5 shadow-sm shadow-black/5",
            baseIdWrap,
            style.wrap,
          )}
        >
          <div className="flex items-start gap-3 md:gap-4">
            <div
              className={cn(
                "h-9 w-9 shrink-0 rounded-2xl flex items-center justify-center shadow-sm",
                style.iconBg,
              )}
            >
              {style.icon}
            </div>
            <div className="min-w-0 flex-1">
              {block.title ? (
                <div className="font-black text-base md:text-lg mb-1 flex items-center gap-2">
                  <span className="opacity-70">{style.label}:</span>
                  <span>{block.title}</span>
                </div>
              ) : (
                <div className="text-[11px] font-black uppercase tracking-wider opacity-70 mb-1">
                  {style.label}
                </div>
              )}
              <p className="whitespace-pre-wrap leading-8 text-sm md:text-base">
                {block.content}
              </p>
            </div>
          </div>
        </aside>
      );
    }
    case "image":
      return (
        <figure id={block.id} className={cn(baseIdWrap, "my-6")}>
          <div className="relative rounded-3xl overflow-hidden border-2 border-gray-200 dark:border-gray-800 shadow-soft-sm bg-gray-100 dark:bg-gray-800">
            {block.url ? (
              <div className="relative w-full aspect-[16/9] md:aspect-[21/9]">
                <Image
                  src={block.url}
                  alt={block.alt || "تصویر آموزشی"}
                  fill
                  sizes="(max-width: 768px) 100vw, 800px"
                  className="object-cover"
                  priority={false}
                />
              </div>
            ) : (
              <div className="aspect-[21/9] flex flex-col items-center justify-center gap-2 text-gray-400 dark:text-gray-500">
                <ImageIcon size={40} />
                <span className="text-sm">{block.alt || "بدون تصویر"}</span>
              </div>
            )}
          </div>
          {(block.caption || block.alt) && (
            <figcaption className="mt-3 text-xs md:text-sm text-center text-gray-500 dark:text-gray-400 font-bold">
              شکل: {block.caption || block.alt}
            </figcaption>
          )}
        </figure>
      );
    case "video":
      return (
        <figure id={block.id} className={cn(baseIdWrap, "my-6")}>
          {block.title && (
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-bold text-gray-600 dark:text-gray-300">
              <Play size={14} />
              {block.title}
            </div>
          )}
          <VideoEmbed b={block} />
        </figure>
      );
    default:
      return null;
  }
}

export default TrainingBlocksRenderer;
