using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.ActivityLogs;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class ActivityLogRepository : IActivityLogRepository
{
    private readonly ApplicationDbContext _dbContext;

    public ActivityLogRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<ActivityLog>> GetRecentAsync(int count = 50, CancellationToken cancellationToken = default)
    {
        return await _dbContext.Set<ActivityLog>()
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAtUtc)
            .Take(count)
            .ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<ActivityLog> Items, int TotalCount)> GetPagedAsync(
        string? search, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<ActivityLog>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(a =>
                EF.Functions.Like(a.User, $"%{term}%") ||
                EF.Functions.Like(a.Action, $"%{term}%") ||
                EF.Functions.Like(a.Details, $"%{term}%"));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(a => a.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(ActivityLog log, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<ActivityLog>().AddAsync(log, cancellationToken);
    }
}

