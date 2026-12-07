using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>عنوان‌های فارسی نمایشی برای مفاهیم تجاری بازار (کمیسیون، پرداخت، تسویه، اشتراک، قرارداد).</summary>
public static class MarketplaceMappings
{
    public static string CommissionScopeTitle(MarketplaceCommissionScope scope) => scope switch
    {
        MarketplaceCommissionScope.Global => "سراسری",
        MarketplaceCommissionScope.Category => "دسته‌بندی",
        MarketplaceCommissionScope.Provider => "ارائه‌دهنده",
        _ => scope.ToString()
    };

    public static string PaymentMethodTitle(MarketplacePaymentMethod method) => method switch
    {
        MarketplacePaymentMethod.Online => "آنلاین",
        MarketplacePaymentMethod.Cash => "نقدی",
        MarketplacePaymentMethod.CardToCard => "کارت به کارت",
        MarketplacePaymentMethod.Wallet => "کیف پول",
        MarketplacePaymentMethod.Installment => "اقساطی",
        _ => method.ToString()
    };

    public static string PaymentStatusTitle(MarketplacePaymentStatus status) => status switch
    {
        MarketplacePaymentStatus.Pending => "در انتظار پرداخت",
        MarketplacePaymentStatus.Paid => "پرداخت‌شده",
        MarketplacePaymentStatus.Failed => "ناموفق",
        MarketplacePaymentStatus.Refunded => "بازگشت کامل",
        MarketplacePaymentStatus.PartiallyRefunded => "بازگشت جزئی",
        _ => status.ToString()
    };

    public static string SettlementStatusTitle(MarketplaceSettlementStatus status) => status switch
    {
        MarketplaceSettlementStatus.Requested => "درخواست‌شده",
        MarketplaceSettlementStatus.Processing => "در حال پردازش",
        MarketplaceSettlementStatus.Paid => "پرداخت‌شده",
        MarketplaceSettlementStatus.Rejected => "ردشده",
        MarketplaceSettlementStatus.Cancelled => "لغو‌شده",
        _ => status.ToString()
    };

    public static string ContractStatusTitle(MarketplaceContractStatus status) => status switch
    {
        MarketplaceContractStatus.Draft => "پیش‌نویس",
        MarketplaceContractStatus.AwaitingSeekerSignature => "در انتظار امضای متقاضی",
        MarketplaceContractStatus.AwaitingProviderSignature => "در انتظار امضای ارائه‌دهنده",
        MarketplaceContractStatus.Active => "فعال",
        MarketplaceContractStatus.Completed => "تکمیل‌شده",
        MarketplaceContractStatus.Cancelled => "لغو‌شده",
        _ => status.ToString()
    };

    public static string SubscriptionStatusTitle(SubscriptionStatus status) => status switch
    {
        SubscriptionStatus.Trial => "دورهٔ آزمایشی",
        SubscriptionStatus.PendingPayment => "در انتظار پرداخت",
        SubscriptionStatus.Active => "فعال",
        SubscriptionStatus.Expired => "منقضی‌شده",
        SubscriptionStatus.Suspended => "تعلیق‌شده",
        SubscriptionStatus.Cancelled => "لغو‌شده",
        _ => status.ToString()
    };

    public static string BillingPeriodTitle(BillingPeriod period) => period switch
    {
        BillingPeriod.Monthly => "ماهانه",
        BillingPeriod.Quarterly => "سه‌ماهه",
        BillingPeriod.SemiAnnual => "شش‌ماهه",
        BillingPeriod.Annual => "سالانه",
        BillingPeriod.Custom => "سفارشی",
        _ => period.ToString()
    };
}
