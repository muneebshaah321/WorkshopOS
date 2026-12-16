using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Companies;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class CompanyRepository : ICompanyRepository
{
    private readonly ApplicationDbContext _dbContext;

    public CompanyRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Company?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Company>().FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Company>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Company>().AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(c =>
                EF.Functions.Like(c.Name, $"%{term}%") ||
                (c.WorkshopName != null && EF.Functions.Like(c.WorkshopName, $"%{term}%")) ||
                (c.Email != null && EF.Functions.Like(c.Email, $"%{term}%")));
        }

        return await query.OrderBy(c => c.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<Company> Items, int TotalCount)> GetPagedAsync(
        string? search, string? plan, string? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Company>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(plan) && !plan.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var p = plan.Trim();
            query = query.Where(c => c.Plan == p);
        }

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(c => c.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(c =>
                EF.Functions.Like(c.Name, $"%{term}%") ||
                (c.WorkshopName != null && EF.Functions.Like(c.WorkshopName, $"%{term}%")) ||
                (c.Email != null && EF.Functions.Like(c.Email, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(c => c.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(Company company, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Company>().AddAsync(company, cancellationToken);
    }

    public void Remove(Company company)
    {
        _dbContext.Set<Company>().Remove(company);
    }
}

