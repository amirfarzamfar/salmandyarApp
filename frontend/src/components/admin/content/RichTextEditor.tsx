'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import CharacterCount from '@tiptap/extension-character-count';
import { Color, FontFamily, FontSize, LineHeight, TextStyle } from '@tiptap/extension-text-style';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
  Baseline,
  Bold,
  Check,
  ChevronDown,
  ClipboardList,
  Code,
  Columns3,
  Eye,
  Highlighter,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  LoaderCircle,
  Merge,
  Minus,
  Palette,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Rows3,
  Scissors,
  Split,
  Strikethrough,
  Table as TableIcon,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Trash2,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
  WandSparkles,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import adminContentApi from '@/lib/content-admin-api';
import { Button } from '@/components/ui/Button';
import SalmandyarBox, {
  RT_BOX_META,
  RT_BOX_VARIANTS,
  defaultBoxTitle,
  type RtBoxVariant,
} from './extensions/SalmandyarBox';
import SalmandyarForm, {
  RT_FORM_KINDS,
  RT_FORM_META,
  type RtFormKind,
} from './extensions/SalmandyarForm';
import { RtFigcaption, RtFigure, RtImage } from './extensions/RtFigure';

/* ============================ ثابت‌های نوار ابزار ============================ */

const BLOCK_TYPES: { level: 0 | 1 | 2 | 3 | 4 | 5 | 6; label: string }[] = [
  { level: 0, label: 'پاراگراف معمولی' },
  { level: 1, label: 'سرتیتر ۱ (H1)' },
  { level: 2, label: 'سرتیتر ۲ (H2)' },
  { level: 3, label: 'سرتیتر ۳ (H3)' },
  { level: 4, label: 'سرتیتر ۴ (H4)' },
  { level: 5, label: 'سرتیتر ۵ (H5)' },
  { level: 6, label: 'سرتیتر ۶ (H6)' },
];

const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: 'وزیرمتن (پیش‌فرض سایت)', value: 'var(--font-vazirmatn), Vazirmatn, Tahoma, sans-serif' },
  { label: 'ایران‌سنس', value: 'IRANSans, var(--font-vazirmatn), Tahoma, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, Arial, sans-serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
];

const FONT_SIZES = ['12px', '13px', '14px', '15px', '16px', '17px', '18px', '20px', '22px', '24px', '28px', '32px'];

const LINE_HEIGHTS = ['1', '1.15', '1.5', '1.75', '2', '2.25', '2.5', '3'];

const TEXT_COLORS = [
  '#0f172a', '#1e293b', '#334155', '#475569', '#64748b', '#94a3b8',
  '#dc2626', '#ea580c', '#d97706', '#ca8a04', '#16a34a', '#0d9488',
  '#0891b2', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#c026d3',
  '#db2777', '#e11d48', '#78350f', '#365314', '#134e4a', '#1e3a8a',
];

const BACKGROUND_COLORS = [
  '#fef08a', '#fde68a', '#fed7aa', '#fecaca', '#fbcfe8', '#e9d5ff',
  '#c7d2fe', '#bfdbfe', '#bae6fd', '#a5f3fc', '#99f6e4', '#bbf7d0',
  '#d9f99d', '#e2e8f0', '#f1f5f9', '#ffffff',
];

const IMAGE_WIDTHS: { label: string; value: string }[] = [
  { label: '۲۵٪', value: '25%' },
  { label: '۵۰٪', value: '50%' },
  { label: '۷۵٪', value: '75%' },
  { label: '۱۰۰٪', value: '100%' },
];

/* ============================ اکستنشن‌ها ============================ */

/** ساخت مجموعه اکستنشن‌ها؛ متن راهنمای خالی بودن با placeholder هر فرم تنظیم می‌شود */
function createRichTextExtensions(placeholderText?: string) {
  const emptyText = placeholderText?.trim() || 'محتوای مقاله را اینجا بنویسید…';

  return [
    StarterKit.configure({
      // H1..H6 فعال است تا محتوای قدیمی سالم بماند؛ در نوار ابزار هم قابل انتخاب است.
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      // این دو در StarterKit نسخه ۳ وجود دارند و اینجا با تنظیمات سفارشی ثبت می‌شوند
      link: false,
      underline: false,
    }),
    Underline,
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    LineHeight,
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: {
        rel: 'noopener noreferrer',
        target: '_blank',
      },
    }),
    RtImage.configure({
      inline: false,
      allowBase64: false,
      HTMLAttributes: {
        loading: 'lazy',
      },
    }),
    RtFigure,
    RtFigcaption,
    SalmandyarBox,
    SalmandyarForm,
    Placeholder.configure({
      showOnlyCurrent: true,
      placeholder: ({ node }) => {
        if (node.type.name === 'heading') {
          return `سرتیتر سطح ${node.attrs.level}...`;
        }
        if (node.type.name === 'figcaption') {
          return 'کپشن تصویر را بنویسید…';
        }
        return emptyText;
      },
    }),
    Table.configure({
      resizable: true,
    }),
    TableRow,
    TableHeader,
    TableCell,
    TextAlign.configure({
      types: ['heading', 'paragraph', 'figure'],
    }),
    Highlight.configure({ multicolor: true }),
    CharacterCount,
  ];
}

