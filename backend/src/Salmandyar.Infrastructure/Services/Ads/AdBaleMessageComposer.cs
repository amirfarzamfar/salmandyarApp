using System.Text;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Ads;

public class AdBaleMessageComposer : IAdBaleMessageComposer
{
    public string Compose(AdListing listing, AdBaleSettings settings, AdBaleTemplate? template, string? siteBaseUrl)
    {
        var baseUrl = (siteBaseUrl ?? settings.PublicSiteBaseUrl ?? string.Empty).TrimEnd('/');
        var link = string.IsNullOrWhiteSpace(baseUrl) ? null : $"{baseUrl}/ads/{listing.Slug}";

        var placeholders = BuildPlaceholders(listing, settings, link, baseUrl);

        if (template != null && !string.IsNullOrWhiteSpace(template.Body))
        {
            var text = template.Body;
            foreach (var kv in placeholders)
            {
                text = text.Replace("{{" + kv.Key + "}}", kv.Value ?? string.Empty);
            }

            text = RemoveEmptyLines(text);
            return AppendSignature(text, settings, alreadyHasSignature: template.Body.Contains("{{signature}}", StringComparison.Ordinal));
        }

        return BuildDefaultMessage(listing, settings, link);
    }

    private static Dictionary<string, string?> BuildPlaceholders(AdListing listing, AdBaleSettings settings, string? link, string baseUrl)
    {
        var emp = listing.EmploymentDetail;
        var care = listing.CareRecipientDetail;
        var svc = listing.ServiceDetail;
        var eq = listing.EquipmentDetail;
        var coop = listing.CooperationDetail;

        var salary = BuildSalary(emp);
        var phone = settings.ShowPhoneNumber ? listing.PublicPhone : null;
        var baleUsername = NormalizeHandle(listing.BaleUsername);
        var careBullets = BuildCareBulletItems(care);
        var cooperationBullets = BuildCooperationBulletItems(emp);
        var dutyLabels = listing.Duties.Select(d => AdHelpers.DutyLabel(d)).ToList();

        var dict = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase)
        {
            ["title"] = listing.Title,
            ["code"] = listing.Code,
            ["type"] = AdHelpers.AdTypeLabel(listing.Type),
            ["category"] = listing.Category?.Title,
            ["subCategory"] = listing.SubCategory?.Title,
            ["subCategoryOrType"] = listing.SubCategory?.Title ?? listing.Category?.Title ?? AdHelpers.AdTypeLabel(listing.Type),
            ["summary"] = listing.Summary,
            ["description"] = listing.Description,
            ["province"] = listing.Province,
            ["city"] = listing.City?.Name,
            ["region"] = listing.Region,
            ["neighborhood"] = listing.Neighborhood,
            ["location"] = BuildLocation(listing),
            ["advertiser"] = listing.AdvertiserName,
            ["phone"] = phone,
            ["baleUsername"] = baleUsername,
            ["siteUrl"] = string.IsNullOrWhiteSpace(baseUrl) ? null : baseUrl,
            ["siteLine"] = string.IsNullOrWhiteSpace(baseUrl) ? null : $"🌐 {DisplayDomain(baseUrl)}",
            ["link"] = settings.ShowDetailsLink ? link : null,
            ["signature"] = settings.Signature,
            ["salary"] = salary,
            ["salaryLine"] = string.IsNullOrWhiteSpace(salary) ? null : $"💰 **حقوق:** {salary}",
            ["phoneLine"] = string.IsNullOrWhiteSpace(phone) ? null : $"📱 شماره تماس: {phone}",
            ["baleIdLine"] = string.IsNullOrWhiteSpace(baleUsername) ? null : $"🆔 آیدی کارشناس: @{baleUsername}",
            ["price"] = eq?.Price.HasValue == true ? $"{AdHelpers.FormatMoney(eq.Price.Value)} تومان" : null,
            ["careDetails"] = careBullets.Count == 0 ? null : string.Join("\n", careBullets.Select(b => "• " + b)),
            ["careBlock"] = BuildBulletBlock("👵 **مشخصات فرد تحت مراقبت:**", careBullets),
            ["cooperationDetails"] = cooperationBullets.Count == 0 ? null : string.Join("\n", cooperationBullets.Select(b => "• " + b)),
            ["cooperationBlock"] = BuildBulletBlock("⏰ **شرایط همکاری:**", cooperationBullets),
            ["duties"] = dutyLabels.Count == 0 ? null : string.Join("\n", dutyLabels.Select(d => "• " + d)),
            ["dutiesList"] = dutyLabels.Count == 0 ? null : string.Join("\n", dutyLabels.Select(d => "▫️ " + d)),
            ["dutiesBlock"] = BuildBulletBlock("📝 **شرح وظایف:**", dutyLabels, "▫️")
        };

