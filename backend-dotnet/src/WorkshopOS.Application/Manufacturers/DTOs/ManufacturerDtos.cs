namespace WorkshopOS.Application.Manufacturers.DTOs;

public sealed record ManufacturerDto(
    string Id,
    string Name,
    string? Description,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