/* ============================ وضعیت نوار ابزار ============================ */

/** استخراج وضعیت فعال نوار ابزار از نمونه ادیتور (خالص و قابل استفاده با مقدار null) */
function buildToolbarState(current: Editor | null) {
  return {
    canUndo: !!current && current.can().undo(),
    canRedo: !!current && current.can().redo(),
    bold: !!current?.isActive('bold'),
    italic: !!current?.isActive('italic'),
    underline: !!current?.isActive('underline'),
    strike: !!current?.isActive('strike'),
    codeBlock: !!current?.isActive('codeBlock'),
    blockquote: !!current?.isActive('blockquote'),
    bulletList: !!current?.isActive('bulletList'),
    orderedList: !!current?.isActive('orderedList'),
    link: !!current?.isActive('link'),
    inTable: !!current?.isActive('table'),
    imageSelected: !!current?.isActive('image') || !!current?.isActive('figure'),
    boxSelected: !!current?.isActive('rtBox'),
    formSelected: !!current?.isActive('rtForm'),
    headingLevel:
      ([1, 2, 3, 4, 5, 6] as const).find((level) => current?.isActive('heading', { level })) ?? 0,
    alignRight: !!current?.isActive({ textAlign: 'right' }),
    alignCenter: !!current?.isActive({ textAlign: 'center' }),
    alignLeft: !!current?.isActive({ textAlign: 'left' }),
    alignJustify: !!current?.isActive({ textAlign: 'justify' }),
    fontFamily: (current?.getAttributes('textStyle').fontFamily as string | undefined) ?? null,
    fontSize: (current?.getAttributes('textStyle').fontSize as string | undefined) ?? null,
    lineHeight: (current?.getAttributes('textStyle').lineHeight as string | undefined) ?? null,
    color: (current?.getAttributes('textStyle').color as string | undefined) ?? null,
    highlight: (current?.getAttributes('highlight').color as string | undefined) ?? null,
    imageSrc: (current?.getAttributes('image').src as string | undefined) ?? null,
    imageAlt: (current?.getAttributes('image').alt as string | undefined) ?? null,
    imageWidth: (current?.getAttributes('image').width as string | undefined) ?? null,
    figureAlign: (current?.getAttributes('figure').textAlign as string | undefined) ?? null,
  };
}

type ToolbarState = ReturnType<typeof buildToolbarState>;

const EMPTY_TOOLBAR_STATE: ToolbarState = buildToolbarState(null);

/* ============================ اجزای کمکی نوار ابزار ============================ */

const BTN_BASE =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-slate-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
const BTN_ON = 'border-teal-600 bg-teal-600 text-white hover:bg-teal-700';
const BTN_OFF =
  'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900';

