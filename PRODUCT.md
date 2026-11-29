# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: caregivers in the field (the nurse portal).** Role families served by `/nurse-portal`, per `frontend/src/app/nurse-portal/layout.tsx`: `Nurse`, `AssistantNurse`, `ElderlyCareAssistant`, `Physiotherapist`. They work with elderly patients in home-care and residential-care settings, often on a phone, often standing at a bedside, often between tasks. Their job during a shift: know which patients they are responsible for, which one is deteriorating, what is due now, what is overdue, and record the clinical action that was actually performed.

**Secondary audiences already in the product (not the target of this work):** organization owners/admins (patient, personnel, service, shift, report management), patients and their families (patient portal), and platform operators.

## Product Purpose

Salmandyar (سالمندیار) is a multi-tenant SaaS platform that runs elderly-care operations end to end: patient records, scheduling and shifts, service requests, clinical documentation, and caregiver training. The nurse portal exists so a caregiver can complete their clinical day without leaving the workspace — review assigned patients, record vital signs, administer and document medications (kardex), write nursing reports, execute care-plan tasks, capture service requests, and complete assigned assessments and training.

Success means a caregiver records the right clinical action for the right patient in the fewest steps, and never has to trust a screen's appearance over the recorded truth.

## Positioning

Unlike generic clinic EHRs, the workspace is built for dispersed, mobile, multi-tenant elderly care: caregivers move between homes, patients belong to an organization's tenant, and the clinical surface must be trustworthy on a 360px phone as much as on a desktop. The clinical record is the source of truth; the UI only reflects what the backend confirms.

## Operating Context

- **Delivery:** Next.js App Router (frontend) consuming an ASP.NET Core web API. All clinical truth comes from the API; the frontend never invents clinical state.
- **Language/direction:** Persian (Farsi), RTL-first. Clinical content, drug names, and units must stay legible at small sizes.
- **Devices:** mobile-first in the field (target widths 360 / 375 / 390 / 430px), desktop for planning and review. Safe-area aware; no horizontal overflow; no nested scroll traps.
- **Live data:** SignalR hub (`/serviceHub`, `ReceiveVitalUpdate`) pushes vital-sign updates; a notification center and a medication alert banner surface live events.
- **Clinical concepts in active use:** kardex / medication schedule and doses, vital signs with clinical alert thresholds, nursing reports (configurable categories), care plans and their task occurrences, service requests and forms, assessments and exams, mandatory academy training, employment profile and contract.

## Capabilities and Constraints

**Nurse portal routes (confirmed, must be preserved):**
`/nurse-portal` (dashboard), `/patient-management`, `/patient/[id]` (clinical profile — tabs: vitals, meds, reports, services, labs, care [plans | tasks]), `/care-tasks`, `/care-plans/new`, `/care-plans/[id]`, `/care-plans/[id]/edit`, `/vital-signs`, `/reports`, `/services`, `/assessments`, `/assessments/[id]`, `/exams`, `/exams/[id]`, `/academy`, `/academy/[id]`, `/academy/[id]/exam`, `/academy/[id]/certificate`, `/employment-profile`, `/contract`, `/profile`.

**Hard constraints for any redesign of this surface:**
- Preserve every API endpoint and the frontend/backend contract (`frontend/src/services/nurse-portal.service.ts` and `frontend/src/features/medications/hooks/useKardex.ts` are the reference contracts).
- Preserve Authentication/JWT, Role-Based Access Control, and role gating (`caregiverRoles`, `CaregiverProfileGuard`, `ProtectedRoute`).
- Preserve the SignalR notification and live-vitals behaviour.
- Do **not** change the backend or database merely to make UI work easier.
- Do **not** remove an existing capability, and do **not** replace real data with mock data. Known current defects to fix, not imitate: `stats.tasks = 12 // Mock`, hardcoded "آخرین ویزیت" / blood-type values, a no-op "تماس فوری" button (dashboard), and `window.prompt()` used to capture clinical input in the kardex.
- A clinical action is only recorded when the backend confirms it. Never render a local state change as a successful administration.

**Terminology:** کاردکس (kardex/medication), علائم حیاتی (vital signs), گزارش پرستاری (nursing report), برنامه مراقبتی (care plan), وظایف مراقبتی (care tasks), درخواست خدمات (service request), شیفت (shift). UI strings are Persian.

## Brand Commitments

- Product name **سالمندیار / Salmandyar**, with its existing logo mark ("س"). The existing visual identity must be preserved and refined, not replaced.
- Established palette lives in `frontend/src/app/portal/portal.css` (`medical-*` blues, `calm-green-*`, `neutral-warm-*`, soft shadows). These are the platform's incumbent tokens and are binding for continuity.
- Tone: calm, professional, trustworthy healthcare — not playful, not consumer-gadget.

## Evidence on Hand

- Real API contracts and TypeScript domain types exist in-repo: `frontend/src/types/patient.ts` (`CareLevel`, `Patient`, `VitalSign`, `VitalSignAlert`, `NursingReport`, `Medication`, `MedicationSchedule`), `frontend/src/types/medication.ts` (`DoseStatus`, `MedicationAdministrationOutcome`, `MedicationVerificationStatus`, `ShiftSlot`, dose DTOs).
- Real clinical logic exists: `frontend/src/utils/vital-alerts.ts` (vital thresholds + status meta) and `frontend/src/features/medications/lib/administration-ui.ts` (dose status presentation).
- Prior internal design documents live under `.trae/documents/` (e.g., the nurse dashboard ultra-premium redesign).
- **Absences future work must not fabricate:** there is no reference vital range or clinical threshold beyond what `vital-alerts.ts` and the backend define; there is no alert, benchmark, patient, or medication that is not backed by real API data.

## Product Principles

1. **The clinical record is the source of truth.** The UI reflects backend-confirmed state; it never optimistically claims a clinical action succeeded.
2. **Patient safety first.** Never leak data across patients, never let a loading or error state be mistaken for success, and make the patient identity and the drug/dose impossible to confuse.
3. **Answer the shift's questions in one scan.** Who am I responsible for, who is critical, what is due, what is overdue, what is unfinished.
4. **Mobile-first clinical use.** Designed for one hand at a bedside at 360–430px, and for review and planning on desktop.
5. **Redesign the experience, not the logic.** Preserve routes, contracts, roles, and workflows; improve hierarchy, speed, and clarity only.

## Accessibility & Inclusion

- Persian RTL is mandatory across the surface, including number and date presentation (Jalali dates are already used via `date-fns-jalali` / `react-multi-date-picker`).
- Colour must never be the only signal of clinical state — pair it with an icon and text (vital status, dose status, alert severity).
- Minimum touch targets of ~48px for clinical actions (`PortalButton` already enforces this).
