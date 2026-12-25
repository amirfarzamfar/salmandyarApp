using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// سرویس درخواست و گفت‌وگوی داخلی آگهی (سمت کاربر).
/// کاملاً مستقل از <c>AdContactRequest</c> است.
/// </summary>
[Authorize]
[ApiController]
[Route("api/ads/marketplace")]
public class MyAdMarketplaceController : ControllerBase
{
    private readonly IAdMarketplaceRequestService _requestService;
    private readonly IAdMarketplaceChatService _chatService;

    public MyAdMarketplaceController(IAdMarketplaceRequestService requestService, IAdMarketplaceChatService chatService)
    {
        _requestService = requestService;
        _chatService = chatService;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private bool ElevatedAccess =>
        User.HasClaim(Permissions.ClaimType, Permissions.AdMarketplace.ManageInbox) ||
        User.HasClaim(Permissions.ClaimType, Permissions.AdMarketplace.Monitor) ||
        User.IsInRole(Roles.SuperAdmin);

    private bool CanSeeInbox =>
        ElevatedAccess ||
        User.HasClaim(Permissions.ClaimType, Permissions.AdMarketplace.View) ||
        User.IsInRole(Roles.Admin);

    [HttpPost("requests")]
    public async Task<IActionResult> CreateRequest([FromBody] CreateAdMarketplaceRequestDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        try
        {
            var result = await _requestService.CreateRequestAsync(ActorUserId!, dto, ClientIpAddress);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("requests")]
    [ProducesResponseType(typeof(PagedResponse<AdMarketplaceRequestListItemDto>), 200)]
    public async Task<IActionResult> GetMyRequests([FromQuery] AdMarketplaceRequestQueryDto query)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        var result = await _requestService.GetMyRequestsAsync(ActorUserId!, query);
        return Ok(result);
    }

    [HttpGet("requests/{requestId:guid}")]
    public async Task<IActionResult> GetRequestDetails(Guid requestId)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        var result = await _requestService.GetRequestDetailsAsync(requestId, ActorUserId!, ElevatedAccess);
        return result == null ? NotFound() : Ok(result);
    }

    [HttpGet("unread-summary")]
    public async Task<IActionResult> GetUnreadSummary()
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        var result = await _requestService.GetUnreadSummaryAsync(ActorUserId!, CanSeeInbox);
        return Ok(result);
    }

    [HttpGet("conversations")]
    public async Task<IActionResult> GetMyConversations()
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        var result = await _chatService.GetMyConversationsAsync(ActorUserId!);
        return Ok(result);
    }

    [HttpGet("conversations/{conversationId:guid}")]
    public async Task<IActionResult> GetConversation(Guid conversationId)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        var result = await _chatService.GetConversationAsync(conversationId, ActorUserId!, ElevatedAccess);
        return result == null ? NotFound() : Ok(result);
    }

    [HttpGet("conversations/{conversationId:guid}/messages")]
    public async Task<IActionResult> GetMessages(Guid conversationId, [FromQuery] int take = 50, [FromQuery] Guid? beforeMessageId = null)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        try
        {
            var result = await _chatService.GetMessagesAsync(conversationId, ActorUserId!, ElevatedAccess, take, beforeMessageId);
            return Ok(result);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("conversations/{conversationId:guid}/messages")]
    [RequestFormLimits(MultipartBodyLengthLimit = 50 * 1024 * 1024)]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> SendMessage(Guid conversationId, [FromForm] string? body, [FromForm] List<IFormFile>? files)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        try
        {
            var result = await _chatService.SendMessageAsync(ActorUserId!, new SendAdMarketplaceMessageDto
            {
                ConversationId = conversationId,
                Body = body ?? string.Empty
            }, await ToPayloadsAsync(files), ElevatedAccess);

            return Ok(result);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("conversations/{conversationId:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid conversationId)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        await _chatService.MarkReadAsync(conversationId, ActorUserId!, ElevatedAccess);
        return NoContent();
    }

    [HttpPost("conversations/{conversationId:guid}/report")]
    public async Task<IActionResult> ReportConversation(Guid conversationId, [FromBody] CreateAdMarketplaceReportDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        dto.ConversationId = conversationId;
        try
        {
            var result = await _chatService.ReportConversationAsync(ActorUserId!, dto);
            return Ok(result);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    private string? ClientIpAddress => HttpContext.Connection.RemoteIpAddress?.ToString();

    private static async Task<List<AdMarketplaceUploadedFilePayload>> ToPayloadsAsync(IReadOnlyCollection<IFormFile>? files)
    {
        var result = new List<AdMarketplaceUploadedFilePayload>();
        if (files == null || files.Count == 0)
        {
            return result;
        }

        foreach (var file in files)
        {
            await using var stream = new MemoryStream();
            await file.CopyToAsync(stream);
            result.Add(new AdMarketplaceUploadedFilePayload
            {
                FileName = file.FileName,
                ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
                Length = file.Length,
                Content = stream.ToArray()
            });
        }

        return result;
    }
}
