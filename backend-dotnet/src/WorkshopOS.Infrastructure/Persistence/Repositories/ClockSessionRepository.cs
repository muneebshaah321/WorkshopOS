using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the clock-session repository. The open-session
/// lookup is the read that keeps the "one person, one open shift" rule, and
/// paging sorts open sessions first so the floor view leads with who is
/// working right now.
/// </summary>
internal sealed class ClockSessionRepository : IClockSessionRepository
{
    private readonly ApplicationDbContext _context;

    public ClockSessionRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<ClockSession?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        _context.ClockSessions.FirstOrDefaultAsync(session => session.Id == id, cancellationToken);

    public async Task<ClockSession?> GetOpenByTechnicianAsync(
        string technicianId,
        CancellationToken cancellationToken = default) =>
        await _context.ClockSessions
            // Tracked on purpose: the caller closes the session it finds.
            .Where(session => session.TechnicianId == technicianId && session.Status == ClockSessionStatus.Open)
            .OrderByDescending(session => session.StartedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<(IReadOnlyList<ClockSession> Items, int TotalCount)> GetPagedAsync(
        string? technicianId,
        ClockSessionStatus? status,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.ClockSessions.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(technicianId))
        {
            query = query.Where(session => session.TechnicianId == technicianId);
        }

        if (status.HasValue)
        {
            query = query.Where(session => session.Status == status.Value);
        }

        if (fromUtc.HasValue)
        {
            query = query.Where(session => session.StartedAtUtc >= fromUtc.Value);
        }

        if (toUtc.HasValue)
        {
            query = query.Where(session => session.StartedAtUtc <= toUtc.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(session => session.Status == ClockSessionStatus.Open ? 0 : 1)
            .ThenByDescending(session => session.StartedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public Task<int> CountOpenAsync(CancellationToken cancellationToken = default) =>
        _context.ClockSessions
            .AsNoTracking()
            .CountAsync(session => session.Status == ClockSessionStatus.Open, cancellationToken);

    public async Task<IReadOnlyList<ClockSession>> GetByTechnicianAsync(
        string technicianId,
        string? technicianName,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken = default)
    {
        var query = _context.ClockSessions.AsNoTracking();

        if (string.IsNullOrWhiteSpace(technicianName))
        {
            query = query.Where(session => session.TechnicianId == technicianId);
        }
        else
        {
            query = query.Where(session =>
                session.TechnicianId == technicianId || session.TechnicianName == technicianName);
        }

        if (from.HasValue)
        {
            var fromUtc = from.Value.ToDateTime(TimeOnly.MinValue);
            query = query.Where(session => session.StartedAtUtc >= fromUtc);
        }

        if (to.HasValue)
        {
            var toUtc = to.Value.ToDateTime(TimeOnly.MinValue).AddDays(1);
            query = query.Where(session => session.StartedAtUtc < toUtc);
        }

        return await query
            .OrderByDescending(session => session.StartedAtUtc)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(ClockSession session, CancellationToken cancellationToken = default) =>
        await _context.ClockSessions.AddAsync(session, cancellationToken);

    public void Remove(ClockSession session) => _context.ClockSessions.Remove(session);
}
