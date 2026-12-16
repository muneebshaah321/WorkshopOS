using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>Repository contract for attendance sessions (<see cref="ClockSession"/>).</summary>
public interface IClockSessionRepository
{
    /// <summary>Loads one session by its key.</summary>
    Task<ClockSession?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// The technician's currently open session, if any. This is the single
    /// source of truth behind "one open session per person".
    /// </summary>
    Task<ClockSession?> GetOpenByTechnicianAsync(string technicianId, CancellationToken cancellationToken = default);

    /// <summary>
    /// One page of sessions, filtered by technician, state and the started-at
    /// range. Open sessions always sort first so the floor view leads with
    /// whoever is working now.
    /// </summary>
    Task<(IReadOnlyList<ClockSession> Items, int TotalCount)> GetPagedAsync(
        string? technicianId,
        ClockSessionStatus? status,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>How many sessions are open right now (the "on the floor" counter).</summary>
    Task<int> CountOpenAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Sessions of one technician in a period, matched on the key or on the
    /// display name legacy rows used. Used for overtime and utilisation.
    /// </summary>
    Task<IReadOnlyList<ClockSession>> GetByTechnicianAsync(
        string technicianId,
        string? technicianName,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default);

    Task AddAsync(ClockSession session, CancellationToken cancellationToken = default);

    void Remove(ClockSession session);
}
