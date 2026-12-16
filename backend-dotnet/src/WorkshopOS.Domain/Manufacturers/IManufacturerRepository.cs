namespace WorkshopOS.Domain.Manufacturers;

public interface IManufacturerRepository
{
    Task<Manufacturer?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Manufacturer>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Manufacturer> Items, int TotalCount)> GetPagedAsync(string? search, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<bool> ExistsByNameAsync(string name, string? excludeId = null, CancellationToken cancellationToken = default);
    Task AddAsync(Manufacturer manufacturer, CancellationToken cancellationToken = default);
    void Remove(Manufacturer manufacturer);
}

