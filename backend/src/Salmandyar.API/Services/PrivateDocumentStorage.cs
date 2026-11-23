using Microsoft.AspNetCore.Hosting;

namespace Salmandyar.API.Services;

/// <summary>
/// ذخیره‌سازی امن مدارک محرمانه (مدارک بیمار، مدارک پرسنل و فایل‌های آزمایش).
/// این فایل‌ها هرگز زیر <c>wwwroot</c> قرار نمی‌گیرند و فقط از طریق Endpointهای
/// احراز هویت‌شده قابل دریافت هستند. مسیر ریشه دقیقاً همان مسیر ماژول آزمایش‌هاست
/// (<c>App_Data/patient-documents</c>) تا یکپارچگی و سازگاری حفظ شود.
/// </summary>
public static class PrivateDocumentStorage
{
    /// <summary>ریشه مدارک خصوصی؛ روی ولوم <c>backend_private_documents</c> در Docker قرار دارد.</summary>
    public static string RootFolder(IHostEnvironment env) =>
        Path.Combine(env.ContentRootPath, "App_Data", "patient-documents");

    public static string LabsFolder(IHostEnvironment env) =>
        Path.Combine(RootFolder(env), "labs");

    /// <summary>پوشه ذخیره مدارک بیمار (جدید).</summary>
    public static string PatientDocumentsFolder(IHostEnvironment env) =>
        Path.Combine(RootFolder(env), "patient-profiles");

    /// <summary>پوشه ذخیره مدارک پرسنل/مراقب (جدید).</summary>
    public static string CaregiverDocumentsFolder(IHostEnvironment env) =>
        Path.Combine(RootFolder(env), "caregiver-profiles");

    /// <summary>پوشه ذخیره شواهد اجرای وظایف برنامه مراقبتی (تصویر/فایل).</summary>
    public static string CareTaskEvidenceFolder(IHostEnvironment env) =>
        Path.Combine(RootFolder(env), "care-task-evidence");

    /// <summary>
    /// پوشه قدیمی و عمومی مدارک بیمار زیر <c>wwwroot</c>. فقط برای خواندن فایل‌های مهاجرت‌نکرده
    /// نگه داشته شده و از طریق سرور استاتیک سرو نمی‌شود.
    /// </summary>
    public static string LegacyPatientDocumentsFolder(IHostEnvironment env) =>
        Path.Combine(env.ContentRootPath, "wwwroot", "uploads", "patient-profiles");

    /// <summary>پوشه قدیمی و عمومی مدارک پرسنل زیر <c>wwwroot</c> (فقط خواندن).</summary>
    public static string LegacyCaregiverDocumentsFolder(IHostEnvironment env) =>
        Path.Combine(env.ContentRootPath, "wwwroot", "uploads", "caregiver-profiles");

    /// <summary>
    /// یافتن مسیر فیزیکی یک مدرک با نام فایل مشخص. ابتدا پوشه خصوصی و در صورت نبود،
    /// مسیر عمومی قدیمی بررسی می‌شود تا فایل‌های موجود بدون مهاجرت هم قابل نمایش بمانند.
    /// </summary>
    public static string? ResolveExistingFile(string? fileName, string privateFolder, string legacyFolder)
    {
        var safeName = SafeFileName(fileName);
        if (safeName == null)
        {
            return null;
        }

        var privatePath = Path.Combine(privateFolder, safeName);
        if (File.Exists(privatePath))
        {
            return privatePath;
        }

        var legacyPath = Path.Combine(legacyFolder, safeName);
        return File.Exists(legacyPath) ? legacyPath : null;
    }

    /// <summary>
    /// پاک‌سازی نام فایل ورودی و جلوگیری از Path Traversal. در صورت نامعتبر بودن <c>null</c> برمی‌گرداند.
    /// </summary>
    public static string? SafeFileName(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            return null;
        }

        var candidate = fileName.Trim();
        if (candidate.Contains("..", StringComparison.Ordinal) ||
            candidate.Contains('/') ||
            candidate.Contains('\\'))
        {
            return null;
        }

        var safeName = Path.GetFileName(candidate);
        return string.IsNullOrWhiteSpace(safeName) ? null : safeName;
    }
}
