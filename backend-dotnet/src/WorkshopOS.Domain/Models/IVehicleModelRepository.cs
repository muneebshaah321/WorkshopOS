namespace WorkshopOS.Domain.Models;

public interface IVehicleModelRepository
{
    Task<VehicleModel?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<VehicleModel>> GetAllAsync(string? search = null, string? manufacturerId = null, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<VehicleModel> Items, int TotalCount)> GetPagedAsync(string? search, string? manufacturerId, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<bool> ExistsByNameAsync(string name, string manufacturerId, string? excludeId = null, CancellationToken cancellationToken = default);
    Task AddAsync(VehicleModel model, CancellationToken cancellationToken = default);
    void Remove(VehicleModel model);
}

