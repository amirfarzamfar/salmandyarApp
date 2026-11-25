using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

[Authorize]
[ApiController]
[Route("api/service-notification-templates")]
public class ServiceNotificationTemplatesController : ControllerBase
{
    private readonly IServiceNotificationTemplateService _service;

    public ServiceNotificationTemplatesController(IServiceNotificationTemplateService service)
    {
        _service = service;
    }

    private string? CurrentUserId => User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    private bool HasPermission(string permission)
    {
        return User.HasClaim(Permissions.ClaimType, permission) ||
               User.IsInRole(Roles.SuperAdmin) ||
               User.IsInRole(Roles.Admin) ||
               User.IsInRole(Roles.OrganizationOwner) ||
               User.IsInRole(Roles.OrganizationAdmin);
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<ServiceNotificationTemplateDto>), 200)]
    public async Task<ActionResult<List<ServiceNotificationTemplateDto>>> GetAll(
        [FromQuery] bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var templates = await _service.GetAllAsync(isActive, cancellationToken);
        return Ok(templates);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ServiceNotificationTemplateDto), 200)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<ServiceNotificationTemplateDto>> GetById(
        int id,
        CancellationToken cancellationToken = default)
    {
        var template = await _service.GetByIdAsync(id, cancellationToken);
        if (template == null) return NotFound();
        return Ok(template);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ServiceNotificationTemplateDto), 201)]
    public async Task<ActionResult<ServiceNotificationTemplateDto>> Create(
        [FromBody] CreateServiceNotificationTemplateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!HasPermission(Permissions.Services.PatientServicesCreate))
            return Forbid();

        var template = await _service.CreateAsync(dto, CurrentUserId, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = template.Id }, template);
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ServiceNotificationTemplateDto), 200)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<ServiceNotificationTemplateDto>> Update(
        int id,
        [FromBody] UpdateServiceNotificationTemplateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!HasPermission(Permissions.Services.PatientServicesEdit))
            return Forbid();

        var template = await _service.UpdateAsync(id, dto, cancellationToken);
        return Ok(template);
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(204)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken = default)
    {
        if (!HasPermission(Permissions.Services.PatientServicesDelete))
            return Forbid();

        await _service.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