function ToolbarButton({
  title,
  onClick,
  active,
  disabled,
  className = '',
  children,
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // جلوگیری از از دست رفتن Selection ویرایشگر هنگام کلیک روی نوار ابزار
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`${BTN_BASE} ${active ? BTN_ON : BTN_OFF} ${className}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-slate-200" />;
}

function Dropdown({
  title,
  active,
  disabled,
  trigger,
  panelClassName = 'w-56',
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  trigger: React.ReactNode;
  panelClassName?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        title={title}
        aria-label={title}
        aria-expanded={open}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
        className={`${BTN_BASE} w-auto gap-1 px-2 ${active ? BTN_ON : BTN_OFF}`}
      >
        {trigger}
        <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
      </button>
      {open && (
        <div
          className={`absolute top-full z-50 mt-1 rounded-xl border border-slate-200 bg-white p-2 text-right shadow-xl ${panelClassName}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function PanelItem({
  onClick,
  active,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
        active ? 'bg-teal-50 text-teal-700' : 'text-slate-700 hover:bg-slate-100'
      }`}
    >
      <span className="flex-1 text-right">{children}</span>
      {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

const PANEL_LABEL = 'mb-1.5 block text-[11px] font-black text-slate-500';

/* ============================ کامپوننت اصلی ============================ */

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
};

export default function RichTextEditor({ value, onChange, minHeight = 420, placeholder }: Props) {
  const [showSource, setShowSource] = useState(false);
  const [sourceHtml, setSourceHtml] = useState(value);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [imageUrlDialogOpen, setImageUrlDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('https://');
  const [imageAlt, setImageAlt] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null);

  // اکستنشن‌ها یک‌بار با متن راهنمای همین فرم ساخته می‌شوند تا ادیتور بازسازی نشود
  const [extensions] = useState(() => createRichTextExtensions(placeholder));

  const editor = useEditor({
    extensions,
    content: value || '',
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        dir: 'rtl',
        class: 'richtext-content',
        spellcheck: 'false',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const html = currentEditor.getHTML();
      onChange(html);
      setSourceHtml(html);
    },
  });

  /* همگام‌سازی مقدار ورودی با محتوای ویرایشگر (بدون بازنشانی بی‌دلیل) */
  useEffect(() => {
    if (!editor) return;
    const hasValue = typeof value === 'string' && value.length > 0;
    if (!hasValue && editor.isEmpty) return;
    if (editor.getHTML() !== value) {
      // فقط ادیتور (سیستم بیرونی) به‌روزرسانی می‌شود؛ کد منبع هنگام ورود به حالت HTML خوانده می‌شود
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor]);

  /* وضعیت زنده نوار ابزار: فقط با تغییر واقعی مقادیر، رندر مجدد می‌شود */
  const state: ToolbarState =
    useEditorState({
      editor,
      selector: ({ editor: current }) => buildToolbarState(current),
    }) ?? EMPTY_TOOLBAR_STATE;

  /* ------------------------------ عملیات تصویر ------------------------------ */

  const insertImage = useCallback(
    (src: string, alt: string, caption?: string) => {
      if (!editor) return;
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'figure',
          content: [
            { type: 'image', attrs: { src, alt: alt || null } },
            {
              type: 'figcaption',
              content: caption ? [{ type: 'text', text: caption }] : [],
            },
          ],
        })
        .run();
    },
    [editor],
  );

  const addImageFromUpload = useCallback(
    async (file: File) => {
      if (!editor) return;
      if (!file.type.startsWith('image/')) {
        toast.error('فایل انتخاب‌شده تصویر نیست');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
        return;
      }
      setImageUploading(true);
      const toastId = toast.loading('در حال آپلود تصویر...');
      try {
        const result = await adminContentApi.uploadImage(file, 'inline');
        insertImage(result.url, file.name.replace(/\.[^.]+$/, ''));
        toast.success('تصویر با موفقیت اضافه شد', { id: toastId });
      } catch (error: unknown) {
        const err = error as { response?: { data?: { message?: string } }; message?: string };
        const message = err?.response?.data?.message ?? err?.message ?? 'خطا در آپلود تصویر';
        toast.error(message, { id: toastId });
      } finally {
        setImageUploading(false);
      }
    },
    [editor, insertImage],
  );

  /** تبدیل تصویر ساده (مقالات قدیمی) به figure تا کپشن و تراز پشتیبانی شود */
  const wrapCurrentImageIntoFigure = useCallback(
    (align?: 'right' | 'center' | 'left') => {
      if (!editor) return false;
      const { state, view } = editor;
      const { selection } = state;

      let imagePos = -1;
      let imageNode: ProseMirrorNode | null = null;

      if (selection instanceof NodeSelection && selection.node.type.name === 'image') {
        imagePos = selection.from;
        imageNode = selection.node;
      } else {
        const { $from } = selection;
        const before = $from.nodeBefore;
        const after = $from.nodeAfter;
        if (before && before.type.name === 'image') {
          imagePos = $from.pos - before.nodeSize;
          imageNode = before;
        } else if (after && after.type.name === 'image') {
          imagePos = $from.pos;
          imageNode = after;
        }
      }

      if (!imageNode || imagePos < 0) {
        toast.error('ابتدا روی تصویر کلیک کنید');
        return false;
      }

      const paragraph = state.schema.nodes.paragraph.createAndFill();
      const figure = state.schema.nodes.figure.create(align ? { textAlign: align } : null, [
        imageNode,
        state.schema.nodes.figcaption.create(null, paragraph?.content ?? null),
      ]);

      const transaction = state.tr.replaceWith(imagePos, imagePos + imageNode.nodeSize, figure);
      transaction.setSelection(
        TextSelection.near(transaction.doc.resolve(imagePos + figure.nodeSize - 1)),
      );
      view.dispatch(transaction);
      view.focus();
      return true;
    },
    [editor],
  );

  /** تراز تصویر: اگر داخل figure باشد همان را تغییر می‌دهد، وگرنه ابتدا آن را کپشن‌دار می‌کند */
  const applyImageAlign = useCallback(
    (align: 'right' | 'center' | 'left') => {
      if (!editor) return;
      if (editor.isActive('figure')) {
        editor.chain().focus().updateAttributes('figure', { textAlign: align }).run();
        return;
      }
      wrapCurrentImageIntoFigure(align);
    },
    [editor, wrapCurrentImageIntoFigure],
  );

  /* ------------------------------ جدول ------------------------------ */

  const addTable = useCallback(
    (rows: number, cols: number) => {
      if (!editor) return;
      const safeRows = Math.min(Math.max(Math.trunc(rows) || 1, 1), 30);
      const safeCols = Math.min(Math.max(Math.trunc(cols) || 1, 1), 12);
      editor.chain().focus().insertTable({ rows: safeRows, cols: safeCols, withHeaderRow: true }).run();
      toast.success('جدول اضافه شد');
    },
    [editor],
  );

  /* ------------------------------ لینک ------------------------------ */

  const openLinkDialog = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href as string | undefined;
    setLinkUrl(previousUrl || 'https://');
    setLinkDialogOpen(true);
  }, [editor]);

  const confirmLink = useCallback(() => {
    if (!editor) return;
    const url = linkUrl.trim();
    if (!url || url === 'https://') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
    }
    setLinkDialogOpen(false);
    setLinkUrl('');
  }, [editor, linkUrl]);

  /* ------------------------------ حالت منبع HTML ------------------------------ */

  const toggleSource = useCallback(() => {
    if (!editor) return;
    if (!showSource) {
      setSourceHtml(editor.getHTML() || value || '');
      setShowSource(true);
      return;
    }

    try {
      editor.commands.setContent(sourceHtml || '', { emitUpdate: false });
      onChange(sourceHtml);
      setShowSource(false);
    } catch {
      toast.error('کد HTML نامعتبر است و اعمال نشد');
    }
  }, [editor, onChange, showSource, sourceHtml, value]);

  /* ------------------------------ رندر ------------------------------ */

  const currentBlockLabel =
    state.headingLevel === 0 ? 'پاراگراف' : BLOCK_TYPES[state.headingLevel].label;

  const triggerIconClass = 'h-4 w-4';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* ------------------------- نوار ابزار ------------------------- */}
      {/* چسبیدن نوار ابزار در بالای کادر اسکرول (main پنل) هنگام اسکرول متن */}
      <div className="sticky top-0 z-30 flex flex-wrap items-center gap-1 rounded-t-2xl border-b border-slate-100 bg-gradient-to-l from-slate-50 to-white p-2 shadow-sm sm:p-3">
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="بازگردانی (Ctrl+Z)"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!state.canUndo}
          >
            <Undo2 className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="انجام دوباره (Ctrl+Y)"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!state.canRedo}
          >
            <Redo2 className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <Dropdown
            title="نوع بلوک (پاراگراف و تیترها)"
            active={state.headingLevel > 0}
            trigger={
              <>
                <Pilcrow className={triggerIconClass} />
                <span className="hidden text-[11px] font-black sm:inline">{currentBlockLabel}</span>
              </>
            }
            panelClassName="w-44"
          >
            {(close) => (
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {BLOCK_TYPES.map((item) => (
                  <PanelItem
                    key={item.level}
                    active={state.headingLevel === item.level}
                    onClick={() => {
                      if (item.level === 0) {
                        editor?.chain().focus().setParagraph().run();
                      } else {
                        editor
                          ?.chain()
                          .focus()
                          .toggleHeading({ level: item.level as 1 | 2 | 3 | 4 | 5 | 6 })
                          .run();
                      }
                      close();
                    }}
                  >
                    {item.label}
                  </PanelItem>
                ))}
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="فونت متن"
            active={!!state.fontFamily}
            trigger={<Type className={triggerIconClass} />}
            panelClassName="w-56"
          >
            {(close) => (
              <div className="space-y-0.5">
                <PanelItem
                  active={!state.fontFamily}
                  onClick={() => {
                    editor?.chain().focus().unsetFontFamily().run();
                    close();
                  }}
                >
                  پیش‌فرض سایت
                </PanelItem>
                {FONT_FAMILIES.map((font) => (
                  <PanelItem
                    key={font.value}
                    active={state.fontFamily === font.value}
                    onClick={() => {
                      editor?.chain().focus().setFontFamily(font.value).run();
                      close();
                    }}
                  >
                    <span style={{ fontFamily: font.value }}>{font.label}</span>
                  </PanelItem>
                ))}
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="اندازه متن"
            active={!!state.fontSize}
            trigger={
              <>
                <Baseline className={triggerIconClass} />
                <span className="hidden text-[11px] font-black sm:inline">
                  {state.fontSize ? state.fontSize.replace('px', '') : 'اندازه'}
                </span>
              </>
            }
            panelClassName="w-48"
          >
            {(close) => (
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1">
                  {FONT_SIZES.map((size) => (
                    <PanelItem
                      key={size}
                      active={state.fontSize === size}
                      onClick={() => {
                        editor?.chain().focus().setFontSize(size).run();
                        close();
                      }}
                    >
                      <span className="block text-center w-full">{size.replace('px', '')}</span>
                    </PanelItem>
                  ))}
                </div>
                <div className="border-t border-slate-100 pt-1.5">
                  <label className={PANEL_LABEL}>اندازه سفارشی (پیکسل)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={8}
                      max={96}
                      defaultValue={state.fontSize ? parseInt(state.fontSize, 10) : 16}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => {
                        const px = Math.min(Math.max(parseInt(event.target.value, 10) || 0, 8), 96);
                        editor?.chain().focus().setFontSize(`${px}px`).run();
                      }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-teal-500"
                    />
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        editor?.chain().focus().unsetFontSize().run();
                        close();
                      }}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      حذف اندازه
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Dropdown>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="پررنگ (Ctrl+B)"
            active={state.bold}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="کج (Ctrl+I)"
            active={state.italic}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="زیرخط‌دار (Ctrl+U)"
            active={state.underline}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="خط‌خورده"
            active={state.strike}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <Dropdown
            title="رنگ متن"
            active={!!state.color}
            trigger={
              <span className="flex flex-col items-center leading-none">
                <Palette className="h-4 w-4" />
                <span
                  className="mt-0.5 block h-1 w-4 rounded-full"
                  style={{ background: state.color || '#0f172a' }}
                />
              </span>
            }
            panelClassName="w-56"
          >
            {(close) => (
              <div className="space-y-2">
                <div>
                  <span className={PANEL_LABEL}>پالت رنگ متن</span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {TEXT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={color}
                        aria-label={color}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          editor?.chain().focus().setColor(color).run();
                          close();
                        }}
                        className={`h-6 w-6 rounded-md border transition-transform hover:scale-110 ${
                          state.color === color ? 'border-teal-600 ring-2 ring-teal-200' : 'border-slate-200'
                        }`}
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                  <label className="flex flex-1 items-center gap-1.5 text-[11px] font-black text-slate-600">
                    رنگ سفارشی
                    <input
                      type="color"
                      value={state.color || '#0f172a'}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()}
                      className="h-7 w-10 cursor-pointer rounded border border-slate-200 bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      editor?.chain().focus().unsetColor().run();
                      close();
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    حذف رنگ
                  </button>
                </div>
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="رنگ پس‌زمینه / هایلایت"
            active={!!state.highlight}
            trigger={
              <span className="flex flex-col items-center leading-none">
                <Highlighter className="h-4 w-4" />
                <span
                  className="mt-0.5 block h-1 w-4 rounded-full"
                  style={{ background: state.highlight || '#fef08a' }}
                />
              </span>
            }
            panelClassName="w-52"
          >
            {(close) => (
              <div className="space-y-2">
                <div>
                  <span className={PANEL_LABEL}>رنگ پس‌زمینه</span>
                  <div className="grid grid-cols-8 gap-1.5">
                    {BACKGROUND_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={color}
                        aria-label={color}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          editor?.chain().focus().setHighlight({ color }).run();
                          close();
                        }}
                        className={`h-6 w-6 rounded-md border transition-transform hover:scale-110 ${
                          state.highlight === color ? 'border-teal-600 ring-2 ring-teal-200' : 'border-slate-200'
                        }`}
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                  <label className="flex flex-1 items-center gap-1.5 text-[11px] font-black text-slate-600">
                    رنگ سفارشی
                    <input
                      type="color"
                      value={state.highlight || '#fef08a'}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) =>
                        editor?.chain().focus().setHighlight({ color: event.target.value }).run()
                      }
                      className="h-7 w-10 cursor-pointer rounded border border-slate-200 bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      editor?.chain().focus().unsetHighlight().run();
                      close();
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    حذف هایلایت
                  </button>
                </div>
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="فاصله خطوط"
            active={!!state.lineHeight}
            trigger={<Rows3 className={triggerIconClass} />}
            panelClassName="w-40"
          >
            {(close) => (
              <div className="space-y-0.5">
                {LINE_HEIGHTS.map((lineHeight) => (
                  <PanelItem
                    key={lineHeight}
                    active={state.lineHeight === lineHeight}
                    onClick={() => {
                      editor?.chain().focus().setLineHeight(lineHeight).run();
                      close();
                    }}
                  >
                    {lineHeight}
                  </PanelItem>
                ))}
                <PanelItem
                  active={!state.lineHeight}
                  onClick={() => {
                    editor?.chain().focus().unsetLineHeight().run();
                    close();
                  }}
                >
                  پیش‌فرض
                </PanelItem>
              </div>
            )}
          </Dropdown>

          <ToolbarButton
            title="حذف همه قالب‌بندی‌ها"
            onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          >
            <RemoveFormatting className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5">
          <ToolbarButton
            title="تراز راست"
            active={state.alignRight}
            onClick={() => editor?.chain().focus().setTextAlign('right').run()}
            className="border-0"
          >
            <TextAlignEnd className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="تراز وسط"
            active={state.alignCenter}
            onClick={() => editor?.chain().focus().setTextAlign('center').run()}
            className="border-0"
          >
            <TextAlignCenter className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="تراز چپ"
            active={state.alignLeft}
            onClick={() => editor?.chain().focus().setTextAlign('left').run()}
            className="border-0"
          >
            <TextAlignStart className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="تراز دوطرفه (Justify)"
            active={state.alignJustify}
            onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
            className="border-0"
          >
            <TextAlignJustify className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="فهرست نقطه‌ای"
            active={state.bulletList}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="فهرست شماره‌دار"
            active={state.orderedList}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="کاهش تورفتگی"
            onClick={() => editor?.chain().focus().liftListItem('listItem').run()}
          >
            <ListIndentDecrease className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="افزایش تورفتگی"
            onClick={() => editor?.chain().focus().sinkListItem('listItem').run()}
          >
            <ListIndentIncrease className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="نقل‌قول"
            active={state.blockquote}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="بلوک کد"
            active={state.codeBlock}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          >
            <Code className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="خط جداکننده"
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            <Minus className={triggerIconClass} />
          </ToolbarButton>
        </div>

        <Divider />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="افزودن / ویرایش لینک" active={state.link} onClick={openLinkDialog}>
            <LinkIcon className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="حذف لینک"
            disabled={!state.link}
            onClick={() => editor?.chain().focus().unsetLink().run()}
          >
            <Unlink className={triggerIconClass} />
          </ToolbarButton>
          <ToolbarButton
            title="افزودن تصویر از کامپیوتر"
            disabled={imageUploading}
            onClick={() => hiddenFileInputRef.current?.click()}
          >
            {imageUploading ? (
              <LoaderCircle className="h-4 w-4 animate-spin text-teal-600" />
            ) : (
              <ImagePlus className={triggerIconClass} />
            )}
          </ToolbarButton>
          <ToolbarButton
            title="افزودن تصویر با آدرس اینترنتی"
            active={imageUrlDialogOpen}
            onClick={() => setImageUrlDialogOpen((open) => !open)}
          >
            <ImageIcon className={triggerIconClass} />
          </ToolbarButton>

          <Dropdown
            title="جدول"
            active={state.inTable}
            trigger={<TableIcon className={triggerIconClass} />}
            panelClassName="w-60"
          >
            {(close) => (
              <div className="space-y-2">
                <span className={PANEL_LABEL}>درج جدول جدید</span>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                    ردیف
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={tableRows}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => setTableRows(parseInt(event.target.value, 10) || 1)}
                      className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-teal-500"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                    ستون
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={tableCols}
                      onMouseDown={(event) => event.stopPropagation()}
                      onChange={(event) => setTableCols(parseInt(event.target.value, 10) || 1)}
                      className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-teal-500"
                    />
                  </label>
                </div>
                <Button
                  size="sm"
                  className="w-full bg-teal-600 hover:bg-teal-700"
                  onClick={() => {
                    addTable(tableRows, tableCols);
                    close();
                  }}
                >
                  درج جدول
                </Button>

                {state.inTable && (
                  <div className="space-y-2 border-t border-slate-100 pt-2">
                    <span className={PANEL_LABEL}>ویرایش جدول فعلی</span>
                    <div className="grid grid-cols-2 gap-1">
                      <TableOp
                        icon={<Rows3 className="h-3.5 w-3.5" />}
                        label="ردیف بالا"
                        onClick={() => editor?.chain().focus().addRowBefore().run()}
                      />
                      <TableOp
                        icon={<Rows3 className="h-3.5 w-3.5" />}
                        label="ردیف پایین"
                        onClick={() => editor?.chain().focus().addRowAfter().run()}
                      />
                      <TableOp
                        icon={<Columns3 className="h-3.5 w-3.5" />}
                        label="ستون راست"
                        onClick={() => editor?.chain().focus().addColumnBefore().run()}
                      />
                      <TableOp
                        icon={<Columns3 className="h-3.5 w-3.5" />}
                        label="ستون چپ"
                        onClick={() => editor?.chain().focus().addColumnAfter().run()}
                      />
                      <TableOp
                        icon={<Scissors className="h-3.5 w-3.5" />}
                        label="حذف ردیف"
                        onClick={() => editor?.chain().focus().deleteRow().run()}
                      />
                      <TableOp
                        icon={<Scissors className="h-3.5 w-3.5" />}
                        label="حذف ستون"
                        onClick={() => editor?.chain().focus().deleteColumn().run()}
                      />
                      <TableOp
                        icon={<Rows3 className="h-3.5 w-3.5" />}
                        label="هدر ردیف"
                        onClick={() => editor?.chain().focus().toggleHeaderRow().run()}
                      />
                      <TableOp
                        icon={<Columns3 className="h-3.5 w-3.5" />}
                        label="هدر ستون"
                        onClick={() => editor?.chain().focus().toggleHeaderColumn().run()}
                      />
                      <TableOp
                        icon={<Merge className="h-3.5 w-3.5" />}
                        label="ادغام سلول‌ها"
                        onClick={() => editor?.chain().focus().mergeCells().run()}
                      />
                      <TableOp
                        icon={<Split className="h-3.5 w-3.5" />}
                        label="تقسیم سلول"
                        onClick={() => editor?.chain().focus().splitCell().run()}
                      />
                    </div>
                    <TableOp
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      label="حذف کل جدول"
                      danger
                      onClick={() => editor?.chain().focus().deleteTable().run()}
                    />
                  </div>
                )}
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="باکس‌های آماده سالمندیار"
            active={state.boxSelected}
            trigger={
              <>
                <WandSparkles className={triggerIconClass} />
                <span className="hidden text-[11px] font-black sm:inline">باکس آماده</span>
              </>
            }
            panelClassName="w-56"
          >
            {(close) => (
              <div className="space-y-0.5">
                <span className={PANEL_LABEL}>درج باکس محتوایی</span>
                {RT_BOX_VARIANTS.map((variant: RtBoxVariant) => {
                  const meta = RT_BOX_META[variant];
                  const Icon = meta.Icon;
                  return (
                    <PanelItem
                      key={variant}
                      onClick={() => {
                        editor
                          ?.chain()
                          .focus()
                          .insertContent({
                            type: 'rtBox',
                            attrs: { variant, title: defaultBoxTitle(variant) },
                            content: [{ type: 'paragraph' }],
                          })
                          .run();
                        close();
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-teal-600" />
                        {meta.label}
                      </span>
                    </PanelItem>
                  );
                })}
              </div>
            )}
          </Dropdown>

          <Dropdown
            title="افزودن فرم به مقاله"
            active={state.formSelected}
            trigger={
              <>
                <ClipboardList className={triggerIconClass} />
                <span className="hidden text-[11px] font-black sm:inline">افزودن فرم</span>
              </>
            }
            panelClassName="w-64"
          >
            {(close) => (
              <div className="space-y-0.5">
                <span className={PANEL_LABEL}>درج فرم تعاملی در متن</span>
                {RT_FORM_KINDS.map((kind: RtFormKind) => {
                  const meta = RT_FORM_META[kind];
                  const Icon = meta.Icon;
                  return (
                    <PanelItem
                      key={kind}
                      onClick={() => {
                        editor?.chain().focus().insertContent({ type: 'rtForm', attrs: { kind } }).run();
                        close();
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-teal-600" />
                        {meta.label}
                      </span>
                    </PanelItem>
                  );
                })}
              </div>
            )}
          </Dropdown>
        </div>

        <Divider />

        <ToolbarButton title={showSource ? 'بازگشت به ویرایشگر' : 'مشاهده و ویرایش کد HTML'} active={showSource} onClick={toggleSource}>
          {showSource ? <Eye className={triggerIconClass} /> : <Code className={triggerIconClass} />}
        </ToolbarButton>

        <input
          ref={hiddenFileInputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void addImageFromUpload(file);
            event.target.value = '';
          }}
        />
      </div>

      {/* ------------------------- نوار زمینه‌ای تصویر ------------------------- */}
      {state.imageSelected && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-sky-50/60 px-3 py-2">
          <span className="text-[11px] font-black text-sky-800">تنظیمات تصویر:</span>

          <div className="flex items-center gap-0.5 rounded-lg border border-sky-200 bg-white p-0.5">
            {IMAGE_WIDTHS.map((item) => (
              <button
                key={item.value}
                type="button"
                title={`عرض ${item.label}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editor?.chain().focus().updateAttributes('image', { width: item.value }).run()}
                className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                  state.imageWidth === item.value ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              title="اندازه اصلی"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor?.chain().focus().updateAttributes('image', { width: null }).run()}
              className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
            >
              اصلی
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-sky-200 bg-white p-0.5">
            {(
              [
                { value: 'right', label: 'تراز راست' },
                { value: 'center', label: 'وسط' },
                { value: 'left', label: 'تراز چپ' },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                title={item.label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyImageAlign(item.value)}
                className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                  state.figureAlign === item.value
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => wrapCurrentImageIntoFigure()}
            className="rounded-lg border border-sky-200 bg-white px-2 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-50"
          >
            افزودن / تبدیل به کپشن‌دار
          </button>

          <label className="flex items-center gap-1 text-[11px] font-black text-sky-800">
            متن جایگزین
            <input
              type="text"
              defaultValue={state.imageAlt ?? ''}
              key={state.imageSrc ?? 'no-image'}
              onMouseDown={(event) => event.stopPropagation()}
              onBlur={(event) =>
                editor?.chain().focus().updateAttributes('image', { alt: event.target.value }).run()
              }
              className="w-40 rounded-lg border border-sky-200 px-2 py-1 text-xs font-normal outline-none focus:border-sky-500"
              placeholder="توضیح تصویر برای سئو"
            />
          </label>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!editor) return;
              // هنگام کپشن‌دار بودن، کل شکل حذف می‌شود تا ساختار HTML نامعتبر نماند
              if (editor.isActive('figure')) {
                editor.chain().focus().deleteNode('figure').run();
              } else {
                editor.chain().focus().deleteSelection().run();
              }
            }}
            className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
          >
            حذف تصویر
          </button>
        </div>
      )}

      {/* ------------------------- پنل لینک ------------------------- */}
      {linkDialogOpen && (
        <div className="flex flex-col items-stretch gap-3 border-b border-slate-100 bg-teal-50/40 px-4 py-3 sm:flex-row sm:items-center">
          <label className="whitespace-nowrap pt-2 text-xs font-black text-slate-700">آدرس لینک:</label>
          <input
            type="url"
            value={linkUrl}
            dir="ltr"
            autoFocus
            onChange={(event) => setLinkUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') confirmLink();
              if (event.key === 'Escape') {
                setLinkDialogOpen(false);
                setLinkUrl('');
              }
            }}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            placeholder="https://example.com"
          />
          <div className="flex flex-shrink-0 gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setLinkDialogOpen(false);
                setLinkUrl('');
              }}
            >
              <X className="ml-1 h-4 w-4" />
              انصراف
            </Button>
            <Button size="sm" onClick={confirmLink} className="bg-teal-600 hover:bg-teal-700">
              <Check className="ml-1 h-4 w-4" />
              تایید
            </Button>
          </div>
        </div>
      )}

      {/* ------------------------- پنل تصویر با آدرس ------------------------- */}
      {imageUrlDialogOpen && (
        <div className="space-y-3 border-b border-slate-100 bg-sky-50/40 px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="whitespace-nowrap text-xs font-black text-slate-700">آدرس تصویر:</label>
            <input
              type="url"
              value={imageUrl}
              dir="ltr"
              onChange={(event) => setImageUrl(event.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"
              placeholder="https://example.com/image.jpg"
            />
            <input
              type="text"
              value={imageAlt}
              onChange={(event) => setImageAlt(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 sm:w-52"
              placeholder="متن جایگزین (Alt)"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={imageCaption}
              onChange={(event) => setImageCaption(event.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500"
              placeholder="کپشن تصویر (اختیاری)"
            />
            <div className="flex flex-shrink-0 gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setImageUrlDialogOpen(false);
                  setImageUrl('https://');
                  setImageAlt('');
                  setImageCaption('');
                }}
              >
                انصراف
              </Button>
              <Button
                size="sm"
                className="bg-sky-600 hover:bg-sky-700"
                onClick={() => {
                  const url = imageUrl.trim();
                  if (!/^https?:\/\//i.test(url) || url === 'https://') {
                    toast.error('یک آدرس تصویر معتبر وارد کنید');
                    return;
                  }
                  insertImage(url, imageAlt.trim(), imageCaption.trim() || undefined);
                  setImageUrlDialogOpen(false);
                  setImageUrl('https://');
                  setImageAlt('');
                  setImageCaption('');
                  toast.success('تصویر اضافه شد');
                }}
              >
                درج تصویر
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------- ناحیه ویرایش ------------------------- */}
      {/* ادیتور همیشه Mount می‌ماند و در حالت کد فقط پنهان می‌شود تا محتوا و تاریخچه Undo از دست نرود */}
      {showSource && (
        <textarea
          dir="ltr"
          value={sourceHtml}
          onChange={(event) => setSourceHtml(event.target.value)}
          className="w-full resize-y border-0 bg-slate-900/95 p-4 font-mono text-xs leading-7 text-slate-100 outline-none"
          style={{ minHeight }}
          spellCheck={false}
        />
      )}
      <div className={showSource ? 'hidden' : 'bg-slate-50/60 p-3 sm:p-5'}>
        <div
          className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8"
          style={{ minHeight }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* ------------------------- فوتر ------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
          <span className="flex items-center gap-1">
            <Bold className="h-3.5 w-3.5 text-teal-600" />
            کاراکترها:{' '}
            <span className="font-black text-slate-700">
              {editor?.storage.characterCount?.characters?.() ?? value.length}
            </span>
          </span>
          <span className="flex items-center gap-1">
            <List className="h-3.5 w-3.5 text-blue-600" />
            کلمات:{' '}
            <span className="font-black text-slate-700">
              {editor?.storage.characterCount?.words?.() ??
                value.trim().split(/\s+/).filter((word) => word.length).length}
            </span>
          </span>
        </div>
        <div className="text-[11px] font-bold text-slate-400">
          خروجی HTML استاندارد و مناسب سئو
        </div>
      </div>
    </div>
  );
}

/* ============================ اجزای کوچک ============================ */

function TableOp({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
        danger
          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
