"use client";

import Link from "next/link";
import {
  Plus,
  GraduationCap,
  Edit,
  Trash2,
  Search,
  Filter,
  ToggleLeft,
  ToggleRight,
  Eye,
  BarChart3,
  Users,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCcw,
  Tag,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { academyService } from "@/services/academy.service";
import {
  AcademyDashboardStatsDto,
  MandatoryKind,
  PagedResponse,
  TrainingListItemAdmin,
  TrainingStatus,
} from "@/types/academy";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import {
  MandatoryKindClass,
  MandatoryKindLabel,
  TrainingStatusClass,
  TrainingStatusLabel,
  formatPercent,
} from "@/lib/academy-display";
import { cn } from "@/lib/utils";
import Image from "next/image";

const PAGE_SIZE = 10;

export default function AdminAcademyListPage() {
  const [pageNumber, setPageNumber] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [status, setStatus] = useState<number | "">("");
  const [isMandatory, setIsMandatory] = useState<"" | boolean>("");

  const [page, setPage] = useState<PagedResponse<TrainingListItemAdmin> | null>(null);
  const [stats, setStats] = useState<AcademyDashboardStatsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);

  const loadCategories = async () => {
    try {
      const list = await academyService.getCategories(true);
      setCategories(list.map((c) => ({ id: c.id, name: c.name })));
    } catch (e) {
      console.error(e);
    }
  };

  const loadStats = async () => {
    try {
      setStats(await academyService.getDashboardStats());
    } catch (e) {
      console.error(e);
    }
  };

  const loadList = async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        pageNumber,
        pageSize: PAGE_SIZE,
      };
      if (search.trim()) params.search = search.trim();
      if (categoryId !== "") params.categoryId = Number(categoryId);
      if (status !== "") params.status = Number(status);
      if (isMandatory !== "") params.isMandatory = isMandatory;

      setPage(await academyService.getAdminTrainings(params));
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || "خطا در بارگذاری آموزش‌ها");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
    loadStats();
  }, []);

  useEffect(() => {
    loadList();
  }, [pageNumber, search, categoryId, status, isMandatory]);

  const handleToggleStatus = async (t: TrainingListItemAdmin) => {
    const next =
      t.status === TrainingStatus.Published
        ? TrainingStatus.Archived
        : TrainingStatus.Published;
    Swal.fire({
      title:
        next === TrainingStatus.Published
          ? "آموزش منتشر شود؟"
          : "آموزش غیرفعال (آرشیو) شود؟",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#0d9488",
      cancelButtonColor: "#64748b",
      confirmButtonText: "بله",
      cancelButtonText: "انصراف",
      background: "#0f172a",
      color: "#fff",
    }).then(async (r) => {
      if (!r.isConfirmed) return;
      try {
        await academyService.changeTrainingStatus(t.id, { status: next });
        toast.success("وضعیت با موفقیت تغییر کرد");
        loadList();
        loadStats();
      } catch (e: any) {
        console.error(e);
        toast.error(e?.response?.data?.message || "خطا در تغییر وضعیت");
      }
    });
  };

  const handleDelete = async (t: TrainingListItemAdmin) => {
    Swal.fire({
      title: "حذف آموزش؟",
      text: "این عملیات سوابق آموزشی کاربران را حذف نمی‌کند (Soft behavior در سرویس).",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
      confirmButtonText: "حذف کن",
      cancelButtonText: "انصراف",
      background: "#0f172a",
      color: "#fff",
    }).then(async (r) => {
      if (!r.isConfirmed) return;
      try {
        await academyService.updateTraining(t.id, {
          ...(t as any),
          status: TrainingStatus.Archived,
        });
        toast.success("آموزش غیرفعال شد");
        loadList();
        loadStats();
      } catch (e: any) {
        toast.error(e?.response?.data?.message || "خطا در انجام عملیات");
      }
    });
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategoryId("");
    setStatus("");
    setIsMandatory("");
    setPageNumber(1);
  };

  const items = page?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <GraduationCap className="text-teal-400" />
            آکادمی سالمندیار
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            مدیریت آموزش‌ها، دسته‌بندی‌ها و پیگیری پیشرفت پرسنل
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Link
            href="/dashboard/admin/academy/reports"
            className="flex items-center justify-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-white hover:bg-slate-600 transition-colors"
          >
            <BarChart3 size={16} />
            گزارش‌ها
          </Link>
          <Link
            href="/dashboard/admin/academy/categories"
            className="flex items-center justify-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-white hover:bg-slate-600 transition-colors"
          >
            <Tag size={16} />
            دسته‌بندی‌ها
          </Link>
          <Link
            href="/dashboard/admin/academy/create"
            className="flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-white hover:bg-teal-600 transition-colors shadow-lg shadow-teal-500/20"
          >
            <Plus size={18} />
            آموزش جدید
          </Link>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="کل آموزش‌ها"
          value={String(stats?.totalTrainings ?? 0)}
          icon={<GraduationCap size={20} />}
          color="bg-teal-500/10 text-teal-400"
        />
        <StatCard
          label="منتشر شده"
          value={String(stats?.totalPublishedTrainings ?? 0)}
          icon={<CheckCircle2 size={20} />}
          color="bg-emerald-500/10 text-emerald-400"
        />
        <StatCard
          label="مطالعه تکمیل‌شده"
          value={String(stats?.totalStudyCompleted ?? 0)}
          icon={<Eye size={20} />}
          color="bg-amber-500/10 text-amber-400"
        />
        <StatCard
          label="آزمون قبول‌شده"
          value={String(stats?.totalExamPassed ?? 0)}
          icon={<Award size={20} />}
          color="bg-indigo-500/10 text-indigo-400"
        />
      </div>

      {/* Filters */}
      <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <Filter size={16} />
          <span className="text-sm font-bold">فیلترها</span>
          <button
            onClick={handleResetFilters}
            className="mr-auto inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <RefreshCcw size={14} />
            پاکسازی
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-500" size={16} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              placeholder="جستجوی عنوان..."
              className="w-full h-10 pr-10 pl-3 rounded-xl bg-slate-900/60 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value === "" ? "" : Number(e.target.value));
              setPageNumber(1);
            }}
            className="h-10 px-3 rounded-xl bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
          >
            <option value="">همه دسته‌ها</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value === "" ? "" : Number(e.target.value));
              setPageNumber(1);
            }}
            className="h-10 px-3 rounded-xl bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
          >
            <option value="">همه وضعیت‌ها</option>
            {[
              TrainingStatus.Draft,
              TrainingStatus.Published,
              TrainingStatus.Archived,
            ].map((s) => (
              <option key={s} value={s}>
                {TrainingStatusLabel[s]}
              </option>
            ))}
          </select>
          <select
            value={String(isMandatory)}
            onChange={(e) => {
              const v = e.target.value;
              setIsMandatory(v === "" ? "" : v === "true");
              setPageNumber(1);
            }}
            className="h-10 px-3 rounded-xl bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
          >
            <option value="">اجباری / اختیاری: همه</option>
            <option value="true">فقط اجباری‌ها</option>
            <option value="false">فقط اختیاری‌ها</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-grid min-w-full text-sm text-right">
            <thead className="bg-slate-900/60 text-slate-400 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-right">آموزش</th>
                <th className="px-4 py-3">دسته</th>
                <th className="px-4 py-3">اجباری</th>
                <th className="px-4 py-3">وضعیت</th>
                <th className="px-4 py-3">
                  <Users size={14} className="inline ml-1" />
                  شروع‌شده
                </th>
                <th className="px-4 py-3">
                  <Eye size={14} className="inline ml-1" />
                  مطالعه
                </th>
                <th className="px-4 py-3">
                  <Award size={14} className="inline ml-1" />
                  قبول
                </th>
                <th className="px-4 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    در حال بارگذاری...
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-400 bg-slate-900/30"
                  >
                    هیچ آموزشی با این فیلترها یافت نشد.
                  </td>
                </tr>
              )}
              {items.map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-slate-900/40 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 min-w-[260px]">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-700/60 border border-slate-700 flex-shrink-0 relative">
                        {t.coverImageUrl ? (
                          <Image
                            src={t.coverImageUrl}
                            alt={t.title}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-slate-500">
                            <GraduationCap size={18} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/admin/academy/${t.id}/edit`}
                          className="text-white font-bold hover:text-teal-400 transition-colors truncate block max-w-[220px]"
                        >
                          {t.title}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                          {t.allowedRoles?.slice(0, 3).map((r) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300"
                            >
                              {r}
                            </span>
                          ))}
                          {t.maxExamAttempts ? (
                            <span>حداکثر {t.maxExamAttempts} دفعه آزمون</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{t.categoryName}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex px-2 py-0.5 rounded-full text-[11px] font-black",
                        MandatoryKindClass[t.mandatoryKind],
                      )}
                    >
                      {MandatoryKindLabel[t.mandatoryKind]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex px-2 py-0.5 rounded-full text-[11px] font-black",
                        TrainingStatusClass[t.status],
                      )}
                    >
                      {TrainingStatusLabel[t.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-center font-bold">
                    {t.totalProgressCount}
                  </td>
                  <td className="px-4 py-3 text-amber-300 text-center font-bold">
                    {t.studyCompletedCount}
                  </td>
                  <td className="px-4 py-3 text-emerald-300 text-center font-bold">
                    {t.examPassedCount}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-center">
                      <button
                        onClick={() => handleToggleStatus(t)}
                        className="p-2 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 hover:text-white transition-colors"
                        title={t.status === TrainingStatus.Published ? "غیرفعال" : "انتشار"}
                      >
                        {t.status === TrainingStatus.Published ? (
                          <ToggleRight size={16} />
                        ) : (
                          <ToggleLeft size={16} />
                        )}
                      </button>
                      <Link
                        href={`/dashboard/admin/academy/${t.id}/edit`}
                        className="p-2 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 transition-colors"
                        title="ویرایش"
                      >
                        <Edit size={16} />
                      </Link>
                      <Link
                        href={`/dashboard/admin/academy/reports?trainingId=${t.id}`}
                        className="p-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 transition-colors"
                        title="گزارش پیشرفت"
                      >
                        <BarChart3 size={16} />
                      </Link>
                      <button
                        onClick={() => handleDelete(t)}
                        className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                        title="غیرفعال / حذف منطقی"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && page && page.totalCount > 0 && (
          <div className="flex items-center justify-between gap-4 p-4 border-t border-slate-700/60 bg-slate-900/40">
            <div className="text-xs text-slate-400">
              مجموع {page.totalCount} رکورد — صفحه {page.pageNumber} از{" "}
              {Math.ceil(page.totalCount / (page.pageSize || 1))}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                disabled={!page.hasPrevious}
                className="p-2 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
              <span className="text-sm font-bold text-white min-w-[40px] text-center">
                {page.pageNumber}
              </span>
              <button
                onClick={() => setPageNumber((p) => p + 1)}
                disabled={!page.hasNext}
                className="p-2 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-800/80 border border-slate-700/60 p-4 flex items-center gap-3 hover:border-teal-500/40 transition-colors">
      <div
        className={cn(
          "w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0",
          color,
        )}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-slate-400">{label}</div>
        <div className="text-2xl font-black text-white mt-0.5">{value}</div>
      </div>
    </div>
  );
}
