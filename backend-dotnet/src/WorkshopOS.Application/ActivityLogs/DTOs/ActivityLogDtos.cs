namespace WorkshopOS.Application.ActivityLogs.DTOs;

public sealed record ActivityLogDto(
    string Id,
    string? _id,
    string User,
    string Action,
    string Details,
    string? Ip,
    DateTime CreatedAt);

