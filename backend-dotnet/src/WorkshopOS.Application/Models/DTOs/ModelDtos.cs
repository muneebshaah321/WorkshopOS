namespace WorkshopOS.Application.Models.DTOs;

public sealed record VehicleModelDto(
    string Id,
    string ManufacturerId,
    string? ManufacturerName,
    string Name,
    string? VinNumber,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

