namespace WorkshopOS.Domain.Suppliers;

public interface ISupplierRepository
{
    Task<Supplier?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Supplier>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Supplier> Items, int TotalCount)> GetPagedAsync(string? search, int page, int pageSize, CancellationToken cancellationToken = default);
    Task AddAsync(Supplier supplier, CancellationToken cancellationToken = default);
    void Remove(Supplier supplier);
}

