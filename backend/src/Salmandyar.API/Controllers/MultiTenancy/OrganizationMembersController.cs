using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت اعضای سازمان (پرسنل) توسط Super Admin یا مدیر سازمان.</summary>
[Route("api/admin/organizations/{organizationId:int}/members")]
[ApiController]
[Authorize]
public class OrganizationMembersController : ControllerBase
{
    private readonly IOrganizationMemberService _members;

    public OrganizationMembersController(IOrganizationMemberService members)
    {
        _members = members;
    }

    [HttpGet]
    public async Task<ActionResult> GetPaged(int organizationId, [FromQuery] OrganizationMemberQueryFilter filter)
        => Ok(await _members.GetPagedAsync(organizationId, filter));

    [HttpGet("{memberId:int}")]
    public async Task<ActionResult<OrganizationMemberDto>> GetById(int organizationId, int memberId)
    {
        var member = await _members.GetByIdAsync(organizationId, memberId);
        return member == null ? NotFound(new { error = "عضو یافت نشد." }) : Ok(member);
    }

    [HttpPost]
    public async Task<ActionResult<AddOrganizationMemberResultDto>> Add(int organizationId, [FromBody] AddOrganizationMemberDto dto)
        => Ok(await _members.AddAsync(organizationId, dto, CurrentUserId));

    [HttpPut("{memberId:int}")]
    public async Task<ActionResult<OrganizationMemberDto>> Update(int organizationId, int memberId, [FromBody] UpdateOrganizationMemberDto dto)
        => Ok(await _members.UpdateAsync(organizationId, memberId, dto, CurrentUserId));

    [HttpDelete("{memberId:int}")]
    public async Task<IActionResult> Remove(int organizationId, int memberId)
    {
        await _members.RemoveAsync(organizationId, memberId, CurrentUserId);
        return NoContent();
    }

    [HttpPatch("{memberId:int}/status")]
    public async Task<ActionResult<OrganizationMemberDto>> SetStatus(int organizationId, int memberId, [FromBody] UpdateMemberStatusDto dto)
        => Ok(await _members.SetStatusAsync(organizationId, memberId, dto.IsActive, CurrentUserId));

    [HttpGet("invitations")]
    public async Task<ActionResult> GetInvitations(int organizationId, [FromQuery] OrganizationInvitationQueryFilter filter)
        => Ok(await _members.GetInvitationsAsync(organizationId, filter));

    [HttpPost("invitations")]
    public async Task<ActionResult<OrganizationInvitationDto>> CreateInvitation(int organizationId, [FromBody] AddOrganizationMemberDto dto)
        => Ok(await _members.CreateInvitationAsync(organizationId, dto, CurrentUserId));

    [HttpDelete("invitations/{invitationId:int}")]
    public async Task<IActionResult> RevokeInvitation(int organizationId, int invitationId)
    {
        await _members.RevokeInvitationAsync(organizationId, invitationId, CurrentUserId);
        return NoContent();
    }

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}
