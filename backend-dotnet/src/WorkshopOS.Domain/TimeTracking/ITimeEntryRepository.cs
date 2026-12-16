using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>Hours one technician has logged in a period (timesheet and workload cards).</summary>
public sealed record TechnicianTimeTotals(
    string TechnicianId,
    string? TechnicianName,
    int TotalMinutes,
    int EntryCount);

/// <summary>Repository contract for the time ledger (<see cref="TimeEntry"/>).</summary>
public interface ITimeEntryRepository
{
    /// <summary>Loads one ledger line by its key.</summary>
    Task<TimeEntry?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// One page of the ledger, filtered by free-text search (technician, job
    /// reference, notes), technician, job card, action, review status and the
    /// working-date range the timesheet header offers.
    /// </summary>
    Task<(IReadOnlyList<TimeEntry> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? technicianId,
        string? jobCardId,
        TimeEntryAction? action,
        TimeEntryStatus? status,
        DateOnly? from,
        DateOnly? to,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Minutes per technician over a period (unbounded when the range is
    /// null). Powers the Technicians "Hours logged" column and the reports.
    /// </summary>
    Task<IReadOnlyList<TechnicianTimeTotals>> GetTotalsByTechnicianAsync(
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Hours for one technician, matched on either spelling of the person:
    /// the key new rows write or the display name legacy rows left behind.
    /// </summary>
    Task<TechnicianTimeTotals> GetTotalsForTechnicianAsync(
        string technicianId,
        string? technicianName,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default);

    /// <summary>Total minutes over the whole ledger (or a period) for the stat cards.</summary>
    Task<int> SumMinutesAsync(DateOnly? from, DateOnly? to, CancellationToken cancellationToken = default);

    Task AddAsync(TimeEntry entry, CancellationToken cancellationToken = default);

    Task AddRangeAsync(IEnumerable<TimeEntry> entries, CancellationToken cancellationToken = default);

    void Remove(TimeEntry entry);
}
