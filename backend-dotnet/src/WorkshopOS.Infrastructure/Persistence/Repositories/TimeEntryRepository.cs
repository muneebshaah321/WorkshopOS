using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the time ledger repository. Beyond paging it owns
/// the two aggregate reads every hours figure comes from: minutes grouped per
/// technician and a single technician's total. Both restrict the sum to
/// working-time actions that a supervisor has not rejected, so clock-in marks
/// and struck-out lines never inflate a technician's logged hours.
/// </summary>
internal sealed class TimeEntryRepository : ITimeEntryRepository
{
    private readonly ApplicationDbContext _context;

    public TimeEntryRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<TimeEntry?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        _context.TimeEntries.FirstOrDefaultAsync(entry => entry.Id == id, cancellationToken);

    public async Task<(IReadOnlyList<TimeEntry> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? technicianId,
        string? jobCardId,
        TimeEntryAction? action,
        TimeEntryStatus? status,
        DateOnly? from,
        DateOnly? to,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.TimeEntries.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(technicianId))
        {
            query = query.Where(entry => entry.EmployeeId == technicianId);
        }

        if (!string.IsNullOrWhiteSpace(jobCardId))
        {
            query = query.Where(entry => entry.JobCardId == jobCardId);
        }

        if (action.HasValue)
        {
            query = query.Where(entry => entry.Action == action.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(entry => entry.Status == status.Value);
        }

        if (from.HasValue)
        {
            query = query.Where(entry => entry.WorkDate >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(entry => entry.WorkDate <= to.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(entry =>
                EF.Functions.Like(entry.EmployeeName, pattern) ||
                EF.Functions.Like(entry.EmployeeId, pattern) ||
                (entry.JobRef != null && EF.Functions.Like(entry.JobRef, pattern)) ||
                (entry.JobCardId != null && EF.Functions.Like(entry.JobCardId, pattern)) ||
                (entry.Notes != null && EF.Functions.Like(entry.Notes, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(entry => entry.WorkDate)
            .ThenByDescending(entry => entry.StartedAtUtc)
            .ThenByDescending(entry => entry.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<IReadOnlyList<TechnicianTimeTotals>> GetTotalsByTechnicianAsync(
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default)
    {
        var rows = await Countable(from, to)
            .GroupBy(entry => new { entry.EmployeeId, entry.EmployeeName })
            .Select(group => new
            {
                group.Key.EmployeeId,
                group.Key.EmployeeName,
                TotalMinutes = group.Sum(entry => entry.DurationMinutes),
                EntryCount = group.Count(),
            })
            .ToListAsync(cancellationToken);

        // The same person can appear under two spellings of their name once
        // legacy rows and new ones sit side by side; the totals must not.
        var merged = new Dictionary<string, TechnicianTimeTotals>(StringComparer.Ordinal);

        foreach (var row in rows)
        {
            if (merged.TryGetValue(row.EmployeeId, out var existing))
            {
                var name = string.IsNullOrWhiteSpace(existing.TechnicianName) ? row.EmployeeName : existing.TechnicianName;
                merged[row.EmployeeId] = existing with
                {
                    TechnicianName = name,
                    TotalMinutes = existing.TotalMinutes + row.TotalMinutes,
                    EntryCount = existing.EntryCount + row.EntryCount,
                };
            }
            else
            {
                merged[row.EmployeeId] = new TechnicianTimeTotals(
                    row.EmployeeId, row.EmployeeName, row.TotalMinutes, row.EntryCount);
            }
        }

        return merged.Values
            .OrderByDescending(total => total.TotalMinutes)
            .ThenBy(total => total.TechnicianName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public async Task<TechnicianTimeTotals> GetTotalsForTechnicianAsync(
        string technicianId,
        string? technicianName,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default)
    {
        var query = Countable(from, to).Where(entry => entry.EmployeeId == technicianId);

        if (!string.IsNullOrWhiteSpace(technicianName))
        {
            query = query.Where(entry => entry.EmployeeId == technicianId || entry.EmployeeName == technicianName);
        }

        var row = await query
            .GroupBy(entry => 1)
            .Select(group => new
            {
                TotalMinutes = group.Sum(entry => entry.DurationMinutes),
                EntryCount = group.Count(),
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? new TechnicianTimeTotals(technicianId, technicianName, 0, 0)
            : new TechnicianTimeTotals(technicianId, technicianName, row.TotalMinutes, row.EntryCount);
    }

    public async Task<int> SumMinutesAsync(
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default) =>
        await Countable(from, to)
            .GroupBy(entry => 1)
            .Select(group => group.Sum(entry => entry.DurationMinutes))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task AddAsync(TimeEntry entry, CancellationToken cancellationToken = default) =>
        await _context.TimeEntries.AddAsync(entry, cancellationToken);

    public async Task AddRangeAsync(IEnumerable<TimeEntry> entries, CancellationToken cancellationToken = default) =>
        await _context.TimeEntries.AddRangeAsync(entries, cancellationToken);

    public void Remove(TimeEntry entry) => _context.TimeEntries.Remove(entry);

    /// <summary>
    /// Ledger rows that carry weight in a report: productive actions only, and
    /// nothing a supervisor has rejected. Rejected rows stay listed so the
    /// timesheet can still show them, but they never count as hours.
    /// </summary>
    private IQueryable<TimeEntry> Countable(DateOnly? from, DateOnly? to)
    {
        var query = _context.TimeEntries.AsNoTracking()
            .Where(entry =>
                entry.Action != TimeEntryAction.ClockIn &&
                entry.Action != TimeEntryAction.ClockOut &&
                entry.Status != TimeEntryStatus.Rejected);

        if (from.HasValue)
        {
            query = query.Where(entry => entry.WorkDate >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(entry => entry.WorkDate <= to.Value);
        }

        return query;
    }
}
