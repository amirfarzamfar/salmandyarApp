import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, MousePointerClick } from 'lucide-react';
import type { AdLandingBlockDto, AdLandingCalloutTone } from '@/types/ad';

interface AdLandingBlocksProps {
  blocks?: AdLandingBlockDto[] | null;
}

const CALLOUT_TONE_STYLE: Record<
  AdLandingCalloutTone,
  { wrapper: string; icon: typeof Info; iconColor: string }
> = {
  info: { wrapper: 'border-sky-200 bg-sky-50', icon: Info, iconColor: 'text-sky-500' },
  warning: { wrapper: 'border-amber-200 bg-amber-50', icon: AlertTriangle, iconColor: 'text-amber-500' },
  success: { wrapper: 'border-emerald-200 bg-emerald-50', icon: CheckCircle2, iconColor: 'text-emerald-500' },
};

/** فقط مقصدهای نسبی یا http/https مطلق برای دکمه CTA پذیرفته می‌شوند. */
function isSafeHref(href: string): boolean {
  const value = href.trim();
  return value.startsWith('/') || value.startsWith('http://') || value.startsWith('https://');
}

/**
 * رندر بلوک‌های محتوایی صفحه فرود دسته که از CMS (LandingLayoutJson) خوانده می‌شوند.
 * بک‌اند بلوک‌های ناقص/نامعتبر را حذف کرده است؛ اینجا فقط نمایش انجام می‌شود.
 */
export default function AdLandingBlocks({ blocks }: AdLandingBlocksProps) {
  const items = (blocks ?? []).filter((block) => block && block.type);
  if (items.length === 0) return null;

  return (
    <div className="mt-8 space-y-5">
      {items.map((block, index) => {
        switch (block.type) {
          case 'heading': {
            const Heading = block.level === 3 ? 'h3' : 'h2';
            const cls =
              block.level === 3
                ? 'text-lg font-black text-slate-900'
                : 'text-xl font-black text-slate-900';
            if (!block.text) return null;
            return (
              <Heading key={index} className={cls}>
                {block.text}
              </Heading>
            );
          }

          case 'text': {
            if (!block.text) return null;
            return (
              <div key={index}>
                {block.title ? <h3 className="mb-1 text-base font-black text-slate-900">{block.title}</h3> : null}
                <p className="whitespace-pre-line text-sm leading-8 text-slate-600">{block.text}</p>
              </div>
            );
          }

          case 'list': {
            const listItems = (block.items ?? []).filter((it) => it.trim().length > 0);
            if (listItems.length === 0) return null;
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <div key={index}>
                {block.title ? <h3 className="mb-2 text-base font-black text-slate-900">{block.title}</h3> : null}
                <ListTag
                  className={`space-y-1.5 pr-5 text-sm leading-8 text-slate-600 ${
                    block.ordered ? 'list-decimal' : 'list-disc'
                  }`}
                >
                  {listItems.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ListTag>
              </div>
            );
          }

          case 'table': {
            const headers = (block.tableHeaders ?? []).filter((h) => h.trim().length > 0);
            const rows = (block.tableRows ?? []).filter((row) => Array.isArray(row) && row.some((c) => c.trim().length > 0));
            if (headers.length === 0 && rows.length === 0) return null;
            return (
              <div key={index}>
                {block.title ? <h3 className="mb-2 text-base font-black text-slate-900">{block.title}</h3> : null}
                <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                  <table className="w-full border-collapse text-right text-sm">
                    {headers.length > 0 ? (
                      <thead className="bg-slate-50 text-slate-700">
                        <tr>
                          {headers.map((h, i) => (
                            <th key={i} className="whitespace-nowrap px-4 py-2.5 font-black">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    ) : null}
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                      {rows.map((row, r) => (
                        <tr key={r}>
                          {row.map((cell, c) => (
                            <td key={c} className="px-4 py-2.5 align-top">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          case 'image': {
            if (!block.imageUrl) return null;
            return (
              <figure key={index} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={block.imageUrl}
                  alt={block.imageAlt || block.caption || ''}
                  className="h-auto w-full object-cover"
                />
                {block.caption ? (
                  <figcaption className="px-4 py-3 text-center text-xs text-slate-500">{block.caption}</figcaption>
                ) : null}
              </figure>
            );
          }

          case 'callout': {
            const tone = block.tone ?? 'info';
            const style = CALLOUT_TONE_STYLE[tone] ?? CALLOUT_TONE_STYLE.info;
            const Icon = style.icon;
            if (!block.text && !block.title) return null;
            return (
              <div key={index} className={`flex gap-3 rounded-2xl border p-4 ${style.wrapper}`}>
                <Icon size={20} className={`mt-0.5 flex-shrink-0 ${style.iconColor}`} />
                <div>
                  {block.title ? <p className="text-sm font-black text-slate-800">{block.title}</p> : null}
                  {block.text ? <p className="mt-1 text-sm leading-7 text-slate-600">{block.text}</p> : null}
                </div>
              </div>
            );
          }

          case 'cta': {
            const label = block.buttonLabel?.trim();
            const href = block.buttonHref?.trim();
            if (!label || !href || !isSafeHref(href)) return null;
            return (
              <div
                key={index}
                className="flex flex-col items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  {block.title ? <p className="text-base font-black text-slate-900">{block.title}</p> : null}
                  {block.text ? <p className="mt-1 text-sm leading-7 text-slate-600">{block.text}</p> : null}
                </div>
                <Link
                  href={href}
                  className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-black text-white transition hover:bg-teal-700"
                >
                  <MousePointerClick size={16} />
                  {label}
                </Link>
              </div>
            );
          }

          default:
            return null;
        }
      })}
    </div>
  );
}
