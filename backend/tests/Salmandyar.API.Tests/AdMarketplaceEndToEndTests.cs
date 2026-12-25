using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Users;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Ads;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست انتها-به-انتها ماژول «سیستم درخواست و گفت‌وگوی داخلی آگهی» (فاز ۱۶) با سرویس‌های واقعی روی SQLite در حافظه.
/// پوشش: ثبت درخواست، تعیین مسئول/صندوق مدیریتی، تخصیص مسئول، چت واقعی و ذخیره پیام،
/// شمارش پیام خوانده‌نشده، بستن مکالمه، گزارش تخلف و نظارت سوپرادمین همراه با ثبت AuditLog.
/// </summary>
public sealed class AdMarketplaceEndToEndTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;
    private readonly RecordingNotificationService _notifications = new();
    private readonly RecordingSmsDispatcher _sms = new();
    private readonly RecordingAuditLogService _audit = new();
    private readonly RecordingRealtimeDispatcher _realtime = new();
    private readonly NoopPresenceTracker _presence = new();
    private readonly StubWebHostEnvironment _environment = new();

    private readonly AdMarketplaceRequestService _requestService;
    private readonly AdMarketplaceChatService _chatService;
    private readonly AdMarketplaceAdminService _adminService;
    private readonly AdMarketplaceMonitorService _monitorService;
    private readonly AdMarketplaceSettingsService _settingsService;

    public AdMarketplaceEndToEndTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();

        _requestService = new AdMarketplaceRequestService(_db, _notifications, _sms, _realtime);
        _chatService = new AdMarketplaceChatService(_db, _environment, _notifications, _sms, _realtime, _presence);
        _adminService = new AdMarketplaceAdminService(_db, _requestService, _notifications, _realtime);
        _monitorService = new AdMarketplaceMonitorService(_db, _audit);
        _settingsService = new AdMarketplaceSettingsService(_db);
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
        _environment.Cleanup();
    }

    // ============================================================ تست‌ها

    [Fact]
    public async Task CreateRequest_WithListingResponder_AssignsResponderAndCreatesConversation()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: "سلام! به‌زودی پاسخ می‌دهیم.");

        var result = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            RequestType = AdServiceRequestType.Inquiry,
            Subject = "استعلام قیمت",
            Message = "سلام، لطفاً اطلاعات بیشتری ارسال کنید.",
            ContactPhone = "۰۹۱۲۳۴۵۶۷۸۹"
        }, "127.0.0.1");

        Assert.Equal(AdServiceRequestStatus.Submitted, result.Status);
        Assert.Equal("responder-1", result.AssignedResponderUserId);
        Assert.False(result.IsUnassigned);
        Assert.NotNull(result.ConversationId);
        Assert.Equal("09123456789", result.ContactPhone); // نرمال‌سازی ارقام فارسی
        Assert.Contains(result.Timeline, t => t.EventType == AdMarketplaceTimelineEventType.RequestSubmitted);
        Assert.Contains(result.Timeline, t => t.EventType == AdMarketplaceTimelineEventType.ResponderAssigned);

        var conversation = await _db.AdMarketplaceConversations
            .Include(c => c.Participants)
            .Include(c => c.Messages)
            .SingleAsync(c => c.Id == result.ConversationId!.Value);

        Assert.Equal(2, conversation.Participants.Count);
        Assert.Contains(conversation.Participants, p => p.UserId == "sender-1");
        Assert.Contains(conversation.Participants, p => p.UserId == "responder-1");
        // پیام سیستمی ثبت درخواست + متن درخواست کاربر + پیام خودکار آگهی
        Assert.Equal(3, conversation.Messages.Count);
        Assert.Contains(conversation.Messages, m =>
            m.SenderUserId == "sender-1" && m.MessageType == AdMarketplaceMessageType.Text);

        Assert.NotEmpty(_notifications.Calls);
        // پیامک به‌صورت پیش‌فرض غیرفعال است (تصمیم کاربر)
        Assert.Equal(0, _sms.Count);
    }

    [Fact]
    public async Task CreateRequest_WithoutResponder_GoesToManagementInbox()
    {
        SeedUser("sender-1");
        SeedUser("manager-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);

        var result = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست بدون مسئول برای آزمون صندوق مدیریتی"
        }, null);

        Assert.True(result.IsUnassigned);
        Assert.Null(result.AssignedResponderUserId);
        Assert.DoesNotContain(result.Timeline, t => t.EventType == AdMarketplaceTimelineEventType.ResponderAssigned);

        var summary = await _requestService.GetUnreadSummaryAsync("manager-1", includeInbox: true);
        Assert.Equal(1, summary.UnassignedInboxCount);

        var inbox = await _requestService.GetInboxAsync("manager-1",
            new AdMarketplaceRequestQueryDto { OnlyUnassigned = true }, elevatedAccess: true);
        Assert.Equal(1, inbox.TotalCount);
        Assert.True(inbox.Items[0].IsUnassigned);
    }

    [Fact]
    public async Task CreateRequest_HoneypotOrShortMessage_IsRejected()
    {
        SeedUser("sender-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
            {
                AdListingId = listing.Id,
                Message = "متن معتبر کافی",
                Honeypot = "spam-bot"
            }, null));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
            {
                AdListingId = listing.Id,
                Message = "کم"
            }, null));

        Assert.Equal(0, await _db.AdMarketplaceRequests.CountAsync());
    }

    [Fact]
    public async Task CreateRequest_OnUnpublishedListing_IsRejected()
    {
        SeedUser("sender-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id, AdStatus.Draft);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
            {
                AdListingId = listing.Id,
                Message = "درخواست روی آگهی منتشر‌نشده"
            }, null));
    }

    [Fact]
    public async Task Admin_AssignResponder_MovesRequestOutOfManagementInbox()
    {
        SeedUser("sender-1");
        SeedUser("manager-1");
        SeedUser("responder-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای تخصیص دستی توسط سوپرادمین"
        }, null);

        Assert.True(created.IsUnassigned);

        var assigned = await _adminService.AssignResponderAsync(created.Id,
            new AssignAdMarketplaceResponderDto { ResponderUserId = "responder-1" }, "manager-1", "127.0.0.1");

        Assert.Equal("responder-1", assigned.AssignedResponderUserId);
        Assert.False(assigned.IsUnassigned);
        Assert.Contains(assigned.Timeline, t => t.EventType == AdMarketplaceTimelineEventType.ResponderAssigned);

        var afterAssign = await _requestService.GetUnreadSummaryAsync("manager-1", includeInbox: true);
        Assert.Equal(0, afterAssign.UnassignedInboxCount);

        // مسئول، درخواست تخصیص‌یافته را در صندوق خود می‌بیند.
        var responderInbox = await _requestService.GetInboxAsync("responder-1",
            new AdMarketplaceRequestQueryDto(), elevatedAccess: false);
        Assert.Equal(1, responderInbox.TotalCount);

        // لغو تخصیص → بازگشت به صندوق مدیریتی
        var unassigned = await _adminService.AssignResponderAsync(created.Id,
            new AssignAdMarketplaceResponderDto { ResponderUserId = null }, "manager-1", null);

        Assert.True(unassigned.IsUnassigned);
        Assert.Equal(1, (await _requestService.GetUnreadSummaryAsync("manager-1", includeInbox: true)).UnassignedInboxCount);
    }

    [Fact]
    public async Task Admin_AssignResponder_WithUnknownUser_IsRejected()
    {
        SeedUser("sender-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای بررسی اعتبارسنجی مسئول"
        }, null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _adminService.AssignResponderAsync(
            created.Id, new AssignAdMarketplaceResponderDto { ResponderUserId = "ghost-user" }, "manager-1", null));
    }

    [Fact]
    public async Task Chat_SendMessage_StoresHistoryAndTracksUnread()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست شروع گفت‌وگو برای آزمون چت"
        }, null);
        var conversationId = created.ConversationId!.Value;

        // پیام سیستمی ثبت درخواست + متن درخواست کاربر (بدون auto-reply).
        var initialMessages = await _chatService.GetMessagesAsync(conversationId, "sender-1", elevatedAccess: false);
        Assert.Equal(2, initialMessages.Count);
        Assert.True(initialMessages[0].IsSystem);
        Assert.False(initialMessages[1].IsSystem);
        Assert.Equal("sender-1", initialMessages[1].SenderUserId);
        Assert.Equal("درخواست شروع گفت‌وگو برای آزمون چت", initialMessages[1].Body);

        // ارسال پیام واقعی توسط درخواست‌دهنده و ذخیره‌سازی آن.
        var sent = await _chatService.SendMessageAsync("sender-1", new SendAdMarketplaceMessageDto
        {
            ConversationId = conversationId,
            Body = "سلام، درباره این آگهی سؤال داشتم."
        }, null, elevatedAccess: false);

        Assert.Equal("سلام، درباره این آگهی سؤال داشتم.", sent.Body);
        Assert.Equal(AdMarketplaceMessageType.Text, sent.MessageType);
        Assert.False(sent.IsSystem);
        Assert.True(sent.CanReply);

        // تاریخچه شامل پیام سیستمی + متن درخواست + پیام ارسالی است.
        var history = await _chatService.GetMessagesAsync(conversationId, "sender-1", elevatedAccess: false);
        Assert.Equal(3, history.Count);
        Assert.Contains(history, m => m.IsSystem);
        Assert.Contains(history, m => m.Id == sent.Id && m.Body == sent.Body);

        // پیام خوانده‌نشده برای پاسخ‌دهنده: پیام سیستمی + متن درخواست + پیام درخواست‌دهنده.
        var responderUnreadBefore = await _requestService.GetUnreadSummaryAsync("responder-1", includeInbox: false);
        Assert.Equal(3, responderUnreadBefore.TotalUnread);

        await _chatService.MarkReadAsync(conversationId, "responder-1", elevatedAccess: false);

        var responderUnreadAfter = await _requestService.GetUnreadSummaryAsync("responder-1", includeInbox: false);
        Assert.Equal(0, responderUnreadAfter.TotalUnread);

        // اعلان بلادرنگ برای گیرنده دیگر ارسال شده است (SignalR).
        Assert.True(_realtime.MessageReceivedCount >= 1);
        Assert.True(_realtime.ReadCount >= 1);
    }

    [Fact]
    public async Task Chat_SendMessage_WhenChatDisabled_IsRejected()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای آزمون غیرفعال‌سازی گفت‌وگو"
        }, null);

        await _settingsService.UpdateAsync(new UpdateAdMarketplaceChatSettingsDto
        {
            ChatEnabled = false,
            SmsNotificationsEnabled = false,
            AllowAttachments = true,
            MaxMessageLength = 2000
        }, "super-admin-1");

        await Assert.ThrowsAsync<InvalidOperationException>(() => _chatService.SendMessageAsync(
            "sender-1",
            new SendAdMarketplaceMessageDto { ConversationId = created.ConversationId!.Value, Body = "پیام آزمایشی" },
            null,
            elevatedAccess: false));
    }

    [Fact]
    public async Task Admin_UpdateStatusToTerminal_ClosesConversation()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        SeedUser("manager-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای آزمون بستن مکالمه"
        }, null);

        var updated = await _adminService.UpdateStatusAsync(created.Id,
            new UpdateAdMarketplaceRequestStatusDto { Status = AdServiceRequestStatus.Completed }, "manager-1", null);

        Assert.Equal(AdServiceRequestStatus.Completed, updated.Status);
        Assert.NotNull(updated.ClosedAt);
        Assert.Contains(updated.Timeline, t => t.EventType == AdMarketplaceTimelineEventType.StatusChanged);

        var conversation = await _db.AdMarketplaceConversations.SingleAsync(c => c.Id == created.ConversationId!.Value);
        Assert.Equal(AdConversationStatus.Closed, conversation.Status);

        // پس از بسته‌شدن، ارسال پیام مجاز نیست.
        await Assert.ThrowsAsync<InvalidOperationException>(() => _chatService.SendMessageAsync(
            "sender-1",
            new SendAdMarketplaceMessageDto { ConversationId = created.ConversationId!.Value, Body = "پیام بعد از بستن" },
            null,
            elevatedAccess: false));
    }

    [Fact]
    public async Task Report_And_Review_WritesAuditLogAndTimeline()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        SeedUser("super-admin-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای آزمون گزارش تخلف"
        }, null);

        var report = await _chatService.ReportConversationAsync("sender-1", new CreateAdMarketplaceReportDto
        {
            ConversationId = created.ConversationId!.Value,
            Reason = "ارسال محتوای نامناسب",
            Description = "پیام حاوی توهین بود"
        });

        Assert.Equal(AdConversationReportStatus.Open, report.Status);
        Assert.Equal("sender-1", report.ReporterUserId);
        Assert.True(await _db.AdMarketplaceTimelineEvents
            .AnyAsync(t => t.RequestId == created.Id && t.EventType == AdMarketplaceTimelineEventType.ReportSubmitted));

        // بررسی گزارش توسط سوپرادمین + ثبت AuditLog با مجوز اختصاصی نظارت.
        var reviewed = await _monitorService.ReviewReportAsync(report.Id,
            new ReviewAdMarketplaceReportDto { Status = AdConversationReportStatus.Reviewed, Note = "گزارش تأیید شد." },
            "super-admin-1", "10.0.0.1");

        Assert.Equal(AdConversationReportStatus.Reviewed, reviewed.Status);
        Assert.NotNull(reviewed.ReviewedAt);
        Assert.True(await _db.AdMarketplaceTimelineEvents
            .AnyAsync(t => t.RequestId == created.Id && t.EventType == AdMarketplaceTimelineEventType.ReportReviewed));

        var auditEntry = Assert.Single(_audit.Entries, e => e.Action == "AdMarketplace.Monitor.ReviewReport");
        Assert.Equal("super-admin-1", auditEntry.UserId);
        Assert.Equal("10.0.0.1", auditEntry.IpAddress);

        // گزارش بررسی‌شده نباید دوباره با وضعیت Open بررسی شود.
        await Assert.ThrowsAsync<InvalidOperationException>(() => _monitorService.ReviewReportAsync(
            report.Id, new ReviewAdMarketplaceReportDto { Status = AdConversationReportStatus.Open }, "super-admin-1", null));
    }

    [Fact]
    public async Task Monitor_ConversationsAndMessages_WriteAuditLog()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        SeedUser("super-admin-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        var created = await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای آزمون نظارت سوپرادمین"
        }, null);

        var conversations = await _monitorService.GetConversationsAsync(new AdMarketplaceMonitorQueryDto(), "super-admin-1", "10.0.0.2");
        Assert.Equal(1, conversations.TotalCount);
        Assert.True(_audit.Entries.Any(e => e.Action == "AdMarketplace.Monitor.Conversations" && e.UserId == "super-admin-1"));

        var messages = await _monitorService.GetConversationMessagesAsync(created.ConversationId!.Value, "super-admin-1", "10.0.0.2");
        Assert.NotNull(messages);
        Assert.NotEmpty(messages!);
        Assert.True(_audit.Entries.Any(e => e.Action == "AdMarketplace.Monitor.Messages"));
    }

    [Fact]
    public async Task Settings_DefaultSmsIsDisabled()
    {
        var settings = await _settingsService.GetAsync();

        Assert.True(settings.ChatEnabled);
        Assert.False(settings.SmsNotificationsEnabled); // تصمیم کاربر: پیامک پیش‌فرض غیرفعال
        Assert.True(settings.AllowAttachments);
        Assert.Equal(2000, settings.MaxMessageLength);
    }

    [Fact]
    public async Task CreateRequest_WhenSmsEnabled_DispatchesAdminSms()
    {
        SeedUser("sender-1");
        SeedUser("responder-1");
        var category = SeedCategory();
        var listing = SeedListing(category.Id);
        SetListingSetting(listing.Id, "responder-1", autoReply: null);

        await _settingsService.UpdateAsync(new UpdateAdMarketplaceChatSettingsDto
        {
            ChatEnabled = true,
            SmsNotificationsEnabled = true,
            AllowAttachments = true,
            MaxMessageLength = 2000
        }, "super-admin-1");

        await _requestService.CreateRequestAsync("sender-1", new CreateAdMarketplaceRequestDto
        {
            AdListingId = listing.Id,
            Message = "درخواست برای آزمون ارسال پیامک"
        }, null);

        Assert.Equal(1, _sms.Count);
    }

    // ============================================================ ابزار بذرکاری

    private User SeedUser(string id)
    {
        var user = new User
        {
            Id = id,
            UserName = id,
            NormalizedUserName = id.ToUpperInvariant(),
            FirstName = "کاربر",
            LastName = id,
            Email = $"{id}@example.ir",
            PhoneNumber = "09120000000",
            IsActive = true,
        };
        _db.Users.Add(user);
        _db.SaveChanges();
        return user;
    }

    private AdCategory SeedCategory()
    {
        var category = new AdCategory
        {
            Title = "خدمات پزشکی",
            Slug = "medical-services",
            AdType = AdType.MedicalService,
            IsPrimary = true,
            IsActive = true,
        };
        _db.AdCategories.Add(category);
        _db.SaveChanges();
        return category;
    }

    private AdListing SeedListing(int categoryId, AdStatus status = AdStatus.Published)
    {
        var listing = new AdListing
        {
            Code = "AD-" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant(),
            Slug = "ad-" + Guid.NewGuid().ToString("N")[..8],
            Title = "آگهی آزمایشی سالمندیار",
            CategoryId = categoryId,
            Type = AdType.MedicalService,
            Description = "توضیحات آگهی آزمایشی",
            Status = status,
            PublishedAt = status == AdStatus.Published ? DateTime.UtcNow : null,
        };
        _db.AdListings.Add(listing);
        _db.SaveChanges();
        return listing;
    }

    private void SetListingSetting(Guid listingId, string? responderUserId, string? autoReply)
    {
        _db.AdMarketplaceListingSettings.Add(new AdMarketplaceListingSetting
        {
            AdListingId = listingId,
            ResponderUserId = responderUserId,
            IsChatEnabled = true,
            AutoReplyMessage = autoReply,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        });
        _db.SaveChanges();
    }

    // ============================================================ دوبل‌های تست

    private sealed class StubWebHostEnvironment : IWebHostEnvironment
    {
        private readonly string _root = Path.Combine(Path.GetTempPath(), "smy-ad-marketplace-" + Guid.NewGuid().ToString("N"));

        public StubWebHostEnvironment() => Directory.CreateDirectory(_root);

        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Salmandyar.API.Tests";
        public string WebRootPath { get; set; } = string.Empty;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get => _root; set { } }
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();

        public void Cleanup()
        {
            try
            {
                if (Directory.Exists(_root))
                {
                    Directory.Delete(_root, recursive: true);
                }
            }
            catch
            {
                // پاک‌سازی بهترین‌تلاش؛ شکست آن نباید تست را خراب کند.
            }
        }
    }

    private sealed class RecordingNotificationService : IUserNotificationService
    {
        public List<(string UserId, string Title)> Calls { get; } = new();

        public Task CreateNotificationAsync(string userId, string title, string message, NotificationType type,
            string? referenceId = null, string? link = null, string? severity = null, NotificationSendContext? context = null)
        {
            Calls.Add((userId, title));
            return Task.CompletedTask;
        }

        public Task<List<UserNotification>> GetUserNotificationsAsync(string userId, bool unreadOnly = false) => throw new NotImplementedException();
        public Task MarkAsReadAsync(int notificationId, string userId) => throw new NotImplementedException();
        public Task MarkAllAsReadAsync(string userId) => throw new NotImplementedException();
        public Task<int> GetUnreadCountAsync(string userId) => throw new NotImplementedException();
    }

    private sealed class RecordingSmsDispatcher : ISmsNotificationDispatcher
    {
        public int Count { get; private set; }

        public Task<int> DispatchAsync(SmsDispatchContext context, CancellationToken cancellationToken = default)
        {
            Count++;
            return Task.FromResult(1);
        }
    }

    private sealed class RecordingAuditLogService : IAuditLogService
    {
        public List<(string? UserId, string Action, string EntityName, string? EntityId, string? Details, string? IpAddress)> Entries { get; } = new();

        public Task LogAsync(string? userId, string action, string entityName, string? entityId, string? details, string? ipAddress)
        {
            Entries.Add((userId, action, entityName, entityId, details, ipAddress));
            return Task.CompletedTask;
        }

        public Task<List<AuditLogDto>> GetLogsForUserAsync(string userId) => throw new NotImplementedException();
    }

    private sealed class RecordingRealtimeDispatcher : IAdMarketplaceRealtimeDispatcher
    {
        public int MessageReceivedCount { get; private set; }
        public int ReadCount { get; private set; }
        public int RequestUpdatedCount { get; private set; }

        public Task MessageReceivedAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, Guid requestId, AdMarketplaceMessageDto message)
        {
            MessageReceivedCount++;
            return Task.CompletedTask;
        }

        public Task ConversationReadAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, string readerUserId, DateTime readAt)
        {
            ReadCount++;
            return Task.CompletedTask;
        }

        public Task RequestUpdatedAsync(IReadOnlyCollection<string> recipientUserIds, Guid requestId, string eventName, string title, Guid? conversationId)
        {
            RequestUpdatedCount++;
            return Task.CompletedTask;
        }
    }

    private sealed class NoopPresenceTracker : IUserPresenceTracker
    {
        public void MarkOnline(string userId, string connectionId) { }
        public void MarkOffline(string connectionId) { }
        public bool IsOnline(string userId) => false;
    }
}
