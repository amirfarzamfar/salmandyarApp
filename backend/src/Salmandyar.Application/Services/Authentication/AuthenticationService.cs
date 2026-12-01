using System.Security.Cryptography;
using System.Text;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Common.Interfaces.Authentication;
using Salmandyar.Application.Common.Interfaces.Identity;
using Salmandyar.Application.Services.Authentication.Dtos;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Services.Authentication;

public class AuthenticationService : IAuthenticationService
{
    private const string SmsChannel = "sms";
    private const string EmailChannel = "email";
    private static readonly HashSet<string> PublicRegistrationRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        Roles.Nurse,
        Roles.AssistantNurse,
        Roles.Physiotherapist,
        Roles.ElderlyCareAssistant,
        Roles.Elderly,
        Roles.Patient,
        Roles.PatientFamily
    };

    private static readonly Dictionary<string, string> RoleAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        [Roles.SuperAdmin] = Roles.SuperAdmin,
        [Roles.Admin] = Roles.Admin,
        [Roles.Manager] = Roles.Manager,
        [Roles.Supervisor] = Roles.Supervisor,
        [Roles.Nurse] = Roles.Nurse,
        [Roles.AssistantNurse] = Roles.AssistantNurse,
        [Roles.Physiotherapist] = Roles.Physiotherapist,
        [Roles.ElderlyCareAssistant] = Roles.ElderlyCareAssistant,
        [Roles.Elderly] = Roles.Elderly,
        [Roles.Patient] = Roles.Patient,
        [Roles.PatientFamily] = Roles.PatientFamily,
        ["سوپر ادمین"] = Roles.SuperAdmin,
        ["سوپرا دمین"] = Roles.SuperAdmin,
        ["ادمین"] = Roles.Admin,
        ["مدیر"] = Roles.Manager,
        ["سوپروایزر"] = Roles.Supervisor,
        ["سرپرست"] = Roles.Supervisor,
        ["پرستار"] = Roles.Nurse,
        ["کمک پرستار"] = Roles.AssistantNurse,
        ["فیزیوتراپ"] = Roles.Physiotherapist,
        ["فیزیوتراپیست"] = Roles.Physiotherapist,
        ["سالمندیار"] = Roles.ElderlyCareAssistant,
        ["مراقب سالمند"] = Roles.ElderlyCareAssistant,
        ["سالمند"] = Roles.Elderly,
        ["بیمار"] = Roles.Patient,
        ["خانواده بیمار"] = Roles.PatientFamily,
        ["خانواده سالمند"] = Roles.PatientFamily,
        ["خانواده"] = Roles.PatientFamily
    };

    private readonly IIdentityService _identityService;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IPatientService _patientService;
    private readonly IOtpLoginChallengeStore _otpLoginChallengeStore;
    private readonly IOtpLoginSettingsService _otpLoginSettingsService;
    private readonly IPasswordResetChallengeStore _passwordResetChallengeStore;
    private readonly IPasswordResetSettingsService _passwordResetSettingsService;
    private readonly INotificationSettingsService _notificationSettingsService;
    private readonly INotificationService _notificationService;
    private readonly ISmsNotificationDispatcher _smsNotificationDispatcher;
    private readonly IOrganizationMembershipResolver _membershipResolver;

    public AuthenticationService(
        IIdentityService identityService,
        IJwtTokenGenerator jwtTokenGenerator,
        IPatientService patientService,
        IOtpLoginChallengeStore otpLoginChallengeStore,
        IOtpLoginSettingsService otpLoginSettingsService,
        IPasswordResetChallengeStore passwordResetChallengeStore,
        IPasswordResetSettingsService passwordResetSettingsService,
        INotificationSettingsService notificationSettingsService,
        INotificationService notificationService,
        ISmsNotificationDispatcher smsNotificationDispatcher,
        IOrganizationMembershipResolver membershipResolver)
    {
        _identityService = identityService;
        _jwtTokenGenerator = jwtTokenGenerator;
        _patientService = patientService;
        _otpLoginChallengeStore = otpLoginChallengeStore;
        _otpLoginSettingsService = otpLoginSettingsService;
        _passwordResetChallengeStore = passwordResetChallengeStore;
        _passwordResetSettingsService = passwordResetSettingsService;
        _notificationSettingsService = notificationSettingsService;
        _notificationService = notificationService;
        _smsNotificationDispatcher = smsNotificationDispatcher;
        _membershipResolver = membershipResolver;
    }

    public async Task<AuthenticationResponse> RegisterAsync(RegisterRequest request)
    {
        var normalizedRole = NormalizeRegistrationRole(request.Role);

        if (!string.IsNullOrEmpty(request.Email))
        {
            var existingUserByEmail = await _identityService.GetUserByEmailAsync(request.Email);
            if (existingUserByEmail != null)
            {
                throw new Exception("کاربری با این ایمیل قبلاً ثبت نام کرده است.");
            }
        }

        var existingUserByPhone = await _identityService.GetUserByIdentifierAsync(request.PhoneNumber);
        if (existingUserByPhone != null)
        {
            throw new Exception("کاربری با این شماره تلفن قبلاً ثبت نام کرده است.");
        }

        var user = new User
        {
            UserName = request.PhoneNumber, // Use phone number as username
            Email = request.Email,
            FirstName = request.FirstName,
            LastName = request.LastName,
            PhoneNumber = request.PhoneNumber
        };

        var (success, errors) = await _identityService.CreateUserAsync(user, request.Password, normalizedRole);
        if (!success)
        {
            throw new Exception($"ثبت‌نام با خطا مواجه شد: {string.Join(", ", errors)}");
        }

        if (normalizedRole == Roles.Patient || normalizedRole == Roles.Elderly)
        {
            await _patientService.CreatePatientForUserAsync(user.Id, request.FirstName, request.LastName);
        }

        await SafeDispatchRegistrationSmsAsync(user, normalizedRole);

        var token = await _jwtTokenGenerator.GenerateTokenAsync(user, new[] { normalizedRole });

        return new AuthenticationResponse(
            user.Id,
            user.FirstName,
            user.LastName,
            user.Email ?? string.Empty,
            user.PhoneNumber ?? string.Empty,
            normalizedRole,
            token
        );
    }

    public async Task<AuthenticationResponse> LoginAsync(LoginRequest request)
    {
        var user = await _identityService.GetUserByIdentifierAsync(request.Identifier);
        if (user == null)
        {
            throw new Exception("نام کاربری یا رمز عبور اشتباه است.");
        }

        var isValidPassword = await _identityService.CheckPasswordAsync(user, request.Password);
        if (!isValidPassword)
        {
            throw new Exception("نام کاربری یا رمز عبور اشتباه است.");
        }

        return await BuildAuthenticationResponseAsync(user);
    }

    public async Task LogoutAsync(string userId)
    {
        var user = await _identityService.GetUserByIdAsync(userId);
        if (user == null)
        {
            throw new Exception("کاربر یافت نشد.");
        }

        await _identityService.InvalidateUserSessionsAsync(user);
    }

    public async Task RequestOtpLoginAsync(RequestOtpLoginRequest request)
    {
        var otpSettings = await _otpLoginSettingsService.GetSettingsEntityAsync();
        EnsureOtpLoginEnabled(otpSettings);

        var channel = NormalizeChannel(request.Channel);
        EnsureSupportedChannel(channel, otpSettings);

        var identifier = NormalizeIdentifier(request.Identifier);
        var user = await _identityService.GetUserByIdentifierAsync(identifier);
        if (user == null || !user.IsActive)
        {
            return;
        }

        var notificationSettings = await _notificationSettingsService.GetSettingsEntityAsync();
        if (!IsDeliveryConfigured(channel, notificationSettings))
        {
            return;
        }

        var destination = GetDestination(user, channel);
        if (string.IsNullOrWhiteSpace(destination))
        {
            return;
        }

        var nowUtc = DateTime.UtcNow;
        var cooldownThresholdUtc = nowUtc.AddSeconds(-otpSettings.ResendCooldownSeconds);
        var hasRecentChallenge = await _otpLoginChallengeStore.HasRecentActiveChallengeAsync(user.Id, channel, cooldownThresholdUtc);
        if (hasRecentChallenge)
        {
            return;
        }

        var code = GenerateNumericCode(otpSettings.CodeLength);
        var codeHash = HashCode(code);

        await _otpLoginChallengeStore.UpsertChallengeAsync(
            user.Id,
            identifier,
            channel,
            codeHash,
            otpSettings.MaxVerifyAttempts,
            nowUtc,
            nowUtc.AddMinutes(otpSettings.CodeExpiryMinutes));

        await SendOtpAsync(channel, destination, code, otpSettings.CodeExpiryMinutes);
    }

    public async Task<AuthenticationResponse> VerifyOtpLoginAsync(VerifyOtpLoginRequest request)
    {
        var otpSettings = await _otpLoginSettingsService.GetSettingsEntityAsync();
        EnsureOtpLoginEnabled(otpSettings);

        var channel = NormalizeChannel(request.Channel);
        EnsureSupportedChannel(channel, otpSettings);

        var identifier = NormalizeIdentifier(request.Identifier);
        var user = await _identityService.GetUserByIdentifierAsync(identifier);
        if (user == null || !user.IsActive)
        {
            throw new Exception("کد ورود نامعتبر یا منقضی است.");
        }

        var destination = GetDestination(user, channel);
        if (string.IsNullOrWhiteSpace(destination))
        {
            throw new Exception("کد ورود نامعتبر یا منقضی است.");
        }

        var isValid = await _otpLoginChallengeStore.VerifyChallengeAsync(
            user.Id,
            identifier,
            channel,
            HashCode(request.Code.Trim()),
            DateTime.UtcNow);

        if (!isValid)
        {
            throw new Exception("کد ورود نامعتبر یا منقضی است.");
        }

        return await BuildAuthenticationResponseAsync(user);
    }

    public async Task ChangePasswordAsync(ChangePasswordRequest request)
    {
        var user = await _identityService.GetUserByIdAsync(request.UserId);
        if (user == null)
        {
            throw new Exception("کاربر یافت نشد.");
        }

        var (success, errors) = await _identityService.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!success)
        {
            throw new Exception($"تغییر رمز عبور با خطا مواجه شد: {string.Join(", ", errors)}");
        }
    }

    public async Task ForgotPasswordAsync(ForgotPasswordRequest request)
    {
        var resetSettings = await _passwordResetSettingsService.GetSettingsEntityAsync();
        EnsurePasswordResetEnabled(resetSettings);

        var identifier = NormalizeIdentifier(request.Identifier);
        if (string.IsNullOrWhiteSpace(identifier))
        {
            throw new Exception("شماره موبایل یا ایمیل را وارد کنید.");
        }

        var channel = ResolveChannel(request.Channel, identifier);
        EnsureSupportedResetChannel(channel, resetSettings);

        var user = await _identityService.GetUserByIdentifierAsync(identifier);
        if (user == null || !user.IsActive)
        {
            return;
        }

        var notificationSettings = await _notificationSettingsService.GetSettingsEntityAsync();
        if (!IsDeliveryConfigured(channel, notificationSettings))
        {
            return;
        }

        var destination = GetDestination(user, channel);
        if (string.IsNullOrWhiteSpace(destination))
        {
            return;
        }

        var nowUtc = DateTime.UtcNow;
        var cooldownThresholdUtc = nowUtc.AddSeconds(-resetSettings.ResendCooldownSeconds);
        var hasRecentChallenge = await _passwordResetChallengeStore.HasRecentActiveChallengeAsync(user.Id, channel, cooldownThresholdUtc);
        if (hasRecentChallenge)
        {
            return;
        }

        var code = GenerateNumericCode(resetSettings.CodeLength);

        await _passwordResetChallengeStore.UpsertChallengeAsync(
            user.Id,
            identifier,
            channel,
            HashCode(code),
            resetSettings.MaxVerifyAttempts,
            nowUtc,
            nowUtc.AddMinutes(resetSettings.CodeExpiryMinutes));

        await SendPasswordResetCodeAsync(channel, destination, code, resetSettings.CodeExpiryMinutes);
    }

    public async Task<PasswordResetVerifyResponse> VerifyPasswordResetCodeAsync(VerifyPasswordResetCodeRequest request)
    {
        var resetSettings = await _passwordResetSettingsService.GetSettingsEntityAsync();
        EnsurePasswordResetEnabled(resetSettings);

        var identifier = NormalizeIdentifier(request.Identifier);
        var channel = ResolveChannel(request.Channel, identifier);
        EnsureSupportedResetChannel(channel, resetSettings);

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            throw new Exception("کد بازیابی را وارد کنید.");
        }

        var user = await _identityService.GetUserByIdentifierAsync(identifier);
        if (user == null || !user.IsActive)
        {
            throw new Exception("کد بازیابی نامعتبر یا منقضی است.");
        }

        var nowUtc = DateTime.UtcNow;
        var resetToken = GenerateResetToken();
        var resetTokenExpiresAtUtc = nowUtc.AddMinutes(resetSettings.CodeExpiryMinutes);

        var isValid = await _passwordResetChallengeStore.VerifyCodeAsync(
            user.Id,
            identifier,
            channel,
            HashCode(request.Code.Trim()),
            HashCode(resetToken),
            nowUtc,
            resetTokenExpiresAtUtc);

        if (!isValid)
        {
            throw new Exception("کد بازیابی نامعتبر یا منقضی است.");
        }

        return new PasswordResetVerifyResponse
        {
            ResetToken = resetToken,
            ExpiresInSeconds = resetSettings.CodeExpiryMinutes * 60,
            Message = "کد تأیید شد. رمز عبور جدید خود را تعیین کنید."
        };
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ResetToken))
        {
            throw new Exception("درخواست بازیابی رمز عبور نامعتبر است.");
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword))
        {
            throw new Exception("رمز عبور جدید الزامی است.");
        }

        var userId = await _passwordResetChallengeStore.ConsumeResetTokenAsync(HashCode(request.ResetToken.Trim()), DateTime.UtcNow);
        if (string.IsNullOrEmpty(userId))
        {
            throw new Exception("اعتبار درخواست بازیابی رمز عبور به پایان رسیده است. لطفاً دوباره تلاش کنید.");
        }

        var user = await _identityService.GetUserByIdAsync(userId);
        if (user == null || !user.IsActive)
        {
            throw new Exception("کاربر یافت نشد.");
        }

        var identityToken = await _identityService.GeneratePasswordResetTokenAsync(user);
        var (success, errors) = await _identityService.ResetPasswordAsync(user, identityToken, request.NewPassword);
        if (!success)
        {
            throw new Exception($"بازیابی رمز عبور با خطا مواجه شد: {string.Join(" ", errors)}");
        }

        // با تغییر رمز، تمام نشست‌های فعال کاربر باطل می‌شوند.
        await _identityService.InvalidateUserSessionsAsync(user);
    }

    private async Task<AuthenticationResponse> BuildAuthenticationResponseAsync(User user)
    {
        // سازمان فعال در زمان ورود فقط از عضویت معتبر کاربر در سمت سرور تعیین می‌شود؛
        // هرگز از ورودی کاربر خوانده نمی‌شود. در صورت نبود عضویت، کاربر بدون Context سازمان
        // وارد می‌شود و باید از طریق پنل، سازمان فعال خود را انتخاب کند.
        var membership = await _membershipResolver.GetDefaultMembershipAsync(user.Id);

        var identityRoles = await _identityService.GetUserRolesAsync(user);

        // اگر کاربر مالک/ادمین سازمان باشد اما نقش هویتی‌اش به پنل مدیریتی راه پیدا نکند
        // (مثلاً Staff)، نقش نگاشت‌شده در توکن اعمال می‌شود تا ورود به پنل سازمان ممکن باشد.
        var roles = ApplyOrganizationManagementRole(identityRoles, membership);

        TenantTokenContext? tenantContext = membership == null
            ? null
            : new TenantTokenContext(
                membership.OrganizationId,
                membership.OrganizationSlug,
                membership.RoleName);

        var token = await _jwtTokenGenerator.GenerateTokenAsync(user, roles, tenantContext);

        return new AuthenticationResponse(
            user.Id,
            user.FirstName,
            user.LastName,
            user.Email ?? string.Empty,
            user.PhoneNumber ?? string.Empty,
            roles.FirstOrDefault() ?? string.Empty,
            token,
            membership?.OrganizationId,
            membership?.OrganizationName,
            membership?.OrganizationSlug,
            membership?.RoleName
        );
    }

    /// <summary>
    /// نقش سازمانی مالک/مدیر را در صورت نیاز به نقش‌های هویتی کاربر اضافه می‌کند تا ورود به پنل سازمان ممکن باشد.
    /// اگر کاربر از قبل نقش تعیین‌کننده پنل دارد (نقش داشبورد مثل SuperAdmin، نقش پرستاری مثل Nurse، یا نقش
    /// پرتال مثل Patient) آن نقش دست‌نخورده می‌ماند تا کاربر به پنل واقعی خودش هدایت شود؛ نقش سازمانی فقط
    /// برای کاربرانی تزریق می‌شود که هیچ نقش پنلی ندارند (مثل Staff) یا مالک سازمان‌اند. توجه: این نقش‌ها چون
    /// عضو نقش‌های مدیریتی پلتفرم نیستند، دسترسی به پنل اصلی سالمندیار باز نمی‌شود.
    /// </summary>
    private static IList<string> ApplyOrganizationManagementRole(IList<string> identityRoles, UserTenantMembership? membership)
    {
        if (membership == null)
        {
            return identityRoles;
        }

        var mappedRole = OrganizationRoleTemplates.ToIdentityRoleName(membership.RoleName);
        if (!Roles.IsDashboardAccessRole(mappedRole))
        {
            return identityRoles;
        }

        // نقش کاربر مقدم است: اگر کاربر از قبل نقش پنل خودش را دارد، نقش سازمانی جای آن را نمی‌گیرد.
        // تنها استثنا مالک سازمان است که همیشه باید به پنل مدیریتی سازمان دسترسی داشته باشد.
        if (!membership.IsOwner && identityRoles.Any(Roles.DeterminesPanelHome))
        {
            return identityRoles;
        }

        // نقش نگاشت‌شده ابتدای فهرست قرار می‌گیرد تا مسیر ورود صحیح انتخاب شود.
        var effectiveRoles = new List<string> { mappedRole };
        effectiveRoles.AddRange(identityRoles.Where(role => !string.Equals(role, mappedRole, StringComparison.OrdinalIgnoreCase)));
        return effectiveRoles;
    }

    private static void EnsureOtpLoginEnabled(OtpLoginSettings settings)
    {
        if (!settings.IsEnabled)
        {
            throw new Exception("ورود با رمز یکبار مصرف در حال حاضر غیرفعال است.");
        }
    }

    private static void EnsureSupportedChannel(string channel, OtpLoginSettings settings)
    {
        var isSupportedChannel = channel is SmsChannel or EmailChannel;
        var isAllowed = channel == SmsChannel ? settings.AllowSms : settings.AllowEmail;

        if (!isSupportedChannel || !isAllowed)
        {
            throw new Exception("کانال انتخابی برای ورود با رمز یکبار مصرف فعال نیست.");
        }
    }

    private static void EnsurePasswordResetEnabled(PasswordResetSettings settings)
    {
        if (!settings.IsEnabled)
        {
            throw new Exception("بازیابی رمز عبور با کد تأیید در حال حاضر غیرفعال است.");
        }
    }

    private static void EnsureSupportedResetChannel(string channel, PasswordResetSettings settings)
    {
        var isSupportedChannel = channel is SmsChannel or EmailChannel;
        var isAllowed = channel == SmsChannel ? settings.AllowSms : settings.AllowEmail;

        if (!isSupportedChannel || !isAllowed)
        {
            throw new Exception("کانال انتخابی برای بازیابی رمز عبور فعال نیست.");
        }
    }

    private static string ResolveChannel(string? channel, string identifier)
    {
        if (!string.IsNullOrWhiteSpace(channel))
        {
            return NormalizeChannel(channel);
        }

        return identifier.Contains('@') ? EmailChannel : SmsChannel;
    }

    private static string NormalizeIdentifier(string identifier)
    {
        return identifier.Trim();
    }

    private static string NormalizeChannel(string channel)
    {
        return channel.Trim().ToLowerInvariant();
    }

    private static string? GetDestination(User user, string channel)
    {
        return channel switch
        {
            SmsChannel => user.PhoneNumber,
            EmailChannel => user.Email,
            _ => null
        };
    }

    private static string GenerateNumericCode(int length)
    {
        var digits = new char[length];
        Span<byte> buffer = stackalloc byte[length];
        RandomNumberGenerator.Fill(buffer);

        for (var i = 0; i < length; i++)
        {
            digits[i] = (char)('0' + (buffer[i] % 10));
        }

        return new string(digits);
    }

    private static string HashCode(string code)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(code));
        return Convert.ToHexString(bytes);
    }

    private static string GenerateResetToken()
    {
        Span<byte> buffer = stackalloc byte[32];
        RandomNumberGenerator.Fill(buffer);
        return Convert.ToHexString(buffer);
    }

    private static bool IsDeliveryConfigured(string channel, NotificationSettings settings)
    {
        return channel switch
        {
            SmsChannel => settings.SmsEnabled,
            EmailChannel => settings.EmailEnabled,
            _ => false
        };
    }

    private static string NormalizeRegistrationRole(string role)
    {
        if (string.IsNullOrWhiteSpace(role))
        {
            throw new Exception("نقش کاربری الزامی است.");
        }

        var normalizedInput = role.Trim();
        if (!RoleAliases.TryGetValue(normalizedInput, out var canonicalRole))
        {
            throw new Exception("نقش انتخاب‌شده معتبر نیست.");
        }

        if (!PublicRegistrationRoles.Contains(canonicalRole))
        {
            throw new Exception("ثبت‌نام عمومی برای نقش‌های مدیریتی مجاز نیست.");
        }

        return canonicalRole;
    }

    private Task SendOtpAsync(string channel, string destination, string code, int expiryMinutes)
    {
        if (channel == SmsChannel)
        {
            return _notificationService.SendSmsAsync(destination, $"کد ورود سالمندیار: {code} - این کد تا {expiryMinutes} دقیقه معتبر است.", new NotificationSendContext
            {
                EventKey = NotificationEventKeys.OtpLogin,
                EventDisplayName = "ورود با رمز یکبار مصرف"
            });
        }

        return _notificationService.SendEmailAsync(
            destination,
            "کد ورود سالمندیار",
            $"کد ورود شما: {code}\nاین کد تا {expiryMinutes} دقیقه معتبر است.",
            new NotificationSendContext
            {
                EventKey = NotificationEventKeys.OtpLogin,
                EventDisplayName = "ورود با رمز یکبار مصرف"
            });
    }

    private Task SendPasswordResetCodeAsync(string channel, string destination, string code, int expiryMinutes)
    {
        if (channel == SmsChannel)
        {
            return _notificationService.SendSmsAsync(destination, $"کد بازیابی رمز عبور سالمندیار: {code} - این کد تا {expiryMinutes} دقیقه معتبر است.", new NotificationSendContext
            {
                EventKey = NotificationEventKeys.PasswordReset,
                EventDisplayName = "بازیابی رمز عبور"
            });
        }

        return _notificationService.SendEmailAsync(
            destination,
            "کد بازیابی رمز عبور سالمندیار",
            $"کد بازیابی رمز عبور شما: {code}\nاین کد تا {expiryMinutes} دقیقه معتبر است.",
            new NotificationSendContext
            {
                EventKey = NotificationEventKeys.PasswordReset,
                EventDisplayName = "بازیابی رمز عبور"
            });
    }

    /// <summary>
    /// ارسال اعلان پیامکی «ثبت‌نام کاربر جدید» از طریق ماژول مدیریت اعلان‌های پیامکی.
    /// خطای ارسال پیامک هرگز باعث شکست فرآیند ثبت‌نام نمی‌شود.
    /// </summary>
    private async Task SafeDispatchRegistrationSmsAsync(User user, string role)
    {
        try
        {
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["FullName"] = $"{user.FirstName} {user.LastName}".Trim(),
                ["PhoneNumber"] = user.PhoneNumber ?? string.Empty,
                ["Role"] = ServiceNotificationFormatting.GetRoleLabel(role),
                ["RegisterDate"] = ServiceNotificationFormatting.FormatJalaliDateTime(DateTime.UtcNow)
            };

            await _smsNotificationDispatcher.DispatchAsync(new SmsDispatchContext
            {
                EventKey = NotificationEventKeys.UserRegistered,
                ReferenceId = user.Id,
                TriggerRole = role,
                TemplateValues = values
            });
        }
        catch
        {
            // ارسال پیامک یک ماژول جانبی است و نباید ثبت‌نام را متوقف کند.
        }
    }
}