        if (emp != null)
        {
            dict["jobTitle"] = emp.JobTitle;
            dict["requiredCount"] = emp.RequiredCount?.ToString();
            dict["gender"] = AdHelpers.GenderLabel(emp.GenderRequirement);
            dict["education"] = emp.EducationLevel;
            dict["experience"] = emp.WorkExperience;
            dict["cooperationType"] = AdHelpers.CooperationTypeLabel(emp.CooperationType);
            dict["workingHours"] = BuildWorkingHours(emp);
            dict["ageRange"] = BuildAgeRange(emp.MinAge, emp.MaxAge);
        }

        if (care != null)
        {
            dict["recipientType"] = care.RecipientType switch
            {
                AdCareRecipientType.Elderly => "سالمند",
                AdCareRecipientType.Patient => "بیمار",
                AdCareRecipientType.Child => "کودک",
                AdCareRecipientType.Disabled => "فرد دارای معلولیت",
                AdCareRecipientType.PostSurgery => "بیمار بعد از عمل",
                _ => "فرد تحت مراقبت"
            };
            dict["recipientAge"] = care.ApproximateAge?.ToString();
            dict["recipientInfo"] = BuildRecipientInfo(care);
        }

        if (svc != null)
        {
            dict["serviceType"] = svc.ServiceType;
            dict["serviceDate"] = svc.RequiredDate?.ToString("yyyy/MM/dd");
            dict["serviceTime"] = svc.RequiredTime;
        }

        if (eq != null)
        {
            dict["productName"] = eq.ProductName;
            dict["brand"] = eq.Brand;
        }

        if (coop != null)
        {
            dict["centerName"] = coop.CenterName;
            dict["cooperationKind"] = coop.CooperationKind;
        }

