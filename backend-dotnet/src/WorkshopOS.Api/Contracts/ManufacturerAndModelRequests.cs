namespace WorkshopOS.Api.Contracts;

public sealed record CreateManufacturerRequest(string? Id, string Name, string? Description);

public sealed record UpdateManufacturerRequest(string Name, string? Description);

public sealed record CreateVehicleModelRequest(string? Id, string ManufacturerId, string Name, string? VinNumber);

public sealed record UpdateVehicleModelRequest(string ManufacturerId, string Name, string? VinNumber);

