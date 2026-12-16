namespace WorkshopOS.Domain.ActivityLogs;

public interface IActivityLogRepository
{
    Task<IReadOnlyList<ActivityLog>> GetRecentAsync(int count = 50, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<ActivityLog> Items, int TotalCount)> GetPagedAsync(
        string? search, int page, int pageSize, CancellationToken cancellationToken = default);
    Task AddAsync(ActivityLog log, CancellationToken cancellationToken = default);
}