        return dict;
    }

    private static string? BuildLocation(AdListing listing)
    {
        var parts = new List<string>();
        foreach (var raw in new[] { listing.Province, listing.City?.Name, listing.Region, listing.Neighborhood })
        {
            var part = raw?.Trim();
            if (string.IsNullOrWhiteSpace(part)) continue;
            // جلوگیری از تکرار (مثلاً وقتی شهر با استان یا محله با منطقه هم‌پوشانی دارد)
            if (parts.Any(p => p.Contains(part, StringComparison.OrdinalIgnoreCase))) continue;
            parts.Add(part);
        }

        return parts.Count == 0 ? null : string.Join("، ", parts);
    }

    /// <summary>حذف پیشوند پروتکل برای نمایش خوانای دامنه در پیام.</summary>
    private static string DisplayDomain(string baseUrl)
    {
        var value = baseUrl.TrimEnd('/');
        var idx = value.IndexOf("://", StringComparison.Ordinal);
        if (idx >= 0) value = value[(idx + 3)..];
        return value.TrimEnd('/');
    }

    private static string? NormalizeHandle(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        var atIndex = trimmed.LastIndexOf('@');
        if (atIndex >= 0) trimmed = trimmed[(atIndex + 1)..];
        trimmed = trimmed.Trim('/');
        var slashIndex = trimmed.LastIndexOf('/');
        if (slashIndex >= 0) trimmed = trimmed[(slashIndex + 1)..];
        trimmed = trimmed.TrimStart('@');
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed;
    }

    /// <summary>ساخت یک بلوک چندخطی با سرصفحه؛ در صورت نبود آیتم مقدار null برمی‌گرداند تا خط کاملاً حذف شود.</summary>
    private static string? BuildBulletBlock(string header, List<string> items, string bullet = "•")
    {
        if (items.Count == 0) return null;

        var sb = new StringBuilder(header);
        foreach (var item in items)
        {
            sb.Append('\n').Append(bullet).Append(' ').Append(item);
        }

        return sb.ToString();
    }

    /// <summary>آیتم‌های «مشخصات فرد تحت مراقبت» بر اساس داده‌های فرم آگهی.</summary>
    private static List<string> BuildCareBulletItems(AdCareRecipientDetail? care)
    {
        var parts = new List<string>();
        if (care == null) return parts;

        if (care.Gender != AdGenderRequirement.Any)
        {
            parts.Add("جنسیت: " + AdHelpers.GenderLabel(care.Gender));
        }

        if (care.ApproximateAge.HasValue)
        {
            parts.Add($"سن: حدود {care.ApproximateAge} سال");
        }

        if (care.ConsciousnessLevel.HasValue)
        {
            parts.Add("وضعیت هوشیاری: " + ConsciousnessLabel(care.ConsciousnessLevel.Value));
        }

        var conditions = new List<string>();
        if (care.HasAlzheimerOrDementia) conditions.Add("ابتلا به آلزایمر / دمانس");
        if (care.NeedsSpecializedCare) conditions.Add("نیازمند مراقبت تخصصی");
        if (!string.IsNullOrWhiteSpace(care.CognitiveStatus)) conditions.Add(care.CognitiveStatus!.Trim());
        if (!string.IsNullOrWhiteSpace(care.NutritionStatus)) conditions.Add(care.NutritionStatus!.Trim());
        if (conditions.Count > 0)
        {
            parts.Add("شرایط جسمی: " + string.Join("، ", conditions));
        }

        var mobility = new List<string>();
        if (care.MobilityStatus.HasValue) mobility.Add(MobilityLabel(care.MobilityStatus.Value));
        else if (care.CanWalk) mobility.Add("توان راه رفتن");
        if (care.NeedsWheelchair) mobility.Add("نیازمند ویلچر");
        if (care.NeedsBedCare) mobility.Add("مراقبت در بستر");
        if (mobility.Count > 0)
        {
            parts.Add("وضعیت حرکتی: " + string.Join("، ", mobility));
        }

        var needsHelp = care.NeedsWheelchair || care.NeedsBedCare || care.NeedsDiaper || care.NeedsNightCare ||
                        !care.CanWalk ||
                        care.MobilityStatus is AdMobilityStatus.NeedsAssistance or AdMobilityStatus.Wheelchair or AdMobilityStatus.Bedridden;
        if (needsHelp)
        {
            parts.Add("میزان وابستگی: نیازمند کمک در حرکت و امور شخصی");
        }

        if (care.RecipientCount.HasValue && care.RecipientCount.Value > 1)
        {
            parts.Add($"تعداد افراد تحت مراقبت: {care.RecipientCount}");
        }

        if (!string.IsNullOrWhiteSpace(care.ExtraNotes))
        {
            parts.Add("توضیحات: " + care.ExtraNotes!.Trim());
        }

        return parts;
    }

    /// <summary>آیتم‌های «شرایط همکاری» بر اساس اطلاعات استخدامی آگهی.</summary>
    private static List<string> BuildCooperationBulletItems(AdEmploymentDetail? emp)
    {
        var parts = new List<string>();
        if (emp == null) return parts;

        var shift = AdHelpers.CooperationTypeLabel(emp.CooperationType);
        if (!string.IsNullOrWhiteSpace(emp.ShiftStartTime) || !string.IsNullOrWhiteSpace(emp.ShiftEndTime))
        {
            var hours = $"از {emp.ShiftStartTime ?? "—"} تا {emp.ShiftEndTime ?? "—"}";
            shift = string.IsNullOrWhiteSpace(shift) ? hours : $"{shift} ({hours})";
        }
        if (!string.IsNullOrWhiteSpace(shift))
        {
            parts.Add("نوع شیفت: " + shift);
        }

        if (emp.GenderRequirement != AdGenderRequirement.Any)
        {
            parts.Add("جنسیت مراقب: " + AdHelpers.GenderLabel(emp.GenderRequirement));
        }

        var expectation = !string.IsNullOrWhiteSpace(emp.Skills) ? emp.Skills : emp.ExtraNotes;
        if (!string.IsNullOrWhiteSpace(expectation))
        {
            parts.Add("ویژگی مورد انتظار: " + expectation!.Trim());
        }

        var ageRange = BuildAgeRange(emp.MinAge, emp.MaxAge);
        if (!string.IsNullOrWhiteSpace(ageRange))
        {
            parts.Add("محدوده سنی: " + ageRange);
        }

        if (!string.IsNullOrWhiteSpace(emp.WorkExperience))
        {
            parts.Add("سابقه کار: " + emp.WorkExperience);
        }

        if (!string.IsNullOrWhiteSpace(emp.EducationLevel))
        {
            parts.Add("تحصیلات: " + emp.EducationLevel);
        }

        if (!string.IsNullOrWhiteSpace(emp.WorkingDays))
        {
            parts.Add("روزهای کاری: " + emp.WorkingDays);
        }

        if (!string.IsNullOrWhiteSpace(emp.Benefits))
        {
            parts.Add("مزایا: " + emp.Benefits);
        }

        if (emp.AccommodationProvided) parts.Add("امکان اسکان فراهم است");
        if (emp.InsuranceProvided) parts.Add("بیمه دارد");

        return parts;
    }

    private static string ConsciousnessLabel(AdConsciousnessLevel level) => level switch
    {
        AdConsciousnessLevel.Alert => "هوشیار",
        AdConsciousnessLevel.Drowsy => "خواب‌آلود",
        AdConsciousnessLevel.Confused => "گیج",
        AdConsciousnessLevel.Unconscious => "بیدار نشده",
        _ => "نامشخص"
    };

    private static string MobilityLabel(AdMobilityStatus status) => status switch
    {
        AdMobilityStatus.Independent => "مستقل",
        AdMobilityStatus.NeedsAssistance => "راه رفتن با عصا / با کمک",
        AdMobilityStatus.Wheelchair => "ویلچر",
        AdMobilityStatus.Bedridden => "بستری",
        _ => "نامشخص"
    };

    private static string BuildDefaultMessage(AdListing listing, AdBaleSettings settings, string? link)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"🚨 {listing.Title} 🚨");
        sb.AppendLine();

        var emp = listing.EmploymentDetail;
        var care = listing.CareRecipientDetail;
        var svc = listing.ServiceDetail;
        var eq = listing.EquipmentDetail;

        var salary = BuildSalary(emp);
        if (!string.IsNullOrWhiteSpace(salary))
        {
            sb.AppendLine($"💰 حقوق: {salary}");
        }

        if (eq?.Price.HasValue == true)
        {
            sb.AppendLine($"💰 قیمت: {AdHelpers.FormatMoney(eq.Price.Value)} تومان");
        }

        var location = string.Join("، ", new[] { listing.Province, listing.City?.Name, listing.Region }.Where(x => !string.IsNullOrWhiteSpace(x)));
        if (!string.IsNullOrWhiteSpace(location))
        {
            sb.AppendLine($"📍 محدوده: {location}");
        }

        if (emp != null)
        {
            var hours = BuildWorkingHours(emp);
            if (!string.IsNullOrWhiteSpace(hours))
            {
                sb.AppendLine($"⏰ ساعت کاری: {hours}");
            }
        }

        if (svc != null)
        {
            if (!string.IsNullOrWhiteSpace(svc.ServiceType))
            {
                sb.AppendLine($"🩺 نوع خدمت: {svc.ServiceType}");
            }
            var when = string.Join(" - ", new[] { svc.RequiredDate?.ToString("yyyy/MM/dd"), svc.RequiredTime }.Where(x => !string.IsNullOrWhiteSpace(x)));
            if (!string.IsNullOrWhiteSpace(when))
            {
                sb.AppendLine($"🗓 زمان موردنیاز: {when}");
            }
        }

        if (care != null)
        {
            sb.AppendLine();
            sb.AppendLine("👵 شرایط فرد تحت مراقبت:");
            sb.AppendLine(BuildRecipientInfo(care));
        }

        if (listing.Duties.Any())
        {
            sb.AppendLine();
            sb.AppendLine("🏡 شرح وظایف:");
            foreach (var duty in listing.Duties)
            {
                sb.AppendLine("• " + AdHelpers.DutyLabel(duty));
            }
        }

        if (emp != null)
        {
            var conditions = new List<string>();
            if (emp.GenderRequirement != AdGenderRequirement.Any)
            {
                conditions.Add(AdHelpers.GenderLabel(emp.GenderRequirement));
            }
            var ageRange = BuildAgeRange(emp.MinAge, emp.MaxAge);
            if (!string.IsNullOrWhiteSpace(ageRange))
            {
                conditions.Add(ageRange);
            }
            if (!string.IsNullOrWhiteSpace(emp.WorkExperience))
            {
                conditions.Add("سابقه: " + emp.WorkExperience);
            }
            if (!string.IsNullOrWhiteSpace(emp.EducationLevel))
            {
                conditions.Add("تحصیلات: " + emp.EducationLevel);
            }

            if (conditions.Count > 0)
            {
                sb.AppendLine();
                sb.AppendLine("👩 شرایط نیروی موردنیاز:");
                foreach (var c in conditions)
                {
                    sb.AppendLine("• " + c);
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(listing.Summary))
        {
            sb.AppendLine();
            sb.AppendLine("📝 " + listing.Summary);
        }

        sb.AppendLine();

        if (settings.ShowAdCode && !string.IsNullOrWhiteSpace(listing.Code))
        {
            sb.AppendLine($"📋 کد آگهی: {listing.Code}");
        }

        sb.AppendLine("👩‍💼 واحد امور مشتریان سالمندیار");

        if (settings.ShowPhoneNumber && !string.IsNullOrWhiteSpace(listing.PublicPhone))
        {
            sb.AppendLine($"📞 جهت اعلام آمادگی: {listing.PublicPhone}");
            if (settings.ShowAdCode)
            {
                sb.AppendLine("لطفاً هنگام تماس کد آگهی را اعلام کنید.");
            }
        }

        sb.AppendLine("🌱 سالمندیار؛ همراه مراقبت از عزیزان شما");

        if (settings.ShowDetailsLink && !string.IsNullOrWhiteSpace(link))
        {
            sb.AppendLine();
            sb.AppendLine("🔗 مشاهده جزئیات:");
            sb.AppendLine(link);
        }

        return AppendSignature(sb.ToString().TrimEnd(), settings, alreadyHasSignature: false);
    }

    private static string AppendSignature(string text, AdBaleSettings settings, bool alreadyHasSignature)
    {
        if (alreadyHasSignature || string.IsNullOrWhiteSpace(settings.Signature))
        {
            return text;
        }

        return text.TrimEnd() + "\n\n" + settings.Signature.Trim();
    }

    private static string? BuildSalary(AdEmploymentDetail? emp)
    {
        if (emp == null) return null;

        if (emp.SalaryType == AdSalaryType.Negotiable)
        {
            return "توافقی";
        }

        var unit = AdHelpers.SalaryUnitLabel(emp.SalaryUnit);
        if (emp.SalaryType == AdSalaryType.Range && (emp.MinSalary.HasValue || emp.MaxSalary.HasValue))
        {
            var min = emp.MinSalary.HasValue ? AdHelpers.FormatMoney(emp.MinSalary.Value) : "—";
            var max = emp.MaxSalary.HasValue ? AdHelpers.FormatMoney(emp.MaxSalary.Value) : "—";
            return $"{min} تا {max} تومان{(unit is null ? "" : " " + unit)}";
        }

        if (emp.MinSalary.HasValue)
        {
            return $"{AdHelpers.FormatMoney(emp.MinSalary.Value)} تومان{(unit is null ? "" : " " + unit)}";
        }

        return unit;
    }

    private static string? BuildWorkingHours(AdEmploymentDetail emp)
    {
        var parts = new List<string>();
        var cooperation = AdHelpers.CooperationTypeLabel(emp.CooperationType);
        if (!string.IsNullOrWhiteSpace(cooperation))
        {
            parts.Add(cooperation);
        }

        if (!string.IsNullOrWhiteSpace(emp.ShiftStartTime) || !string.IsNullOrWhiteSpace(emp.ShiftEndTime))
        {
            parts.Add($"از ساعت {emp.ShiftStartTime ?? "—"} تا {emp.ShiftEndTime ?? "—"}");
        }

        return parts.Count == 0 ? null : string.Join("، ", parts);
    }

    private static string? BuildAgeRange(int? min, int? max)
    {
        if (min.HasValue && max.HasValue) return $"سن {min} تا {max} سال";
        if (min.HasValue) return $"حداقل سن {min} سال";
        if (max.HasValue) return $"حداکثر سن {max} سال";
        return null;
    }

    private static string BuildRecipientInfo(AdCareRecipientDetail care)
    {
        var parts = new List<string>();

        parts.Add(care.RecipientType switch
        {
            AdCareRecipientType.Elderly => "سالمند",
            AdCareRecipientType.Patient => "بیمار",
            AdCareRecipientType.Child => "کودک",
            AdCareRecipientType.Disabled => "فرد دارای معلولیت",
            AdCareRecipientType.PostSurgery => "بیمار بعد از عمل",
            _ => "فرد تحت مراقبت"
        });

        if (care.Gender != AdGenderRequirement.Any)
        {
            parts.Add(AdHelpers.GenderLabel(care.Gender));
        }

        if (care.ApproximateAge.HasValue)
        {
            parts.Add($"حدود {care.ApproximateAge} سال");
        }

        if (care.ConsciousnessLevel.HasValue)
        {
            parts.Add(care.ConsciousnessLevel.Value switch
            {
                AdConsciousnessLevel.Alert => "هوشیار",
                AdConsciousnessLevel.Drowsy => "خواب‌آلود",
                AdConsciousnessLevel.Confused => "گیج",
                AdConsciousnessLevel.Unconscious => "بیدار نشده",
                _ => string.Empty
            });
        }

        if (care.NeedsWheelchair) parts.Add("نیازمند ویلچر");
        if (care.NeedsBedCare) parts.Add("نیازمند مراقبت در تخت");
        if (care.NeedsDiaper) parts.Add("نیازمند پوشک");
        if (care.HasAlzheimerOrDementia) parts.Add("آلزایمر/دمانس");
        if (care.NeedsNightCare) parts.Add("نیازمند مراقبت شبانه");
        if (care.NeedsSpecializedCare) parts.Add("نیازمند مراقبت تخصصی");

        if (!string.IsNullOrWhiteSpace(care.ExtraNotes))
        {
            parts.Add(care.ExtraNotes!);
        }

        return string.Join("، ", parts.Where(p => !string.IsNullOrWhiteSpace(p)));
    }

    /// <summary>حذف خطوط خالی ناشی از Placeholder های بدون مقدار در قالب.</summary>
    private static string RemoveEmptyLines(string text)
    {
        var lines = text.Replace("\r\n", "\n").Split('\n');
        var result = new List<string>();
        foreach (var line in lines)
        {
            if (string.IsNullOrWhiteSpace(line))
            {
                if (result.Count > 0 && !string.IsNullOrWhiteSpace(result[^1]))
                {
                    result.Add(string.Empty);
                }
                continue;
            }

            result.Add(line.TrimEnd());
        }

        while (result.Count > 0 && string.IsNullOrWhiteSpace(result[^1]))
        {
            result.RemoveAt(result.Count - 1);
        }

        return string.Join("\n", result);
    }
}
