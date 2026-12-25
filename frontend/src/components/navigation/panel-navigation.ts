export type PanelKey = "dashboard" | "nurse" | "portal";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

type PanelNav = {
  title: string;
  description?: string;
  breadcrumbs: BreadcrumbItem[];
  backHref?: string;
  show: boolean;
};

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function getDashboardNav(pathname: string): PanelNav {
  if (!pathname.startsWith("/dashboard")) return { title: "", breadcrumbs: [], show: false };

  const breadcrumbs: BreadcrumbItem[] = [{ label: "داشبورد", href: "/dashboard" }];

  if (pathname === "/dashboard") {
    return { title: "داشبورد", breadcrumbs, show: false };
  }

  if (pathname === "/dashboard/patients") {
    return { title: "مدیریت بیماران", description: "مدیریت پرونده‌ها، وضعیت بیماران و دسترسی سریع به جزئیات هر بیمار.", breadcrumbs: [...breadcrumbs, { label: "مدیریت بیماران" }], backHref: "/dashboard", show: true };
  }

  if (/^\/dashboard\/patients\/[^/]+\/profile-wizard$/.test(pathname)) {
    return {
      title: "ویرایش پروفایل درمانی",
      description: "مراحل پرونده درمانی بیمار را در این صفحه تکمیل یا ویرایش کنید.",
      breadcrumbs: [...breadcrumbs, { label: "مدیریت بیماران", href: "/dashboard/patients" }, { label: "جزئیات بیمار" }, { label: "ویرایش پروفایل درمانی" }],
      backHref: "/dashboard/patients",
      show: false,
    };
  }

  if (pathname.startsWith("/dashboard/patients/")) {
    return {
      title: "جزئیات بیمار",
      description: "پرونده، تاریخچه و اطلاعات عملیاتی بیمار را در این صفحه مدیریت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "مدیریت بیماران", href: "/dashboard/patients" }, { label: "جزئیات بیمار" }],
      backHref: "/dashboard/patients",
      show: true,
    };
  }

  if (pathname === "/dashboard/services") {
    return { title: "مدیریت خدمات", description: "خدمات فعال، دسته‌بندی‌ها و فرم‌های پیش‌فرض هر خدمت را مدیریت کنید.", breadcrumbs: [...breadcrumbs, { label: "مدیریت خدمات" }], backHref: "/dashboard", show: true };
  }

  if (pathname === "/dashboard/personnel") {
    return { title: "مدیریت پرسنل", breadcrumbs: [...breadcrumbs, { label: "مدیریت پرسنل" }], backHref: "/dashboard", show: true };
  }

  if (pathname.startsWith("/dashboard/personnel/employment-profile")) {
    return {
      title: "پروفایل استخدامی",
      description: "اطلاعات استخدامی، مدارک و وضعیت حرفه‌ای نیرو را در این صفحه بررسی کنید.",
      breadcrumbs: [...breadcrumbs, { label: "مدیریت پرسنل", href: "/dashboard/personnel" }, { label: "پروفایل استخدامی" }],
      backHref: "/dashboard/personnel",
      show: true,
    };
  }

  if (pathname === "/dashboard/reports") {
    return { title: "گزارش‌ها", breadcrumbs: [...breadcrumbs, { label: "گزارش‌ها" }], backHref: "/dashboard", show: true };
  }

  if (pathname.startsWith("/dashboard/my-assessments")) {
    return {
      title: "آزمون‌های من",
      description: "آزمون‌ها و فرم‌های اختصاص داده‌شده به شما در این بخش نمایش داده می‌شوند.",
      breadcrumbs: [...breadcrumbs, { label: "آزمون‌های من" }],
      backHref: "/dashboard",
      show: true,
    };
  }

  if (pathname.startsWith("/dashboard/assessments/")) {
    return {
      title: "تکمیل آزمون",
      description: "به سوالات آزمون اختصاص داده‌شده پاسخ دهید و در پایان پاسخ‌ها را ثبت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "آزمون‌های من", href: "/dashboard/my-assessments" }, { label: "تکمیل آزمون" }],
      backHref: "/dashboard/my-assessments",
      show: true,
    };
  }

  if (pathname.startsWith("/dashboard/organization/marketplace")) {
    const orgMarketplaceBase: BreadcrumbItem[] = [...breadcrumbs, { label: "پنل سازمان", href: "/dashboard/organization" }, { label: "یار بازار", href: "/dashboard/organization/marketplace" }];
    if (pathname.startsWith("/dashboard/organization/marketplace/bookings")) {
      return { title: "رزروهای بازار سازمان", description: "رزروهای مرتبط با ارائه‌دهندهٔ حقوقی سازمان را بررسی کنید.", breadcrumbs: [...orgMarketplaceBase, { label: "رزروها" }], backHref: "/dashboard/organization/marketplace", show: true };
    }
    if (pathname.startsWith("/dashboard/organization/marketplace/proposals")) {
      return { title: "پیشنهادهای بازار سازمان", description: "پیشنهادهای ثبت‌شده توسط ارائه‌دهندهٔ حقوقی سازمان را بررسی کنید.", breadcrumbs: [...orgMarketplaceBase, { label: "پیشنهادها" }], backHref: "/dashboard/organization/marketplace", show: true };
    }
    return {
      title: "یار بازار سازمان",
      description: "پروفایل ارائه‌دهندهٔ حقوقی، خدمات منتشرشده و درخواست‌های مرتبط با سازمان را مدیریت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "پنل سازمان", href: "/dashboard/organization" }, { label: "یار بازار" }],
      backHref: "/dashboard/organization",
      show: true,
    };
  }

  if (pathname.startsWith("/dashboard/admin/")) {
    const adminRoot: BreadcrumbItem = { label: "ادمین", href: "/dashboard/admin/users" };
    const base = [...breadcrumbs, adminRoot];

    if (pathname.startsWith("/dashboard/admin/marketplace")) {
      const marketplaceBase = [...base, { label: "یار بازار", href: "/dashboard/admin/marketplace" }];
      if (pathname.startsWith("/dashboard/admin/marketplace/providers")) {
        return { title: "ارائه‌دهندگان و اعتبارسنجی", description: "پروفایل ارائه‌دهندگان و سطوح اعتبارسنجی را بررسی و تأیید کنید.", breadcrumbs: [...marketplaceBase, { label: "ارائه‌دهندگان و اعتبارسنجی" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/listings")) {
        return { title: "بازبینی خدمات", description: "خدمات ارسال‌شده توسط ارائه‌دهندگان را تأیید یا رد کنید.", breadcrumbs: [...marketplaceBase, { label: "بازبینی خدمات" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/requests")) {
        return { title: "درخواست‌های بازار", description: "درخواست‌های خدمت ثبت‌شده و وضعیت آن‌ها را مدیریت کنید.", breadcrumbs: [...marketplaceBase, { label: "درخواست‌های بازار" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/proposals")) {
        return { title: "پیشنهادهای بازار", description: "پیشنهادهای قیمت ارائه‌دهندگان را بررسی کنید.", breadcrumbs: [...marketplaceBase, { label: "پیشنهادها" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/bookings")) {
        return { title: "رزروهای بازار", description: "رزروهای قطعی‌شده و وضعیت آن‌ها را مدیریت کنید.", breadcrumbs: [...marketplaceBase, { label: "رزروها" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/reviews")) {
        return { title: "نظرات بازار", description: "نظرات و امتیازهای ثبت‌شده را بازبینی و مدیریت کنید.", breadcrumbs: [...marketplaceBase, { label: "نظرات" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/complaints")) {
        return { title: "شکایت‌های بازار", description: "شکایت‌ها و اختلاف‌های ثبت‌شده را بررسی و تعیین وضعیت کنید.", breadcrumbs: [...marketplaceBase, { label: "شکایت‌ها" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/support")) {
        return { title: "پشتیبانی بازار", description: "تیکت‌های پشتیبانی بازار را مدیریت و پاسخ دهید.", breadcrumbs: [...marketplaceBase, { label: "پشتیبانی" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/replacements")) {
        return { title: "جایگزینی نیروی بازار", description: "درخواست‌های جایگزینی نیرو را بررسی و تعیین وضعیت کنید.", breadcrumbs: [...marketplaceBase, { label: "جایگزینی نیرو" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/care-integration")) {
        return { title: "یکپارچگی مراقبتی رزروها", description: "اتصال رزروها به پرونده، برنامهٔ مراقبتی و تخصیص پرستار را نظارت و تأیید کنید.", breadcrumbs: [...marketplaceBase, { label: "یکپارچگی مراقبتی" }], backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/business")) {
        const businessBase = [...marketplaceBase, { label: "کسب‌وکار و مالی", href: "/dashboard/admin/marketplace/business/reports" }];
        if (pathname.startsWith("/dashboard/admin/marketplace/business/commission-rules")) {
          return { title: "قواعد کمیسیون پلتفرم", description: "قواعد سراسری، دسته‌ای و اختصاصی کمیسیون بازار را مدیریت کنید.", breadcrumbs: [...businessBase, { label: "کمیسیون" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/business/payments")) {
          return { title: "پرداخت‌های بازار", description: "پرداخت‌های رزروها را ثبت، تأیید و بازگشت دهید.", breadcrumbs: [...businessBase, { label: "پرداخت‌ها" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/business/settlements")) {
          return { title: "تسویه‌های ارائه‌دهنده", description: "درخواست‌های تسویه را پردازش، تأیید یا لغو کنید.", breadcrumbs: [...businessBase, { label: "تسویه‌ها" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/business/plans")) {
          return { title: "پلن‌های اشتراک ارائه‌دهنده", description: "پلن‌های اشتراک سازمانی/ارائه‌دهنده و مزایای آن‌ها را مدیریت کنید.", breadcrumbs: [...businessBase, { label: "پلن‌های اشتراک" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/business/subscriptions")) {
          return { title: "اشتراک‌های ارائه‌دهنده", description: "اشتراک‌های فعال و وضعیت آن‌ها را مدیریت کنید.", breadcrumbs: [...businessBase, { label: "اشتراک‌ها" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/business/contracts")) {
          return { title: "قراردادهای بازار", description: "قراردادهای میان متقاضی و ارائه‌دهنده را بررسی کنید.", breadcrumbs: [...businessBase, { label: "قراردادها" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        return { title: "گزارش تجاری بازار", description: "درآمد، کمیسیون و تفکیک درآمد بازار را تحلیل کنید.", breadcrumbs: businessBase, backHref: "/dashboard/admin/marketplace", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/marketplace/intelligence")) {
        const intelligenceBase = [...marketplaceBase, { label: "هوش بازار", href: "/dashboard/admin/marketplace/intelligence" }];
        if (pathname.startsWith("/dashboard/admin/marketplace/intelligence/performance")) {
          return { title: "عملکرد ارائه‌دهندگان", description: "شاخص‌های عملکرد و امتیاز ارائه‌دهندگان را تحلیل کنید.", breadcrumbs: [...intelligenceBase, { label: "عملکرد ارائه‌دهندگان" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/intelligence/growth")) {
          return { title: "گسترش و پوشش بازار", description: "پوشش شهرها، دسته‌بندی‌ها و رشد بازار را بررسی کنید.", breadcrumbs: [...intelligenceBase, { label: "گسترش و پوشش" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        if (pathname.startsWith("/dashboard/admin/marketplace/intelligence/pricing")) {
          return { title: "قیمت‌گذاری و پیش‌بینی ظرفیت", description: "پیشنهاد قیمت مبتنی بر داده و پیش‌بینی ظرفیت ارائه‌دهندگان.", breadcrumbs: [...intelligenceBase, { label: "قیمت‌گذاری و ظرفیت" }], backHref: "/dashboard/admin/marketplace", show: true };
        }
        return { title: "تحلیل تقاضای جغرافیایی", description: "تقاضا، عرضه و نسبت کمبود ارائه‌دهنده به تفکیک شهر و دستهٔ خدمت.", breadcrumbs: intelligenceBase, backHref: "/dashboard/admin/marketplace", show: true };
      }
      return { title: "دسته‌بندی‌های بازار", description: "ساختار درخت دسته‌بندی خدمات بازار را مدیریت کنید.", breadcrumbs: marketplaceBase, backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/users")) {
      return { title: "مدیریت کاربران", breadcrumbs: [...base, { label: "مدیریت کاربران" }], backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/shifts")) {
      return { title: "مدیریت شیفت‌ها", breadcrumbs: [...base, { label: "مدیریت شیفت‌ها" }], backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/patient-services")) {
      return {
        title: "مدیریت خدمات بیماران",
        description: "ثبت، برنامه‌ریزی، تخصیص و پیگیری خدمات بیماران",
        breadcrumbs: [...base, { label: "مدیریت خدمات بیماران" }],
        backHref: "/dashboard",
        show: true,
      };
    }

    if (pathname.startsWith("/dashboard/admin/home-care-requests")) {
      return {
        title: "درخواست‌های Home Care",
        description: "پرونده‌های خدمات منزل، وضعیت‌ها و ارتباطات بیماران را از یک مرکز واحد مدیریت کنید.",
        breadcrumbs: [...base, { label: "درخواست‌های Home Care" }],
        backHref: "/dashboard",
        show: true,
      };
    }

    if (pathname.startsWith("/dashboard/admin/guest-requests")) {
      return {
        title: "درخواست‌های بدون ثبت‌نام",
        description: "درخواست‌های ثبت‌شده از لندینگ را بررسی، پیگیری و تبدیل به بیمار کنید.",
        breadcrumbs: [...base, { label: "درخواست‌های بدون ثبت‌نام" }],
        backHref: "/dashboard",
        show: true,
      };
    }

    if (pathname.startsWith("/dashboard/admin/medication-administration")) {
      return { title: "پایش مصرف دارو", breadcrumbs: [...base, { label: "پایش مصرف دارو" }], backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/report-config")) {
      return { title: "پیکربندی گزارشات", breadcrumbs: [...base, { label: "پیکربندی گزارشات" }], backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/matching")) {
      return { title: "تطبیق هوشمند", breadcrumbs: [...base, { label: "تطبیق هوشمند" }], backHref: "/dashboard", show: true };
    }

    if (startsWithAny(pathname, ["/dashboard/admin/settings/notifications", "/dashboard/admin/settings/auth-otp", "/dashboard/admin/settings/password-reset", "/dashboard/admin/settings/medication-alerts", "/dashboard/admin/settings/social-links"])) {
      const settingsBase = [...base, { label: "تنظیمات", href: "/dashboard/admin/settings/notifications" }];
      if (pathname.startsWith("/dashboard/admin/settings/notifications")) {
        return { title: "تنظیمات پیام", breadcrumbs: [...settingsBase, { label: "تنظیمات پیام" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/settings/auth-otp")) {
        return { title: "ورود با رمز یکبار مصرف", breadcrumbs: [...settingsBase, { label: "ورود با رمز یکبار مصرف" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/settings/password-reset")) {
        return { title: "بازیابی رمز عبور", breadcrumbs: [...settingsBase, { label: "بازیابی رمز عبور" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/settings/social-links")) {
        return { title: "شبکه‌های اجتماعی", breadcrumbs: [...settingsBase, { label: "شبکه‌های اجتماعی" }], backHref: "/dashboard", show: true };
      }
      return { title: "تنظیم پیام هشدار دارو", breadcrumbs: [...settingsBase, { label: "تنظیم پیام هشدار دارو" }], backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/assessments")) {
      const assessmentsBase = [...base, { label: "مدیریت آزمون‌ها", href: "/dashboard/admin/assessments" }];
      if (pathname === "/dashboard/admin/assessments") {
        return { title: "لیست آزمون‌ها", breadcrumbs: [...assessmentsBase, { label: "لیست آزمون‌ها" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/assessments/create")) {
        return { title: "ایجاد آزمون", breadcrumbs: [...assessmentsBase, { label: "ایجاد آزمون" }], backHref: "/dashboard/admin/assessments", show: true };
      }
      if (pathname.includes("/edit")) {
        return { title: "ویرایش آزمون", breadcrumbs: [...assessmentsBase, { label: "ویرایش آزمون" }], backHref: "/dashboard/admin/assessments", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/assessments/user-assignments")) {
        return { title: "مدیریت آزمون کاربران", breadcrumbs: [...assessmentsBase, { label: "مدیریت آزمون کاربران" }], backHref: "/dashboard/admin/assessments", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/assessments/reports/attempt/")) {
        return { title: "جزئیات پاسخ‌نامه", breadcrumbs: [...assessmentsBase, { label: "گزارش آزمون‌ها", href: "/dashboard/admin/assessments/reports" }, { label: "جزئیات پاسخ‌نامه" }], backHref: "/dashboard/admin/assessments/reports", show: false };
      }
      if (pathname.startsWith("/dashboard/admin/assessments/reports/")) {
        return { title: "جزئیات گزارش آزمون", breadcrumbs: [...assessmentsBase, { label: "گزارش آزمون‌ها", href: "/dashboard/admin/assessments/reports" }, { label: "جزئیات گزارش آزمون" }], backHref: "/dashboard/admin/assessments/reports", show: false };
      }
      if (pathname.startsWith("/dashboard/admin/assessments/reports")) {
        return { title: "گزارش آزمون‌ها", breadcrumbs: [...assessmentsBase, { label: "گزارش آزمون‌ها" }], backHref: "/dashboard/admin/assessments", show: true };
      }
      return { title: "مدیریت آزمون‌ها", breadcrumbs: assessmentsBase, backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/user-evaluations")) {
      const evalBase = [...base, { label: "مدیریت ارزیابی کاربران", href: "/dashboard/admin/user-evaluations" }];
      if (pathname === "/dashboard/admin/user-evaluations") {
        return { title: "لیست فرم‌های ارزیابی", breadcrumbs: [...evalBase, { label: "لیست فرم‌های ارزیابی" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/user-evaluations/create")) {
        return { title: "ایجاد فرم ارزیابی", breadcrumbs: [...evalBase, { label: "ایجاد فرم ارزیابی" }], backHref: "/dashboard/admin/user-evaluations", show: true };
      }
      if (pathname.includes("/edit")) {
        return { title: "ویرایش فرم ارزیابی", breadcrumbs: [...evalBase, { label: "ویرایش فرم ارزیابی" }], backHref: "/dashboard/admin/user-evaluations", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/user-evaluations/user-assignments")) {
        return { title: "مدیریت ارزیابی کاربران", breadcrumbs: [...evalBase, { label: "مدیریت ارزیابی کاربران" }], backHref: "/dashboard/admin/user-evaluations", show: true };
      }
      return { title: "مدیریت ارزیابی کاربران", breadcrumbs: evalBase, backHref: "/dashboard", show: true };
    }

    if (pathname.startsWith("/dashboard/admin/contracts")) {
      const contractsBase = [...base, { label: "مدیریت قراردادها", href: "/dashboard/admin/contracts" }];
      if (pathname === "/dashboard/admin/contracts") {
        return { title: "لیست شابلون‌های قرارداد", breadcrumbs: [...contractsBase, { label: "لیست شابلون‌ها" }], backHref: "/dashboard", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/contracts/templates/create")) {
        return { title: "ایجاد شابلون قرارداد", breadcrumbs: [...contractsBase, { label: "ایجاد شابلون" }], backHref: "/dashboard/admin/contracts", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/contracts/templates/") && pathname.includes("/edit")) {
        return { title: "ویرایش شابلون قرارداد", breadcrumbs: [...contractsBase, { label: "ویرایش شابلون" }], backHref: "/dashboard/admin/contracts", show: true };
      }
      if (pathname.startsWith("/dashboard/admin/contracts/assignments")) {
        return { title: "تخصیص‌های قرارداد", breadcrumbs: [...contractsBase, { label: "تخصیص‌ها" }], backHref: "/dashboard/admin/contracts", show: true };
      }
      return { title: "مدیریت قراردادها", breadcrumbs: contractsBase, backHref: "/dashboard", show: true };
    }

    return { title: "مدیریت", breadcrumbs: base, backHref: "/dashboard", show: true };
  }

  return { title: "داشبورد", breadcrumbs, backHref: "/dashboard", show: true };
}

function getNurseNav(pathname: string): PanelNav {
  if (!pathname.startsWith("/nurse-portal")) return { title: "", breadcrumbs: [], show: false };

  const breadcrumbs: BreadcrumbItem[] = [{ label: "پنل پرستار", href: "/nurse-portal" }];

  if (pathname === "/nurse-portal") return { title: "داشبورد پرستار", breadcrumbs, show: false };

  if (pathname.startsWith("/nurse-portal/patient-management")) {
    return { title: "مدیریت بیماران", breadcrumbs: [...breadcrumbs, { label: "مدیریت بیماران" }], backHref: "/nurse-portal", show: true };
  }

  if (pathname.startsWith("/nurse-portal/patient/")) {
    return {
      title: "پرونده بیمار",
      description: "علائم حیاتی، داروها، گزارش‌ها و خدمات بیمار را یکجا مدیریت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "مدیریت بیماران", href: "/nurse-portal/patient-management" }, { label: "پرونده بیمار" }],
      backHref: "/nurse-portal/patient-management",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/exams")) {
    if (pathname === "/nurse-portal/exams") {
      return { title: "آزمون‌ها", breadcrumbs: [...breadcrumbs, { label: "آزمون‌ها" }], backHref: "/nurse-portal", show: true };
    }
    return { title: "جزئیات آزمون", description: "سوالات آزمون را تکمیل و نتیجه را در همین مسیر ثبت کنید.", breadcrumbs: [...breadcrumbs, { label: "آزمون‌ها", href: "/nurse-portal/exams" }, { label: "جزئیات آزمون" }], backHref: "/nurse-portal/exams", show: false };
  }

  if (pathname.startsWith("/nurse-portal/assessments")) {
    if (pathname === "/nurse-portal/assessments") {
      return { title: "ارزیابی‌ها", breadcrumbs: [...breadcrumbs, { label: "ارزیابی‌ها" }], backHref: "/nurse-portal", show: true };
    }
    return { title: "جزئیات ارزیابی", description: "فرم ارزیابی را بررسی و پاسخ‌ها را در همین صفحه ثبت کنید.", breadcrumbs: [...breadcrumbs, { label: "ارزیابی‌ها", href: "/nurse-portal/assessments" }, { label: "جزئیات ارزیابی" }], backHref: "/nurse-portal/assessments", show: false };
  }

  if (pathname.startsWith("/nurse-portal/reports")) {
    return { title: "گزارش‌ها", breadcrumbs: [...breadcrumbs, { label: "گزارش‌ها" }], backHref: "/nurse-portal", show: true };
  }

  if (pathname.startsWith("/nurse-portal/services")) {
    return { title: "خدمات", breadcrumbs: [...breadcrumbs, { label: "خدمات" }], backHref: "/nurse-portal", show: true };
  }

  if (pathname.startsWith("/nurse-portal/vital-signs")) {
    return {
      title: "علائم حیاتی",
      description: "ثبت و پایش علائم حیاتی بیماران را از این بخش انجام دهید.",
      breadcrumbs: [...breadcrumbs, { label: "علائم حیاتی" }],
      backHref: "/nurse-portal",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/profile")) {
    return { title: "پروفایل", breadcrumbs: [...breadcrumbs, { label: "پروفایل" }], backHref: "/nurse-portal", show: true };
  }

  if (pathname.startsWith("/nurse-portal/employment-profile")) {
    return { title: "پروفایل استخدامی", breadcrumbs: [...breadcrumbs, { label: "پروفایل استخدامی" }], backHref: "/nurse-portal", show: true };
  }

  if (pathname.startsWith("/nurse-portal/contract")) {
    return {
      title: "قرارداد همکاری",
      description: "قرارداد فعال خود را بررسی، تکمیل و در صورت تأیید، امضای الکترونیکی کنید.",
      breadcrumbs: [...breadcrumbs, { label: "قرارداد همکاری" }],
      backHref: "/nurse-portal",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/marketplace/assignments")) {
    return {
      title: "تخصیص‌های مراقبتی بازار",
      description: "رزروهای منتسب به شما و اتصال آن‌ها به پرونده، برنامهٔ مراقبتی و گزارش پرستاری.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار", href: "/nurse-portal/marketplace" }, { label: "تخصیص‌های مراقبتی" }],
      backHref: "/nurse-portal/marketplace",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/marketplace/business")) {
    return {
      title: "درآمد و تسویه بازار",
      description: "درآمد، پرداخت‌ها، تسویه‌ها، اشتراک و قراردادهای بازار شما.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار", href: "/nurse-portal/marketplace" }, { label: "درآمد و تسویه" }],
      backHref: "/nurse-portal/marketplace",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/marketplace")) {
    return {
      title: "یار بازار",
      description: "پروفایل ارائه‌دهنده، خدمات و درخواست‌های خود را در یار بازار مدیریت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار" }],
      backHref: "/nurse-portal",
      show: true,
    };
  }

  if (pathname.startsWith("/nurse-portal/my-ads")) {
    return {
      title: "آگهی‌های من",
      description: "ثبت آگهی خدمات یا همکاری و پیگیری وضعیت تأیید آن.",
      breadcrumbs: [...breadcrumbs, { label: "آگهی‌های من" }],
      backHref: "/nurse-portal",
      show: true,
    };
  }

  return { title: "پنل پرستار", breadcrumbs, backHref: "/nurse-portal", show: true };
}

function getPortalNav(pathname: string): PanelNav {
  if (!pathname.startsWith("/portal")) return { title: "", breadcrumbs: [], show: false };

  const breadcrumbs: BreadcrumbItem[] = [{ label: "پورتال سلامت", href: "/portal" }];

  if (pathname === "/portal") return { title: "پورتال سلامت", breadcrumbs, show: false };

  if (pathname.startsWith("/portal/my-ads")) {
    return {
      title: "آگهی‌های من",
      description: "ثبت درخواست دریافت خدمات مراقبتی و پیگیری وضعیت تأیید آن.",
      breadcrumbs: [...breadcrumbs, { label: "آگهی‌های من" }],
      backHref: "/portal",
      show: true,
    };
  }

  if (pathname.startsWith("/portal/profile")) {
    return { title: "پروفایل", breadcrumbs: [...breadcrumbs, { label: "پروفایل" }], backHref: "/portal", show: true };
  }

  if (pathname.startsWith("/portal/profile-wizard")) {
    return { title: "تکمیل پروفایل", breadcrumbs: [...breadcrumbs, { label: "تکمیل پروفایل" }], backHref: "/portal", show: false };
  }

  if (pathname.startsWith("/portal/assessments")) {
    if (pathname === "/portal/assessments") {
      return { title: "آزمون‌ها", breadcrumbs: [...breadcrumbs, { label: "آزمون‌ها" }], backHref: "/portal", show: true };
    }
    return { title: "جزئیات آزمون", description: "فرم آزمون را تکمیل کنید و در پایان نتیجه را ثبت کنید.", breadcrumbs: [...breadcrumbs, { label: "آزمون‌ها", href: "/portal/assessments" }, { label: "جزئیات آزمون" }], backHref: "/portal/assessments", show: false };
  }

  if (pathname.startsWith("/portal/home-care/request")) {
    return {
      title: "ثبت هوشمند درخواست خدمت در منزل",
      description: "خدمت را انتخاب کنید و فرم مرحله‌ای همان خدمت را با راهنمایی هوشمند تکمیل کنید.",
      breadcrumbs: [...breadcrumbs, { label: "خدمات منزل", href: "/portal/home-care" }, { label: "ثبت درخواست" }],
      backHref: "/portal/home-care",
      show: false,
    };
  }

  if (pathname.startsWith("/portal/home-care/requests/")) {
    return {
      title: "پیگیری درخواست Home Care",
      description: "وضعیت پرونده، تایم‌لاین و ارتباط با مرکز مراقبت را از این صفحه دنبال کنید.",
      breadcrumbs: [...breadcrumbs, { label: "خدمات منزل", href: "/portal/home-care" }, { label: "جزئیات درخواست" }],
      backHref: "/portal/home-care",
      show: true,
    };
  }

  if (pathname.startsWith("/portal/home-care")) {
    return {
      title: "خدمات مراقبت در منزل",
      description: "درخواست جدید ثبت کنید، پرونده‌ها را پیگیری کنید و با مرکز مراقبت در ارتباط بمانید.",
      breadcrumbs: [...breadcrumbs, { label: "خدمات منزل" }],
      backHref: "/portal",
      show: true,
    };
  }

  if (pathname.startsWith("/portal/marketplace/smart-match")) {
    return {
      title: "پیشنهاد هوشمند ارائه‌دهنده",
      description: "برای درخواست خود، مناسب‌ترین ارائه‌دهندگان را بر اساس امتیاز هوشمند ببینید.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار", href: "/portal/marketplace" }, { label: "پیشنهاد هوشمند" }],
      backHref: "/portal/marketplace",
      show: true,
    };
  }

  if (pathname.startsWith("/portal/marketplace/business")) {
    return {
      title: "پرداخت و قرارداد بازار",
      description: "پرداخت‌ها و قراردادهای بازار شما را در این بخش مدیریت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار", href: "/portal/marketplace" }, { label: "پرداخت و قرارداد" }],
      backHref: "/portal/marketplace",
      show: true,
    };
  }

  if (pathname.startsWith("/portal/marketplace")) {
    return {
      title: "یار بازار",
      description: "خدمات تأییدشده را جست‌وجو کنید و درخواست خدمت خود را ثبت کنید.",
      breadcrumbs: [...breadcrumbs, { label: "یار بازار" }],
      backHref: "/portal",
      show: true,
    };
  }

  return { title: "پورتال سلامت", breadcrumbs, backHref: "/portal", show: true };
}

export function getPanelNavigation(panel: PanelKey, pathname: string): PanelNav {
  if (panel === "dashboard") {
    // بردکرامب در پنل ادمین به‌طور کامل حذف شده است (در همه حالت‌ها)
    const nav = getDashboardNav(pathname);
    return nav.breadcrumbs.length > 0 ? { ...nav, breadcrumbs: [] } : nav;
  }
  if (panel === "nurse") {
    // بردکرامب در پنل پرستار به‌طور کامل حذف شده است (در همه حالت‌ها)
    const nav = getNurseNav(pathname);
    return nav.breadcrumbs.length > 0 ? { ...nav, breadcrumbs: [] } : nav;
  }
  return getPortalNav(pathname);
}

