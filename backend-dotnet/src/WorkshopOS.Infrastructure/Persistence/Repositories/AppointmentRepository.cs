using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Appointments;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the Appointment repository: paged listing with
/// free-text search (reference, service, problem, notes, client/vehicle/
/// technician names), status/priority/technician/date filters and the stat
/// aggregations behind the Appointments page cards.
/// </summary>
internal sealed class AppointmentRepository : IAppointmentRepository
{
    private readonly ApplicationDbContext _context;

    public AppointmentRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<Appointment?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        _context.Appointments.FirstOrDefaultAsync(appointment => appointment.Id == id, cancellationToken);

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        const string prefix = "APT-";
        var numbers = await _context.Appointments
            .AsNoTracking()
            .Where(appointment => appointment.SequenceNumber.StartsWith(prefix))
            .Select(appointment => appointment.SequenceNumber)
            .ToListAsync(cancellationToken);
        var highest = numbers
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.Appointment)
            .Max();
        return SequenceNumbers.Format(prefix, highest + 1, padding: 3);
    }

    public async Task<(IReadOnlyList<Appointment> Items, int TotalCount)> GetPagedAsync(
        string? search,
        AppointmentStatus? status,
        AppointmentPriority? priority,
        string? technicianId,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Appointments.AsNoTracking();

        if (status.HasValue)
        {
            query = query.Where(appointment => appointment.Status == status.Value);
        }

        if (priority.HasValue)
        {
            query = query.Where(appointment => appointment.Priority == priority.Value);
        }

        if (!string.IsNullOrWhiteSpace(technicianId))
        {
            query = query.Where(appointment => appointment.TechnicianId == technicianId);
        }

        if (fromUtc.HasValue)
        {
            query = query.Where(appointment => appointment.ScheduledAtUtc != null && appointment.ScheduledAtUtc >= fromUtc.Value);
        }

        if (toUtc.HasValue)
        {
            query = query.Where(appointment => appointment.ScheduledAtUtc != null && appointment.ScheduledAtUtc < toUtc.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(appointment =>
                EF.Functions.Like(appointment.SequenceNumber, pattern) ||
                EF.Functions.Like(appointment.Service, pattern) ||
                EF.Functions.Like(appointment.Problem, pattern) ||
                EF.Functions.Like(appointment.ClientName, pattern) ||
                EF.Functions.Like(appointment.VehicleName, pattern) ||
                (appointment.Notes != null && EF.Functions.Like(appointment.Notes, pattern)) ||
                (appointment.TechnicianName != null && EF.Functions.Like(appointment.TechnicianName, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(appointment => appointment.CreatedAtUtc)
            .ThenBy(appointment => appointment.SequenceNumber)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<(IReadOnlyDictionary<AppointmentStatus, int> StatusCounts, int TodayCount)> GetStatsAsync(
        CancellationToken cancellationToken = default)
    {
        var startOfTodayUtc = DateTime.UtcNow.Date;
        var endOfTodayUtc = startOfTodayUtc.AddDays(1);

        var statusCounts = await _context.Appointments
            .AsNoTracking()
            .GroupBy(appointment => appointment.Status)
            .Select(group => new { Status = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        var todayCount = await _context.Appointments
            .AsNoTracking()
            .Where(appointment =>
                appointment.ScheduledAtUtc != null &&
                appointment.ScheduledAtUtc >= startOfTodayUtc &&
                appointment.ScheduledAtUtc < endOfTodayUtc &&
                appointment.Status != AppointmentStatus.Cancelled &&
                appointment.Status != AppointmentStatus.NoShow)
            .CountAsync(cancellationToken);

        return (statusCounts.ToDictionary(row => row.Status, row => row.Count), todayCount);
    }

    public async Task AddAsync(Appointment appointment, CancellationToken cancellationToken = default) =>
        await _context.Appointments.AddAsync(appointment, cancellationToken);

    public void Remove(Appointment appointment) => _context.Appointments.Remove(appointment);
}
