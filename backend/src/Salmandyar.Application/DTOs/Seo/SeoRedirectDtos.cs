namespace Salmandyar.Application.DTOs.Seo;

public class SeoRedirectDto
{
    public int Id { get; set; }
    public string FromPath { get; set; } = string.Empty;
    public string ToPath { get; set; } = string.Empty;
    public int StatusCode { get; set; }
    public bool IsActive { get; set; }
    public int Hits { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class SaveSeoRedirectDto
{
    public string FromPath { get; set; } = string.Empty;
    public string ToPath { get; set; } = string.Empty;
    public int StatusCode { get; set; } = 301;
    public bool IsActive { get; set; } = true;
    public string? Notes { get; set; }
}

/// <summary>نمایش سبک فعال‌ها برای مصرف میان‌افزار (middleware) سمت فرانت‌اند.</summary>
public class PublicSeoRedirectDto
{
    public string FromPath { get; set; } = string.Empty;
    public string ToPath { get; set; } = string.Empty;
    public int StatusCode { get; set; }
}
