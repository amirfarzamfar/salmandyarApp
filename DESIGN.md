# Design

<!-- impeccable:design-schema 1 -->

Companion to [PRODUCT.md](./PRODUCT.md). This document describes the design system of the **nurse clinical workspace** (`/nurse-portal`) after the clinical-experience redesign. It records what exists and the rules future work must follow. It does not change product scope.

**Governing principle:** _Redesign the clinical experience, not the clinical logic._ Routes, API contracts, roles, workflows, and the clinical record are untouched. Only hierarchy, clarity, and speed were changed.

## Design Principles

1. **Clinical clarity.** A caregiver reading the screen mid-shift, one-handed, must find the answer to "who is critical, what is due, what is overdue, what is unfinished" in one scan.
2. **High information density without clutter.** Dense clinical detail is allowed; decoration is not. Every element earns its space.
3. **The record is the truth.** The UI reflects backend-confirmed state. Loading and error states must never look like a recorded clinical action.
4. **Mobile-first, desktop-rich.** Designed for 360–430px (one hand at a bedside); on desktop the wider canvas shows patient list and clinical detail together.
5. **Colour is never the only signal.** Every clinical state carries an icon **and** a text label.
6. **No invented clinical data.** No fabricated thresholds, alerts, patients, medications, or reference ranges.

## Layout Shell

Defined by [layout.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/nurse-portal/layout.tsx).

| Element | Rule |
| --- | --- |
| Root | `.clinical-workspace font-sans min-h-screen md:pr-64` — one class scopes the whole clinical theme |
| Sidebar | `NurseSidebar` (desktop, `md:` and up); RTL, sits on the right |
| Header | `NurseWorkspaceHeader` — identity, notifications, profile entry |
| Main | `mx-auto w-full max-w-md px-4 py-4 md:max-w-none md:px-8 md:py-8` — phone-width column on mobile, full width on desktop |
| Bottom nav | `NurseBottomNav` — fixed, `md:hidden`, five quick destinations |
| Safe area | `.clinical-workspace` reserves `calc(7rem + env(safe-area-inset-bottom))` below `767px`; bottom nav sits at `bottom-[calc(0.5rem+env(safe-area-inset-bottom))]` |
| Overflow | `.clinical-workspace { overflow-x: clip }` — the page never scrolls horizontally |

A sticky sub-navigation (the patient tab bar) anchors at `top-[4.5rem]` to clear the workspace header.

## Foundations

### Colour

The workspace uses the **incumbent portal palette** — the visual identity is preserved, not replaced. Tokens live in [portal.css](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/portal/portal.css).

- **Brand blues:** `medical-50 … medical-900` (`medical-600` is the trusted brand blue).
- **Support:** `calm-green-*`, `neutral-warm-*`.
- **Shadows:** `shadow-soft-sm / md / lg`, `shadow-glow-medical`.

On top of that, a **clinical layer** is added, scoped to `.clinical-workspace` only (so the patient portal is never affected):

| Token | Purpose |
| --- | --- |
| `clinical-canvas` | Cooler page background |
| `clinical-surface` / `clinical-surface-muted` | White surface / inset surface |
| `clinical-line` / `clinical-line-strong` | Hairline borders |
| `clinical-ink` / `clinical-muted` / `clinical-muted-soft` | Text hierarchy |
| `clinical-normal` (+`-soft`) | Recorded / stable |
| `clinical-warning` (+`-soft`) | Attention / delay |
| `clinical-critical` (+`-soft`) | Alert / overdue |
| `clinical-info` (+`-soft`) | Neutral informational |

### Clinical tone semantics

`ClinicalStatusBadge` ([clinical-status-badge.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-status-badge.tsx)) is the single mapping from state → tone → icon + colour + label. Colour is never the only signal.

| Tone | Icon | Meaning |
| --- | --- | --- |
| `normal` | `CheckCircle2` | Stable / completed / normal |
| `warning` | `AlertTriangle` | Warning / late / skipped |
| `critical` | `AlertOctagon` | Critical / overdue / rejected |
| `info` | `Info` | Informational |
| `pending` | `Clock` | Awaiting action |
| `neutral` | `Circle` | No clinical judgement (label supplied by caller) |

Tabular clinical numbers use `tabular-nums` so digits do not shift between readings.

## Components

All clinical primitives live in [components/nurse-portal/ui/](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui).

| Component | File | Role |
| --- | --- | --- |
| `ClinicalPanel` | [clinical-panel.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-panel.tsx) | Titled section surface: header (icon + title + optional subtitle + count + action) and body. The unit of page composition. |
| `ClinicalStatTile` | [clinical-stat-tile.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-stat-tile.tsx) | Shift metric. `value` is always real data. Optional `href` makes it a link. |
| `ClinicalStatusBadge` | [clinical-status-badge.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-status-badge.tsx) | Clinical state chip (icon + label + tone). |
| `ClinicalEmptyState` | [clinical-states.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-states.tsx) | No-data state with optional action. |
| `ClinicalErrorState` | [clinical-states.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-states.tsx) | Error state with retry. `role="alert"`. |
| `ClinicalSkeleton` / `ClinicalListSkeleton` | [clinical-states.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/ui/clinical-states.tsx) | Loading placeholders; the list variant mirrors a clinical row list. |

