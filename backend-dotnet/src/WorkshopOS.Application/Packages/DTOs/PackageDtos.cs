using WorkshopOS.Application.Products.DTOs;

namespace WorkshopOS.Application.Packages.DTOs;

public sealed record PackageDto(
    string Id,
    string Name,
    decimal TotalPrice,
    decimal Price,
    string? Description,
    IReadOnlyList<string> Items,
    IReadOnlyList<ProductDto> ItemDetails,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

