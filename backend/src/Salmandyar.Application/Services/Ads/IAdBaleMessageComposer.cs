using Salmandyar.Domain.Entities.Ads;

namespace Salmandyar.Application.Services.Ads;

/// <summary>تولید متن پیام بله بر اساس قالب و اطلاعات آگهی.</summary>
public interface IAdBaleMessageComposer
{
    string Compose(AdListing listing, AdBaleSettings settings, AdBaleTemplate? template, string? siteBaseUrl);
}
