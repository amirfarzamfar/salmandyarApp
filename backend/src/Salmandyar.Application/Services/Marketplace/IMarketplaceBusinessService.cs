using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>
/// خدمات تجاری و درآمدی بازار (فاز ۴): قواعد کمیسیون، پرداخت، تسویه، اشتراک ارائه‌دهنده، قرارداد و گزارش تجاری.
/// تمام مبالغ بر پایهٔ داده‌های واقعی رزرو/پرداخت محاسبه می‌شوند و هیچ مقدار نمونه‌ای ردوبدل نمی‌گردد.
/// </summary>
public interface IMarketplaceBusinessService
{
    // ---------- Commission Rules ----------
    Task<PagedResponse<MarketplaceCommissionRuleDto>> GetCommissionRulesAsync(MarketplaceCommissionRuleQueryDto query);
    Task<MarketplaceCommissionRuleDto?> GetCommissionRuleAsync(int id);
    Task<MarketplaceCommissionRuleDto> UpsertCommissionRuleAsync(int? id, UpsertMarketplaceCommissionRuleDto dto, string actorUserId);
    Task DeleteCommissionRuleAsync(int id, string actorUserId);

    // ---------- Payments ----------
    Task<PagedResponse<MarketplacePaymentDto>> GetPaymentsAsync(MarketplacePaymentQueryDto query);
    Task<MarketplacePaymentDto?> GetPaymentAsync(Guid id);
    Task<MarketplacePaymentDto?> GetPaymentByBookingAsync(Guid bookingId);
    Task<List<MarketplacePaymentDto>> GetMyPaymentsAsync(string userId);
    Task<List<MarketplacePaymentDto>> GetProviderPaymentsAsync(string userId);
    Task<MarketplacePaymentDto> RecordPaymentAsync(string userId, RecordMarketplacePaymentDto dto);
    Task<MarketplacePaymentDto> MarkPaymentPaidAsync(Guid id, string actorUserId);
    Task<MarketplacePaymentDto> RefundPaymentAsync(Guid id, RefundMarketplacePaymentDto dto, string actorUserId);
    Task<ProviderEarningsDto> GetProviderEarningsAsync(Guid providerProfileId);
    Task<ProviderEarningsDto> GetMyProviderEarningsAsync(string userId);

    // ---------- Settlements ----------
    Task<PagedResponse<MarketplaceSettlementDto>> GetSettlementsAsync(MarketplaceSettlementQueryDto query);
    Task<MarketplaceSettlementDto?> GetSettlementAsync(Guid id);
    Task<List<MarketplaceSettlementDto>> GetMySettlementsAsync(string userId);
    Task<MarketplaceSettlementDto> RequestSettlementAsync(string userId, RequestSettlementDto dto);
    Task<MarketplaceSettlementDto> ProcessSettlementAsync(Guid id, ProcessSettlementDto dto, string actorUserId);
    Task<MarketplaceSettlementDto> CancelSettlementAsync(Guid id, string actorUserId);

    // ---------- Provider Plans & Subscriptions ----------
    Task<List<MarketplaceProviderPlanDto>> GetProviderPlansAsync(bool includeInactive);
    Task<MarketplaceProviderPlanDto> UpsertProviderPlanAsync(int? id, UpsertMarketplaceProviderPlanDto dto);
    Task DeleteProviderPlanAsync(int id);
    Task<MarketplaceProviderSubscriptionDto?> GetMyProviderSubscriptionAsync(string userId);
    Task<MarketplaceProviderSubscriptionDto?> GetProviderSubscriptionAsync(Guid providerProfileId);
    Task<PagedResponse<MarketplaceProviderSubscriptionDto>> GetProviderSubscriptionsAsync(MarketplaceProviderSubscriptionQueryDto query);
    Task<MarketplaceProviderSubscriptionDto> SubscribeMyProviderAsync(string userId, SubscribeProviderDto dto);
    Task<MarketplaceProviderSubscriptionDto> ChangeProviderPlanAsync(string userId, ChangeProviderPlanDto dto);
    Task<MarketplaceProviderSubscriptionDto> CancelMyProviderSubscriptionAsync(string userId, string? reason);
    Task<MarketplaceProviderSubscriptionDto> AdminSetSubscriptionStatusAsync(int subscriptionId, SubscriptionStatus status, string actorUserId);

    // ---------- Contracts ----------
    Task<PagedResponse<MarketplaceContractDto>> GetContractsAsync(MarketplaceContractQueryDto query);
    Task<MarketplaceContractDto?> GetContractAsync(Guid id);
    Task<MarketplaceContractDto?> GetContractByBookingAsync(Guid bookingId);
    Task<List<MarketplaceContractDto>> GetMyContractsAsync(string userId);
    Task<MarketplaceContractDto> CreateOrUpdateContractAsync(string userId, UpsertMarketplaceContractDto dto);
    Task<MarketplaceContractDto> SignContractAsync(string userId, Guid id, SignMarketplaceContractDto dto);
    Task<MarketplaceContractDto> CancelContractAsync(string userId, Guid id, CancelMarketplaceContractDto dto);

    // ---------- Business Reports ----------
    Task<MarketplaceBusinessSummaryDto> GetBusinessSummaryAsync(MarketplaceBusinessReportQueryDto query);
    Task<MarketplaceRevenueBreakdownDto> GetRevenueBreakdownAsync(MarketplaceBusinessReportQueryDto query);
}