Supporting CSS classes (portal.css):

- `.clinical-panel` — panel surface (radius, border, soft shadow).
- `.clinical-panel-header` — header with hairline divider.
- `.clinical-count` — numeric counter pill.
- `.clinical-row` — the mobile-first replacement for wide data tables.
- `.clinical-scroll-x` — reserved for genuine tables on desktop only.
- `.clinical-skeleton` — shimmer placeholder (disabled under `prefers-reduced-motion`).

> **CSS caveat (important for future work):** `.clinical-panel` and `.clinical-row` are declared in `portal.css` **outside any `@layer`**, so Tailwind utilities cannot override their padding, alignment, or border. Use utility classes *alongside* them, not to contradict them. When a card needs different spacing, don't apply `.clinical-row` — compose the layout with utilities directly.

### Interactive patterns

- **Filters:** a search input (`min-h-12`, rounded-2xl, muted surface, focus ring) followed by scrollable chip rows. Chips carry `aria-pressed`. Active chip = `bg-medical-500 text-white shadow-glow-medical`.
- **Lists:** card rows (`.clinical-row` or a composed card) rather than tables. Patient/task/report rows are links or buttons with `min-h-11`/`min-h-9` targets.
- **Tabs:** `role="tablist"` with `role="tab"` + `aria-selected`, wrapping the tab content in `role="tabpanel"` inside `AnimatePresence`.
- **Modals:** bottom-sheet on mobile (`items-end`, `rounded-t-[2rem]`), centered dialog on `sm:`+; `role="dialog"` + `aria-modal`.
- **Clinical input dialogs:** `MedicationDoseDialog` ([medication-dose-dialog.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/medication-dose-dialog.tsx)) re-checks patient and drug identity before capture, requires a reason for Missed/reject, and stays open until the backend confirms.

## Interaction Rules

1. **No optimistic clinical writes.** A dose is marked administered only after the API confirms. The dialog says so explicitly and does not close on submit — only on confirmed success. On failure it stays open with an error toast.
2. **Never show a local status change as a successful administration.**
3. **Prevent double submission.** Mutations expose `isPending` (`isRecording` / `isReviewing`) and disable their trigger.
4. **Every async surface has four states:** loading, error (with retry), empty, success. A loading state must never be mistakable for a result.
5. **No fabricated clinical signals.** Alerts come only from real data (`utils/vital-alerts.ts`, backend dose status, real task occurrences).

## Mobile-First Rules

- Target widths: **360 / 375 / 390 / 430px**.
- No horizontal page overflow (`overflow-x: clip`); no nested scroll traps. Horizontal scrolling is limited to intentional chip rows and, on desktop, genuine tables.
- Tables become lists/cards on mobile.
- Touch targets ≥ ~44px for clinical actions.
- Safe-area insets respected by the bottom nav and the workspace bottom padding.
- On desktop the layout widens (`md:max-w-none`) so patient list and clinical detail can be read together.

## Module Application Map

| Module | Route / component | Applied pattern |
| --- | --- | --- |
| Dashboard | [page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/nurse-portal/page.tsx) | Shift banner + `ClinicalStatTile` summary + `ClinicalPanel` task timeline, patient list, medication board, professional status. All numbers from real queries. |
| Patient list | [page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/nurse-portal/patient-management/page.tsx) | Search + filters, scannable patient cards, quick vitals capture, link to profile. |
| Patient profile | [page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/nurse-portal/patient/[id]/page.tsx) | Identity header, clinical summary (real DTO fields only), sticky tab bar (vitals / meds / reports / services / labs / care). |
| Kardex | [shift-medication-board.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/shift-medication-board.tsx) | Split into "needs action" / "recorded"; dose cards show drug, dose, route, time, delay, status; capture via `MedicationDoseDialog`. |
| Vital signs | [vitals-manager.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/vitals-manager.tsx), [vital-signs-list.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/vital-signs-list.tsx) | Alert banner, next-due badge, chart panel, history cards with tone-based colouring and compliance badges. SignalR live updates preserved. |
| Nursing reports | [page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/nurse-portal/reports/page.tsx) | Summary tiles, search + shift/patient filters, report cards, detail modal, edit overlay. Shift is shown as a neutral pill, not a clinical tone. |
| Care tasks | [care-tasks-client.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/care-tasks-client.tsx) | Date/scope/patient filters, status summary tiles, quick filters, tasks grouped per patient, execution drawer. |

## Accessibility

- Persian RTL throughout, including Jalali dates and Persian numerals where already used.
- Clinical state is always icon + text, never colour alone.
- Interactive elements are real `button`/`a` with labels; toggles use `aria-pressed`, tabs use `aria-selected`, dialogs use `role="dialog"` + `aria-modal`.
- Decorative icons are `aria-hidden`.
- `prefers-reduced-motion` disables the skeleton shimmer and row transitions.

## Motion

Restrained: `framer-motion` entrance fades/slide (`y: 8`, ~0.18s) for tab panels and list items; `AnimatePresence` for tab and sheet transitions; no motion that delays a clinical read. All motion is decorative and non-blocking.
