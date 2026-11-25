namespace Salmandyar.Application.Services.Authentication.Dtos;

public record AuthenticationResponse(
    string Id,
    string FirstName,
    string LastName,
    string Email,
    string PhoneNumber,
    string Role,
    string Token,
    int? OrganizationId = null,
    string? OrganizationName = null,
    string? OrganizationSlug = null,
    string? OrganizationRole = null
);
