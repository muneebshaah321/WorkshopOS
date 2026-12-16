namespace WorkshopOS.Domain.Packages;

public interface IPackageRepository
{
    Task<Package?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Package>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Package> Items, int TotalCount)> GetPagedAsync(string? search, int page, int pageSize, CancellationToken cancellationToken = default);
    Task AddAsync(Package package, CancellationToken cancellationToken = default);
    void Remove(Package package);
}

