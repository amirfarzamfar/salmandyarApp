const API = "http://localhost:5021/api";
const IDENTIFIER = "amirrezafarzamfar@gmail.com";
const PASSWORD = "@Amir1377";

async function main() {
  const loginRes = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: IDENTIFIER, password: PASSWORD }),
  });
  const login = await loginRes.json();
  if (!login.token) { console.error("LOGIN FAIL", login); process.exit(1); }
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${login.token}` };
  console.log("Logged in as:", login.firstName, login.lastName, "| role:", login.role);

  // 1. Category: آموزش سالمندیار
  let cat;
  try {
    const catPayload = { name: "آموزش سالمندیار", slug: "salmandyar-academy", description: "دسته‌بندی کلی آموزش‌های پرستاری سالمندی، کمک پرستار و مراقب سالمند", isActive: true, sortOrder: 1 };
    const r = await fetch(`${API}/academy/categories`, { method: "POST", headers, body: JSON.stringify(catPayload) });
    if (!r.ok) throw new Error(await r.text());
    cat = await r.json();
    console.log("Category CREATED id=" + cat.id);
  } catch (e) {
    console.log("Category POST failed — fetching list... (maybe exists)");
    const list = await (await fetch(`${API}/academy/categories`, { headers })).json();
    cat = list.find(x => x.name === "آموزش سالمندیار") || list[0];
    if (!cat) { console.error("No category usable", e.message); process.exit(2); }
    console.log("Category FOUND id=" + cat.id);
  }

  // 2. Training: caregiver basics 18-chapters metadata
  const payload = {
    title: "آموزش پایه مراقب سالمند (دوره جامع ۱۸ فصل)",
    slug: "caregiver-basics-18-chapters",
    shortDescription: "دوره اجباری شروع همکاری (Onboarding) برای پرستار، کمک پرستار و کمک مراقب سالمند شامل ۱۸ فصل در حوزه کرامت، ارتباط، دمانس، ایمنی منزل، تغذیه، بهداشت، دارو، هشدارها، سوءرفتار، ثبت گزارش و مرزهای حرفه‌ای.",
    coverImageUrl: null,
    categoryId: Number(cat.id),
    estimatedDurationMinutes: 360,
    allowedRoles: ["Nurse", "AssistantNurse", "ElderlyCareAssistant"],
    assessmentFormId: null,
    isMandatory: true,
    mandatoryKind: 1, // Onboarding
    passingThresholdPercent: 80,
    maxExamAttempts: 3,
    scientificSource: "راهنمای ملی مراقبت از سالمند در منزل (نسخه ۱۴۰۵) + دستورالعمل‌های وزارت بهداشت در مورد استانداردهای مراقب روزمره و ایمنی دارویی",
    lastReviewedDate: "2026-10-05T00:00:00.000Z",
    approvedBy: "مریم رضایی – کارشناس ارشد پرستاری سالمندی / مدیرآموزش آکادمی",
    status: 1, // Published
    publishedAt: new Date().toISOString(),
    contentJson: "[]",
    contentHtml: null
  };
  const tr = await fetch(`${API}/academy/trainings`, { method: "POST", headers, body: JSON.stringify(payload) });
  if (!tr.ok) { console.error("TRAINING FAIL (" + tr.status + "):", await tr.text()); process.exit(3); }
  const t = await tr.json();
  console.log("TRAINING CREATED id=" + t.id + " title=" + t.title);
  console.log("\n✅ DONE: Seed (category + training metadata) completed successfully via Admin API.");
}
main().catch(e => { console.error("UNEXPECTED", e); process.exit(9); });
