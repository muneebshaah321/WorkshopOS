using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class UserRepository : IUserRepository
{
    private readonly ApplicationDbContext _dbContext;

    public UserRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<User?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<User>().FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
    }

    public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email)) return null;
        var norm = email.Trim().ToLowerInvariant();
        return await _dbContext.Set<User>().FirstOrDefaultAsync(u => u.Email == norm, cancellationToken);
    }

    public async Task<IReadOnlyList<User>> GetAllAsync(string? companyId = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<User>().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(u => u.CompanyId == companyId);
        }

        return await query.OrderBy(u => u.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<User> Items, int TotalCount)> GetPagedAsync(
        string? search, string? role, string? status, string? companyId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<User>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            query = query.Where(u => u.CompanyId == companyId);
        }

        if (!string.IsNullOrWhiteSpace(role) && !role.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var r = role.Trim().ToLowerInvariant();
            query = query.Where(u => u.Role == r);
        }

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(u => u.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(u =>
                EF.Functions.Like(u.Name, $"%{term}%") ||
                EF.Functions.Like(u.Email, $"%{term}%") ||
                (u.Phone != null && EF.Functions.Like(u.Phone, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(u => u.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(User user, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<User>().AddAsync(user, cancellationToken);
    }

    public void Remove(User user)
    {
        _dbContext.Set<User>().Remove(user);
    }
}

