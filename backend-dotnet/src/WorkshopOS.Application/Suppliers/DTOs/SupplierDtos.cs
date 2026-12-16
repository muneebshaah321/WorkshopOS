namespace WorkshopOS.Application.Suppliers.DTOs;

public sealed record SupplierDto(
    string Id,
    string Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Address,
    string? Notes,
    decimal OutstandingAmount,
    bool IsDemo,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

