namespace WorkshopOS.Application.Users.DTOs;

public sealed record UserDto(
    string Id,
    string? _id,
    string Name,
    string Email,
    string Role,
    string? Phone,
    string Status,
    string? CompanyId,
    string? CompanyName,
    string? Permissions,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

