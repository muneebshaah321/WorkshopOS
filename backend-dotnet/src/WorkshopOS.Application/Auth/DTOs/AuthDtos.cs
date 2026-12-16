namespace WorkshopOS.Application.Auth.DTOs;

public sealed record CompanySummaryDto(
    string Id,
    string? _id,
    string Name,
    string? WorkshopName,
    string Status,
    string Plan);

public sealed record UserSummaryDto(
    string Id,
    string? _id,
    string Name,
    string Email,
    string Role,
    string? Phone,
    string Status,
    string? CompanyId,
    string? CompanyName,
    CompanySummaryDto? Company,
    string? PermissionsJson);

public sealed record AccessSummaryDto(
    string AccessType,
    bool IsValid,
    DateTime? ExpiresAt);

public sealed record AuthResponseDto(
    string Token,
    UserSummaryDto User,
    UserSummaryDto Admin,
    AccessSummaryDto Access,
    string? Message = null);

public sealed record VerificationResponseDto(
    string VerificationToken,
    string Message);

