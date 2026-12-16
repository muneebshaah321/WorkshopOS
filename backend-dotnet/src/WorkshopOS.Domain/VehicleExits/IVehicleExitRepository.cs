namespace WorkshopOS.Domain.VehicleExits;

public interface IVehicleExitRepository
{
    Task<VehicleExit?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<VehicleExit?> GetByGatePassNumberAsync(string gatePassNumber, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<VehicleExit> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<string> NextGatePassNumberAsync(CancellationToken cancellationToken = default);
    Task AddAsync(VehicleExit vehicleExit, CancellationToken cancellationToken = default);
    void Remove(VehicleExit vehicleExit);
}

