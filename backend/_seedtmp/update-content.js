const API = "http://localhost:5021/api";
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const loginRes = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "amirrezafarzamfar@gmail.com", password: "@Amir1377" }),
  });
  const login = await loginRes.json();
  if (!login.token) { console.error("LOGIN FAIL", login); process.exit(1); }
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${login.token}` };

  // Read existing training first (to preserve fields + pass validator)
  const existingRes = await fetch(`${API}/academy/trainings/admin/1`, { headers });
  if (!existingRes.ok) { console.error("FETCH fail", existingRes.status, await existingRes.text()); process.exit(2); }
  const ex = await existingRes.json();
  console.log("Fetched Training Id=" + ex.id + " Title=" + ex.title);

  // Read blocks JSON
  const blocksJson = fs.readFileSync(path.join(__dirname, "caregiver.content.json"), "utf8");

  const payload = {
    title: ex.title,
    slug: ex.slug,
    shortDescription: ex.shortDescription,
    coverImageUrl: ex.coverImageUrl ?? null,
    categoryId: Number(ex.categoryId),
    estimatedDurationMinutes: Number(ex.estimatedDurationMinutes),
    allowedRoles: Array.isArray(ex.allowedRoles) && ex.allowedRoles.length ? ex.allowedRoles : ["Nurse","AssistantNurse","ElderlyCareAssistant"],
    assessmentFormId: ex.assessmentFormId ?? null,
    isMandatory: true,
    mandatoryKind: 1, // Onboarding (use plain int, enum MandatoryKind = {None=0, Onboarding=1, ReCertification=2})
    passingThresholdPercent: 80,
    maxExamAttempts: 3,
    scientificSource: ex.scientificSource ?? "راهنمای ملی مراقبت از سالمند در منزل (نسخه ۱۴۰۵)",
    lastReviewedDate: ex.lastReviewedDate ?? "2026-10-05T00:00:00.000Z",
    approvedBy: ex.approvedBy ?? "مریم رضایی – کارشناس ارشد پرستاری سالمندی",
    status: 1, // Published
    publishedAt: ex.publishedAt ?? new Date().toISOString(),
    contentJson: blocksJson,
    contentHtml: null
  };

  console.log("Payload sample: mandatoryKind=", payload.mandatoryKind, typeof payload.mandatoryKind, "| isMandatory=", payload.isMandatory, typeof payload.isMandatory);
  console.log("ContentJson typeof:", typeof payload.contentJson, "length:", payload.contentJson.length);

  const put = await fetch(`${API}/academy/trainings/1`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
  });
  if (!put.ok) { console.error("PUT FAIL (" + put.status + "):", await put.text()); process.exit(3); }
  const saved = await put.json();
  console.log("OK saved training id=" + saved.id + " | contentJson length=" + (saved.contentJson?.length ?? 0));
}
main().catch(e => { console.error("UNEXPECTED", e); process.exit(9); });
