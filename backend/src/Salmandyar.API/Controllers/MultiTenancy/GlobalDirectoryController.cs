using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>نمای سراسری بیماران و پرسنل تمام سازمان‌ها (فقط Super Admin).</summary>
[Route("api/admin/global")]
[ApiController]
[Authorize]
public class GlobalDirectoryController : ControllerBase
{
    private readonly IGlobalDirectoryService _directory;

    public GlobalDirectoryController(IGlobalDirectoryService directory)
    {
        _directory = directory;
    }

    [HttpGet("patients")]
    public async Task<ActionResult> GetPatients([FromQuery] GlobalPatientQueryFilter filter)
        => Ok(await _directory.GetPatientsAsync(filter));

    [HttpGet("patients/{careRecipientId:int}")]
    public async Task<ActionResult<GlobalPatientDetailDto>> GetPatient(int careRecipientId)
    {
        var patient = await _directory.GetPatientAsync(careRecipientId);
        return patient == null ? NotFound(new { error = "بیمار یافت نشد." }) : Ok(patient);
    }

    [HttpGet("employees")]
    public async Task<ActionResult> GetEmployees([FromQuery] GlobalEmployeeQueryFilter filter)
        => Ok(await _directory.GetEmployeesAsync(filter));

    [HttpGet("employees/{userId}")]
    public async Task<ActionResult<GlobalEmployeeListItemDto>> GetEmployee(string userId)
    {
        var employee = await _directory.GetEmployeeAsync(userId);
        return employee == null ? NotFound(new { error = "پرسنل یافت نشد." }) : Ok(employee);
    }
}
