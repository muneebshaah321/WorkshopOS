namespace WorkshopOS.Api.Contracts;

public sealed record CreatePackageRequest(
    string? Id,
    string Name,
    decimal TotalPrice,
    decimal? Price,
    string? Description,
    IReadOnlyList<string>? Items);

public sealed record UpdatePackageRequest(
    string Name,
    decimal TotalPrice,
    decimal? Price,
    string? Description,
    IReadOnlyList<string>? Items);

