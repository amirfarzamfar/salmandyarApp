using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// دادهٔ نمونهٔ کامل یار بازار (فازهای ۱ تا ۵) برای محیط توسعه.
/// برای هر موجودیت بازار «حداقل ۵ رکورد» با روابط صحیح (Provider، Listing، Request،
/// Proposal، Booking، Review، Payment، Settlement، Contract و ...) ساخته می‌شود
/// تا همهٔ امکانات پنل‌های ادمین/سازمان/پرستار/بیمار با دادهٔ واقعی قابل تست باشد.
/// کاملاً Idempotent است؛ اگر دادهٔ بازار موجود باشد هیچ تغییری اعمال نمی‌شود.
/// </summary>
public static class MarketplaceSampleDataSeed
{
    private const string SamplePassword = "Password123!";

    public static async Task SeedAsync(ApplicationDbContext context, UserManager<User> userManager)
    {
        // Idempotency: اگر پروفایل ارائه‌دهنده‌ای از قبل هست، دادهٔ نمونه یک‌بار ساخته شده است.
        if (await context.MarketplaceProviderProfiles.AnyAsync())
        {
            return;
        }

        var now = DateTime.UtcNow;
        var adminUserId = await context.Users.OrderBy(u => u.CreatedAt).Select(u => u.Id).FirstOrDefaultAsync();

        // ---------- ۱) کاربران متقاضی و ارائه‌دهنده ----------
        var seekerIds = new List<string>();
        var seekerNames = new[]
        {
            ("علی", "کریمی"), ("مینا", "صادقی"), ("رضا", "نوری"), ("سمیرا", "احمدی"), ("حسین", "موسوی")
        };

        for (var i = 0; i < seekerNames.Length; i++)
        {
            var (firstName, lastName) = seekerNames[i];
            var phone = $"0912100000{i + 1}";
            var id = await EnsureUserAsync(
                userManager, phone, $"seeker{i + 1}@example.com", firstName, lastName, Roles.PatientFamily);
            seekerIds.Add(id);
        }

        var providerUsers = new List<(string Id, string Name)>();
        var providerNames = new[]
        {
            ("سارا", "محمدی"), ("مریم", "کاظمی"), ("زهرا", "حسینی"), ("نیما", "رضایی")
        };

        for (var i = 0; i < providerNames.Length; i++)
        {
            var (firstName, lastName) = providerNames[i];
            var phone = $"0912200000{i + 1}";
            var id = await EnsureUserAsync(
                userManager, phone, $"provider{i + 1}@example.com", firstName, lastName, Roles.Nurse);
            providerUsers.Add((id, $"{firstName} {lastName}"));
        }

        var organization = await context.Organizations
            .FirstOrDefaultAsync(o => o.Slug == MultiTenancySeed.DefaultOrganizationSlug);

        var careRecipients = await context.CareRecipients
            .OrderBy(c => c.Id)
            .Take(5)
            .Select(c => c.Id)
            .ToListAsync();

        int? CareRecipientAt(int index) =>
            careRecipients.Count == 0 ? null : careRecipients[index % careRecipients.Count];

        // ---------- ۲) دسته‌بندی خدمات بازار ----------
        var serviceDefinitionIds = await context.ServiceDefinitions
            .ToDictionaryAsync(s => s.Code, s => s.Id, StringComparer.OrdinalIgnoreCase);

        int? ServiceId(string code) =>
            serviceDefinitionIds.TryGetValue(code, out var id) ? id : null;

        var categories = new List<MarketplaceCategory>
        {
            new() { Title = "پرستاری در منزل", Slug = "home-nursing", Description = "خدمات پرستاری، ویزیت و مراقبت‌های تخصصی در منزل.", IconName = "stethoscope", RequiresProfessionalVerification = true, DisplayOrder = 1, ServiceDefinitionId = ServiceId("WOUND"), CreatedAt = now, UpdatedAt = now },
            new() { Title = "مراقبت از سالمند", Slug = "elderly-care", Description = "مراقبت روزانه، شبانه و شبانه‌روزی از سالمندان در منزل.", IconName = "hand-holding-heart", DisplayOrder = 2, ServiceDefinitionId = ServiceId("ELDER"), CreatedAt = now, UpdatedAt = now },
            new() { Title = "فیزیوتراپی در منزل", Slug = "home-physiotherapy", Description = "جلسات فیزیوتراپی و توانبخشی حرکتی در منزل.", IconName = "person-walking", RequiresProfessionalVerification = true, DisplayOrder = 3, ServiceDefinitionId = ServiceId("PHYSIO"), CreatedAt = now, UpdatedAt = now },
            new() { Title = "تزریقات و پانسمان", Slug = "injection-wound-care", Description = "تزریقات، سرم‌تراپی، پانسمان و مراقبت زخم در منزل.", IconName = "syringe", RequiresProfessionalVerification = true, DisplayOrder = 4, ServiceDefinitionId = ServiceId("INJECTION"), CreatedAt = now, UpdatedAt = now },
            new() { Title = "مراقبت ویژه (ICU)", Slug = "icu-home-care", Description = "مراقبت‌های ویژه، ونتیلاتور و مراقبت بیماران بدحال در منزل.", IconName = "heart-pulse", RequiresProfessionalVerification = true, DisplayOrder = 5, ServiceDefinitionId = ServiceId("ICU"), CreatedAt = now, UpdatedAt = now }
        };

        context.MarketplaceCategories.AddRange(categories);
        await context.SaveChangesAsync();

        // ---------- ۳) پروفایل ارائه‌دهندگان (۴ حقیقی + ۱ حقوقی) و اعتبارسنجی ----------
        var providers = new List<MarketplaceProviderProfile>();

        for (var i = 0; i < providerUsers.Count; i++)
        {
            var (userId, name) = providerUsers[i];
            providers.Add(new MarketplaceProviderProfile
            {
                Kind = MarketplaceProviderKind.Individual,
                UserId = userId,
                DisplayName = name,
                Slug = $"provider-{i + 1}",
                Bio = "پرستار با سابقه در مراقبت از سالمندان و بیماران در منزل.",
                Province = "تهران",
                City = "تهران",
                ServiceAreasJson = "[\"تهران\"]",
                ServiceRadiusKm = 25,
                ContactPhone = $"0912200000{i + 1}",
                Status = MarketplaceProviderStatus.Verified,
                IdentityVerified = true,
                ProfessionalVerified = true,
                RatingAverage = 80 + i,
                RatingCount = 6 + i,
                CompletedBookingsCount = 4 + i,
                ReviewedByUserId = adminUserId,
                ReviewedAt = now.AddDays(-10),
                CreatedAt = now.AddDays(-30),
                SubmittedAt = now.AddDays(-28),
                UpdatedAt = now
            });
        }

        providers.Add(new MarketplaceProviderProfile
        {
            Kind = MarketplaceProviderKind.Organization,
            OrganizationId = organization?.Id,
            DisplayName = organization?.Name ?? "مرکز مراقبت نمونه",
            Slug = "provider-center-1",
            Bio = "مرکز خدمات پرستاری و مراقبتی در منزل با تیم پرستاران متخصص.",
            Province = "تهران",
            City = "تهران",
            ServiceAreasJson = "[\"تهران\",\"کرج\"]",
            ServiceRadiusKm = 50,
            ContactPhone = "02188776655",
            Status = MarketplaceProviderStatus.Verified,
            IdentityVerified = true,
            ProfessionalVerified = true,
            RatingAverage = 90,
            RatingCount = 12,
            CompletedBookingsCount = 20,
            ReviewedByUserId = adminUserId,
            ReviewedAt = now.AddDays(-9),
            CreatedAt = now.AddDays(-40),
            SubmittedAt = now.AddDays(-38),
            UpdatedAt = now
        });

        context.MarketplaceProviderProfiles.AddRange(providers);
        await context.SaveChangesAsync();

        var verifications = new List<ProviderVerification>();
        foreach (var provider in providers)
        {
            verifications.Add(new ProviderVerification
            {
                ProviderProfileId = provider.Id,
                Level = ProviderVerificationLevel.Identity,
                Status = ProviderVerificationStatus.Verified,
                Note = "احراز هویت تأیید شد.",
                ReviewedByUserId = adminUserId,
                ReviewedAt = now.AddDays(-10),
                ExpiresAt = now.AddYears(2),
                CreatedAt = now.AddDays(-25),
                UpdatedAt = now
            });
        }

        context.ProviderVerifications.AddRange(verifications);
        await context.SaveChangesAsync();

        // ---------- ۴) خدمات منتشرشده (۵ عدد) ----------
        var listings = new List<ServiceListing>();
        var listingPlans = new[]
        {
            ("پرستار در منزل — شیفت روزانه", 2_500_000m, MarketplacePricingModel.Shift, "۱۲ ساعت"),
            ("مراقب سالمند — شبانه‌روزی", 4_800_000m, MarketplacePricingModel.Daily, "روز"),
            ("فیزیوتراپی در منزل — هر جلسه", 650_000m, MarketplacePricingModel.Session, "جلسه"),
            ("تزریقات و پانسمان در منزل", 250_000m, MarketplacePricingModel.Unit, "مورد"),
            ("مراقبت ویژه ICU در منزل", 6_200_000m, MarketplacePricingModel.Shift, "۱۲ ساعت")
        };

        for (var i = 0; i < listingPlans.Length; i++)
        {
            var (title, amount, pricingModel, unit) = listingPlans[i];
            listings.Add(new ServiceListing
            {
                Code = $"MP-LST-{i + 1:D3}",
                Slug = $"listing-{i + 1}",
                Title = title,
                Summary = $"{title} توسط ارائه‌دهنده تأییدشده در یار بازار.",
                Description = $"خدمت «{title}» با رعایت استانداردهای مراقبتی و توسط نیروی تأییدشده ارائه می‌شود. امکان رزرو آنلاین و صدور قرارداد وجود دارد.",
                ProviderProfileId = providers[i % providers.Count].Id,
                CategoryId = categories[i].Id,
                ServiceDefinitionId = categories[i].ServiceDefinitionId,
                Status = ServiceListingStatus.Published,
                PricingModel = pricingModel,
                BaseAmount = amount,
                PriceUnit = unit,
                StandardDurationMinutes = pricingModel == MarketplacePricingModel.Session ? 60 : 720,
                OvertimeRate = amount * 0.15m,
                TravelFee = 100_000m,
                HolidayFee = 150_000m,
                MinBookingDurationMinutes = 60,
                CancellationPolicy = "لغو تا ۲۴ ساعت قبل بدون جریمه.",
                TariffValidUntil = now.AddMonths(6),
                CoverageAreasJson = "[\"تهران\"]",
                RequiredQualificationsJson = "[\"صلاحیت حرفه‌ای\"]",
                IsFeatured = i == 0,
                ViewCount = 40 + i * 7,
                ReviewedByUserId = adminUserId,
                ReviewedAt = now.AddDays(-8),
                PublishedAt = now.AddDays(-7),
                CreatedAt = now.AddDays(-20),
                UpdatedAt = now
            });
        }

        context.ServiceListings.AddRange(listings);
        await context.SaveChangesAsync();

        // ---------- ۵) درخواست‌های خدمت (۵ عدد) ----------
        var requestStatuses = new[]
        {
            MarketplaceRequestStatus.Submitted,
            MarketplaceRequestStatus.UnderReview,
            MarketplaceRequestStatus.Approved,
            MarketplaceRequestStatus.ProposalReceived,
            MarketplaceRequestStatus.Closed
        };

        var requests = new List<MarketplaceServiceRequest>();
        for (var i = 0; i < requestStatuses.Length; i++)
        {
            requests.Add(new MarketplaceServiceRequest
            {
                Code = $"MP-REQ-{i + 1:D3}",
                ServiceSeekerUserId = seekerIds[i % seekerIds.Count],
                CareRecipientId = CareRecipientAt(i),
                CategoryId = categories[i].Id,
                ServiceListingId = listings[i].Id,
                Title = $"درخواست {listings[i].Title}",
                Description = "درخواست ثبت‌شده از طریق یار بازار برای دریافت خدمت در منزل.",
                Province = "تهران",
                City = "تهران",
                Area = "منطقه " + (i + 1),
                Address = $"تهران، خیابان نمونه، پلاک {10 + i}",
                PreferredStartAt = now.AddDays(i + 2),
                DurationMinutes = 720,
                Frequency = "یک‌بار",
                BudgetAmount = listings[i].BaseAmount,
                Status = requestStatuses[i],
                SubmittedAt = now.AddDays(-6 + i),
                CreatedAt = now.AddDays(-7 + i),
                UpdatedAt = now
            });
        }

        context.MarketplaceServiceRequests.AddRange(requests);
        await context.SaveChangesAsync();

        // ---------- ۶) پیشنهادهای قیمت (۵ عدد) ----------
        var proposals = new List<ServiceProposal>();
        for (var i = 0; i < requests.Count; i++)
        {
            proposals.Add(new ServiceProposal
            {
                Code = $"MP-PRP-{i + 1:D3}",
                ServiceRequestId = requests[i].Id,
                ServiceListingId = listings[i].Id,
                ProviderProfileId = providers[i % providers.Count].Id,
                ProviderUserId = providers[i % providers.Count].UserId,
                Amount = listings[i].BaseAmount ?? 1_000_000m,
                Currency = "IRT",
                DurationMinutes = 720,
                ProposedStartAt = now.AddDays(i + 2),
                Terms = "پرداخت پس از انجام خدمت و تأیید متقاضی.",
                Description = "آمادگی ارائه خدمت مطابق شرایط درخواست.",
                AdditionalFees = 100_000m,
                ExpiresAt = now.AddDays(5),
                Status = i == 3 ? MarketplaceProposalStatus.Accepted : MarketplaceProposalStatus.Submitted,
                DecidedAt = i == 3 ? now.AddDays(-1) : null,
                CreatedAt = now.AddDays(-5 + i),
                UpdatedAt = now
            });
        }

        context.MarketplaceProposals.AddRange(proposals);
        await context.SaveChangesAsync();

        // ---------- ۷) رزروها (۵ تکمیل‌شده + ۱ در جریان + ۱ لغوشده) ----------
        var bookings = new List<ServiceBooking>();
        for (var i = 0; i < 5; i++)
        {
            bookings.Add(new ServiceBooking
            {
                Code = $"MP-BKG-{i + 1:D3}",
                ServiceRequestId = requests[i].Id,
                AcceptedProposalId = proposals[i].Id,
                ProviderProfileId = providers[i % providers.Count].Id,
                ProviderUserId = providers[i % providers.Count].UserId,
                ServiceSeekerUserId = seekerIds[i % seekerIds.Count],
                CareRecipientId = CareRecipientAt(i),
                CategoryId = categories[i].Id,
                ServiceListingId = listings[i].Id,
                Title = listings[i].Title,
                Province = "تهران",
                City = "تهران",
                Address = $"تهران، خیابان نمونه، پلاک {10 + i}",
                ScheduledStartAt = now.AddDays(-3 - i),
                DurationMinutes = 720,
                AgreedAmount = listings[i].BaseAmount,
                Currency = "IRT",
                Status = MarketplaceBookingStatus.Completed,
                ConfirmedAt = now.AddDays(-4 - i),
                StartedAt = now.AddDays(-3 - i),
                CompletedAt = now.AddDays(-2 - i),
                AssignedNurseUserId = providerUsers[i % providerUsers.Count].Id,
                AgreementTerms = "توافق‌نامهٔ انجام خدمت طبق شرایط پیشنهاد.",
                CreatedAt = now.AddDays(-5 - i),
                UpdatedAt = now
            });
        }

        // رزرو در جریان
        bookings.Add(new ServiceBooking
        {
            Code = "MP-BKG-006",
            ServiceRequestId = requests[1].Id,
            ProviderProfileId = providers[1].Id,
            ProviderUserId = providers[1].UserId,
            ServiceSeekerUserId = seekerIds[1],
            CareRecipientId = CareRecipientAt(1),
            CategoryId = categories[1].Id,
            Title = listings[1].Title,
            Province = "تهران",
            City = "تهران",
            ScheduledStartAt = now.AddHours(-4),
            DurationMinutes = 1440,
            AgreedAmount = listings[1].BaseAmount,
            Currency = "IRT",
            Status = MarketplaceBookingStatus.InProgress,
            ConfirmedAt = now.AddDays(-1),
            StartedAt = now.AddHours(-4),
            AssignedNurseUserId = providerUsers[1].Id,
            CreatedAt = now.AddDays(-2),
            UpdatedAt = now
        });

        // رزرو لغوشده
        bookings.Add(new ServiceBooking
        {
            Code = "MP-BKG-007",
            ServiceRequestId = requests[2].Id,
            ProviderProfileId = providers[2].Id,
            ProviderUserId = providers[2].UserId,
            ServiceSeekerUserId = seekerIds[2],
            CareRecipientId = CareRecipientAt(2),
            CategoryId = categories[2].Id,
            Title = listings[2].Title,
            Province = "تهران",
            City = "تهران",
            ScheduledStartAt = now.AddDays(1),
            DurationMinutes = 60,
            AgreedAmount = listings[2].BaseAmount,
            Currency = "IRT",
            Status = MarketplaceBookingStatus.Cancelled,
            CancellationReason = MarketplaceCancellationReason.SeekerWithdrew,
            CancellationNote = "متقاضی زمان جلسه را تغییر داد.",
            CancelledByUserId = seekerIds[2],
            CancelledAt = now.AddDays(-1),
            CreatedAt = now.AddDays(-3),
            UpdatedAt = now
        });

        context.MarketplaceBookings.AddRange(bookings);
        await context.SaveChangesAsync();

        var completedBookings = bookings.Take(5).ToList();

        // ---------- ۸) تقویم کاری و مرخصی ارائه‌دهندگان ----------
        var availabilities = new List<ProviderAvailability>();
        for (var i = 0; i < providers.Count; i++)
        {
            availabilities.Add(new ProviderAvailability
            {
                ProviderProfileId = providers[i].Id,
                WeekDay = (MarketplaceWeekDay)(i % 7),
                StartTime = new TimeSpan(8, 0, 0),
                EndTime = new TimeSpan(20, 0, 0),
                Capacity = 1 + (i % 3),
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            });
        }

        context.MarketplaceProviderAvailabilities.AddRange(availabilities);

        var timeOffs = new List<ProviderTimeOff>();
        for (var i = 0; i < providers.Count; i++)
        {
            timeOffs.Add(new ProviderTimeOff
            {
                ProviderProfileId = providers[i].Id,
                StartAt = now.AddDays(7 + i),
                EndAt = now.AddDays(8 + i),
                Reason = "مرخصی برنامه‌ریزی‌شده",
                CreatedAt = now
            });
        }

        context.MarketplaceProviderTimeOffs.AddRange(timeOffs);
        await context.SaveChangesAsync();

        // ---------- ۹) گزارش‌های اجرای خدمت (۵ عدد) ----------
        var executionReports = new List<ServiceExecutionReport>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            executionReports.Add(new ServiceExecutionReport
            {
                BookingId = completedBookings[i].Id,
                Status = MarketplaceExecutionReportStatus.Confirmed,
                StartedAt = completedBookings[i].StartedAt,
                EndedAt = completedBookings[i].CompletedAt,
                Attendance = MarketplaceAttendanceStatus.OnTime,
                Summary = "خدمت طبق برنامه انجام شد و وضعیت بیمار پایدار بود.",
                ReportContent = "علائم حیاتی کنترل شد، داروها طبق دستور مصرف شد و توصیه‌های لازم به خانواده ارائه گردید.",
                VitalSignsJson = "{\"bp\":\"120/80\",\"pulse\":76,\"temp\":36.8}",
                SubmittedByUserId = completedBookings[i].ProviderUserId,
                SupervisorUserId = adminUserId,
                SupervisorConfirmedAt = now,
                CreatedAt = now.AddDays(-2),
                UpdatedAt = now
            });
        }

