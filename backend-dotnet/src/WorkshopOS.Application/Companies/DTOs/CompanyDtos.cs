namespace WorkshopOS.Application.Companies.DTOs;

public sealed record CompanySubscriptionDto(
    string Status,
    string Plan,
    DateTime? ExpiresAt,
    int MaxUsers);

public sealed record CompanyDto(
    string Id,
    string? _id,
    string Name,
    string? WorkshopName,
    string? Email,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string Status,
    string Plan,
    int UserCount,
    string? OwnerName,
    string? OwnerEmail,
    CompanySubscriptionDto Subscription,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

