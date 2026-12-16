namespace WorkshopOS.Domain.Companies;

public interface ICompanyRepository
{
    Task<Company?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Company>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Company> Items, int TotalCount)> GetPagedAsync(
        string? search, string? plan, string? status, int page, int pageSize, CancellationToken cancellationToken = default);
    Task AddAsync(Company company, CancellationToken cancellationToken = default);
    void Remove(Company company);
}