        context.MarketplaceExecutionReports.AddRange(executionReports);
        await context.SaveChangesAsync();

        // ---------- ۱۰) نظرات و امتیازها (۵ عدد) ----------
        var reviews = new List<ServiceReview>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            var rating = 4 + (i % 2);
            reviews.Add(new ServiceReview
            {
                BookingId = completedBookings[i].Id,
                ProviderProfileId = completedBookings[i].ProviderProfileId,
                ReviewerUserId = completedBookings[i].ServiceSeekerUserId,
                ReviewerName = "متقاضی خدمت",
                PunctualityRating = rating,
                ProfessionalismRating = rating,
                QualityRating = rating,
                CommitmentRating = rating,
                CommunicationRating = rating,
                OverallRating = rating,
                Comment = "از کیفیت خدمات و برخورد ارائه‌دهنده رضایت داشتیم.",
                Status = MarketplaceReviewStatus.Published,
                CreatedAt = now.AddDays(-2),
                UpdatedAt = now
            });
        }

        context.MarketplaceServiceReviews.AddRange(reviews);
        await context.SaveChangesAsync();

        // ---------- ۱۱) شکایت‌ها (۵ عدد) ----------
        var complaints = new List<MarketplaceComplaint>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            complaints.Add(new MarketplaceComplaint
            {
                Code = $"MP-CMP-{i + 1:D3}",
                ComplainantUserId = completedBookings[i].ServiceSeekerUserId,
                ComplainantName = "متقاضی خدمت",
                BookingId = completedBookings[i].Id,
                AgainstProviderProfileId = completedBookings[i].ProviderProfileId,
                Type = (MarketplaceComplaintType)(i % 6),
                Title = "پیگیری کیفیت خدمت ارائه‌شده",
                Description = "جزئیات شکایت نمونه برای تست فرایند رسیدگی بازار.",
                Status = (MarketplaceComplaintStatus)(i % 5),
                CreatedAt = now.AddDays(-1),
                UpdatedAt = now
            });
        }

        context.MarketplaceComplaints.AddRange(complaints);
        await context.SaveChangesAsync();

        // ---------- ۱۲) تیکت‌های پشتیبانی (۵ عدد) + پیام‌ها ----------
        var tickets = new List<MarketplaceSupportTicket>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            tickets.Add(new MarketplaceSupportTicket
            {
                Code = $"MP-TKT-{i + 1:D3}",
                CreatedByUserId = completedBookings[i].ServiceSeekerUserId,
                CreatedByName = "متقاضی خدمت",
                BookingId = completedBookings[i].Id,
                Category = (MarketplaceSupportCategory)(i % 10),
                Status = (MarketplaceSupportStatus)(i % 6),
                Priority = (MarketplaceSupportPriority)(i % 4),
                Subject = "سؤال دربارهٔ روند خدمت",
                AssignedToUserId = adminUserId,
                CreatedAt = now.AddDays(-1),
                UpdatedAt = now
            });
        }

        context.MarketplaceSupportTickets.AddRange(tickets);
        await context.SaveChangesAsync();

        var messages = new List<MarketplaceSupportMessage>();
        foreach (var ticket in tickets)
        {
            messages.Add(new MarketplaceSupportMessage
            {
                TicketId = ticket.Id,
                AuthorUserId = ticket.CreatedByUserId,
                AuthorName = "متقاضی خدمت",
                IsStaff = false,
                Body = "سلام، لطفاً وضعیت درخواست من را بررسی کنید.",
                CreatedAt = now.AddHours(-20)
            });
            messages.Add(new MarketplaceSupportMessage
            {
                TicketId = ticket.Id,
                AuthorUserId = adminUserId ?? ticket.CreatedByUserId,
                AuthorName = "پشتیبانی سالمندیار",
                IsStaff = true,
                Body = "سلام، درخواست شما در حال بررسی است و به‌زودی نتیجه اعلام می‌شود.",
                CreatedAt = now.AddHours(-18)
            });
        }

        context.MarketplaceSupportMessages.AddRange(messages);
        await context.SaveChangesAsync();

        // ---------- ۱۳) درخواست‌های جایگزینی نیرو (۵ عدد) ----------
        var replacements = new List<ProviderReplacementRequest>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            replacements.Add(new ProviderReplacementRequest
            {
                BookingId = completedBookings[i].Id,
                RequestedByUserId = completedBookings[i].ServiceSeekerUserId,
                Reason = "درخواست تغییر نیرو به دلیل تغییر شرایط بیمار.",
                Status = (MarketplaceReplacementStatus)(i % 6),
                ProposedProviderProfileId = providers[(i + 1) % providers.Count].Id,
                CreatedAt = now.AddDays(-1),
                UpdatedAt = now
            });
        }

        context.MarketplaceReplacementRequests.AddRange(replacements);
        await context.SaveChangesAsync();

        // ---------- ۱۴) قواعد کمیسیون (۵ عدد) ----------
        var commissionRules = new List<MarketplaceCommissionRule>
        {
            new() { Title = "کمیسیون سراسری پیش‌فرض", Scope = MarketplaceCommissionScope.Global, CommissionPercent = 12m, Priority = 0, IsActive = true, StartDate = now.AddMonths(-3), Notes = "قاعدهٔ پیش‌فرض همهٔ خدمات بازار.", CreatedAt = now, UpdatedAt = now },
            new() { Title = "کمیسیون مراقبت از سالمند", Scope = MarketplaceCommissionScope.Category, CategoryId = categories[1].Id, CommissionPercent = 15m, Priority = 10, IsActive = true, StartDate = now.AddMonths(-2), CreatedAt = now, UpdatedAt = now },
            new() { Title = "کمیسیون فیزیوتراپی", Scope = MarketplaceCommissionScope.Category, CategoryId = categories[2].Id, CommissionPercent = 10m, FixedAmount = 50_000m, Priority = 10, IsActive = true, StartDate = now.AddMonths(-2), CreatedAt = now, UpdatedAt = now },
            new() { Title = "کمیسیون تزریقات و پانسمان", Scope = MarketplaceCommissionScope.Category, CategoryId = categories[3].Id, CommissionPercent = 8m, Priority = 10, IsActive = true, StartDate = now.AddMonths(-2), CreatedAt = now, UpdatedAt = now },
            new() { Title = "کمیسیون اختصاصی مرکز نمونه", Scope = MarketplaceCommissionScope.Provider, ProviderProfileId = providers[4].Id, CommissionPercent = 6m, Priority = 20, IsActive = true, StartDate = now.AddMonths(-1), CreatedAt = now, UpdatedAt = now }
        };

        context.MarketplaceCommissionRules.AddRange(commissionRules);
        await context.SaveChangesAsync();

        // ---------- ۱۵) پرداخت‌ها (۵ عدد) + دفتر تسویه ----------
        var payments = new List<MarketplacePayment>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            var booking = completedBookings[i];
            var amount = booking.AgreedAmount ?? 1_000_000m;
            var commission = Math.Round(amount * 0.12m, 0);
            payments.Add(new MarketplacePayment
            {
                Code = $"MP-PAY-{i + 1:D3}",
                BookingId = booking.Id,
                ProviderProfileId = booking.ProviderProfileId,
                PayerUserId = booking.ServiceSeekerUserId,
                Amount = amount,
                CommissionAmount = commission,
                NetProviderAmount = amount - commission,
                Currency = "IRT",
                Method = (MarketplacePaymentMethod)(i % 4 + 1),
                Status = MarketplacePaymentStatus.Paid,
                Reference = $"REF-{1000 + i}",
                PaidAt = now.AddDays(-2),
                IdempotencyKey = $"seed-payment-{booking.Code}",
                RecordedByUserId = adminUserId,
                CreatedAt = now.AddDays(-2),
                UpdatedAt = now
            });
        }

        context.MarketplacePayments.AddRange(payments);
        await context.SaveChangesAsync();

        // ---------- ۱۶) تسویه‌های ارائه‌دهنده (۵ عدد) + علامت‌گذاری دفتر ----------
        var settlements = new List<MarketplaceProviderSettlement>();
        for (var i = 0; i < payments.Count; i++)
        {
            settlements.Add(new MarketplaceProviderSettlement
            {
                Code = $"MP-STL-{i + 1:D3}",
                ProviderProfileId = payments[i].ProviderProfileId,
                Amount = payments[i].NetProviderAmount,
                Currency = "IRT",
                Status = (MarketplaceSettlementStatus)(i % 5),
                Method = MarketplacePaymentMethod.CardToCard,
                Reference = $"STL-REF-{2000 + i}",
                Note = "تسویهٔ نمونهٔ درآمد ارائه‌دهنده.",
                PeriodStart = now.AddDays(-10),
                PeriodEnd = now.AddDays(-1),
                RequestedByUserId = adminUserId,
                RequestedAt = now.AddDays(-1),
                CreatedAt = now.AddDays(-1),
                UpdatedAt = now
            });
        }

        context.MarketplaceProviderSettlements.AddRange(settlements);
        await context.SaveChangesAsync();

        var ledgerEntries = new List<MarketplaceSettlementLedgerEntry>();
        for (var i = 0; i < payments.Count; i++)
        {
            ledgerEntries.Add(new MarketplaceSettlementLedgerEntry
            {
                ProviderProfileId = payments[i].ProviderProfileId,
                PaymentId = payments[i].Id,
                BookingId = payments[i].BookingId,
                NetAmount = payments[i].NetProviderAmount,
                Currency = "IRT",
                IsSettled = true,
                SettlementId = settlements[i].Id,
                SettledAt = now.AddDays(-1),
                CreatedAt = now.AddDays(-2)
            });
        }

        context.MarketplaceSettlementLedgerEntries.AddRange(ledgerEntries);
        await context.SaveChangesAsync();

        // ---------- ۱۷) پلن‌های اشتراک ارائه‌دهنده (۵ عدد) ----------
        var plans = new List<MarketplaceProviderPlan>
        {
            new() { Name = "رایگان", Code = "mp-free", Description = "شروع فعالیت در بازار با امکانات پایه.", Price = 0m, BillingPeriod = BillingPeriod.Monthly, CommissionDiscountPercent = 0m, TrialDays = 0, FeatureHighlights = "پروفایل پایه، ۳ خدمت", SortOrder = 1, IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { Name = "برنزی", Code = "mp-bronze", Description = "مناسب ارائه‌دهندگان حقیقی فعال.", Price = 490_000m, BillingPeriod = BillingPeriod.Monthly, CommissionDiscountPercent = 2m, TrialDays = 7, FeatureHighlights = "خدمات نامحدود، تخفیف کمیسیون ۲٪", SortOrder = 2, IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { Name = "نقره‌ای", Code = "mp-silver", Description = "برای ارائه‌دهندگان با حجم متوسط.", Price = 1_290_000m, BillingPeriod = BillingPeriod.Quarterly, CommissionDiscountPercent = 4m, TrialDays = 14, FeatureHighlights = "تخفیف کمیسیون ۴٪، اولویت در جست‌وجو", SortOrder = 3, IsActive = true, IsFeatured = true, CreatedAt = now, UpdatedAt = now },
            new() { Name = "طلایی", Code = "mp-gold", Description = "برای مراکز و مؤسسات پرستاری.", Price = 3_900_000m, BillingPeriod = BillingPeriod.SemiAnnual, CommissionDiscountPercent = 6m, TrialDays = 14, FeatureHighlights = "تخفیف کمیسیون ۶٪، گزارش تحلیلی", SortOrder = 4, IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { Name = "سازمانی", Code = "mp-enterprise", Description = "برای سازمان‌های بزرگ و زنجیره‌ای.", Price = 8_900_000m, BillingPeriod = BillingPeriod.Annual, CommissionDiscountPercent = 8m, TrialDays = 30, FeatureHighlights = "تخفیف کمیسیون ۸٪، پشتیبانی اختصاصی", SortOrder = 5, IsActive = true, CreatedAt = now, UpdatedAt = now }
        };

        context.MarketplaceProviderPlans.AddRange(plans);
        await context.SaveChangesAsync();

        // ---------- ۱۸) اشتراک ارائه‌دهندگان در پلن (۵ عدد) ----------
        var subscriptions = new List<MarketplaceProviderSubscription>();
        for (var i = 0; i < providers.Count; i++)
        {
            subscriptions.Add(new MarketplaceProviderSubscription
            {
                ProviderProfileId = providers[i].Id,
                PlanId = plans[i].Id,
                Status = (SubscriptionStatus)(i == 0 ? (int)SubscriptionStatus.Trial : (int)SubscriptionStatus.Active),
                StartDate = now.AddDays(-20),
                EndDate = i == 0 ? null : now.AddMonths(1),
                TrialEndDate = i == 0 ? now.AddDays(7) : null,
                AutoRenew = i != 0,
                DiscountPercent = plans[i].CommissionDiscountPercent,
                CreatedAt = now.AddDays(-20),
                UpdatedAt = now
            });
        }

        context.MarketplaceProviderSubscriptions.AddRange(subscriptions);
        await context.SaveChangesAsync();

        // ---------- ۱۹) قراردادها (۵ عدد) ----------
        var contracts = new List<MarketplaceContract>();
        for (var i = 0; i < completedBookings.Count; i++)
        {
            var booking = completedBookings[i];
            contracts.Add(new MarketplaceContract
            {
                Code = $"MP-CTR-{i + 1:D3}",
                BookingId = booking.Id,
                ProviderProfileId = booking.ProviderProfileId,
                SeekerUserId = booking.ServiceSeekerUserId,
                Title = $"قرارداد {booking.Title}",
                Terms = "ارائه‌دهنده متعهد به انجام خدمت طبق شرایط توافق‌شده و متقاضی متعهد به پرداخت مبلغ قرارداد است.",
                Amount = booking.AgreedAmount ?? 1_000_000m,
                Currency = "IRT",
                Status = i == 4 ? MarketplaceContractStatus.Active : MarketplaceContractStatus.Completed,
                SeekerSignedAt = now.AddDays(-5 - i),
                SeekerSignatureName = "متقاضی خدمت",
                ProviderSignedAt = now.AddDays(-5 - i),
                ProviderSignatureName = "ارائه‌دهنده خدمت",
                CreatedByUserId = adminUserId,
                CreatedAt = now.AddDays(-6 - i),
                UpdatedAt = now
            });
        }

        context.MarketplaceContracts.AddRange(contracts);
        await context.SaveChangesAsync();

        // ---------- ۲۰) تاریخچهٔ وضعیت (نمونه) ----------
        var histories = new List<MarketplaceStatusHistory>();
        foreach (var listing in listings)
        {
            histories.Add(new MarketplaceStatusHistory
            {
                EntityType = "ServiceListing",
                EntityId = listing.Id,
                FromStatus = nameof(ServiceListingStatus.PendingReview),
                ToStatus = nameof(ServiceListingStatus.Published),
                ActorUserId = adminUserId,
                Reason = "تأیید و انتشار خدمت.",
                CreatedAt = now.AddDays(-7)
            });
        }

        foreach (var booking in completedBookings)
        {
            histories.Add(new MarketplaceStatusHistory
            {
                EntityType = "ServiceBooking",
                EntityId = booking.Id,
                FromStatus = nameof(MarketplaceBookingStatus.InProgress),
                ToStatus = nameof(MarketplaceBookingStatus.Completed),
                ActorUserId = adminUserId,
                Reason = "تکمیل خدمت و تأیید اجرا.",
                CreatedAt = now.AddDays(-2)
            });
        }

        context.MarketplaceStatusHistories.AddRange(histories);
        await context.SaveChangesAsync();
    }

    /// <summary>ساخت یا یافتن کاربر و اختصاص نقش. Idempotent است.</summary>
    private static async Task<string> EnsureUserAsync(
        UserManager<User> userManager,
        string phone,
        string email,
        string firstName,
        string lastName,
        string role)
    {
        var user = await userManager.FindByNameAsync(phone);
        if (user == null)
        {
            user = new User
            {
                UserName = phone,
                Email = email,
                PhoneNumber = phone,
                FirstName = firstName,
                LastName = lastName,
                EmailConfirmed = true,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            var result = await userManager.CreateAsync(user, SamplePassword);
            if (!result.Succeeded)
            {
                throw new InvalidOperationException(
                    $"ساخت کاربر نمونهٔ بازار ({phone}) انجام نشد: {string.Join(", ", result.Errors.Select(e => e.Description))}");
            }
        }

        if (!await userManager.IsInRoleAsync(user, role))
        {
            await userManager.AddToRoleAsync(user, role);
        }

        return user.Id;
    }
}
