using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Appointments;

/// <summary>
/// Repository contract for the Appointment aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface IAppointmentRepository
{
    /// <summary>Loads one appointment by id.</summary>
    Task<Appointment?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Computes the next free appointment reference (e.g. "APT-008"). Derived
    /// from the highest existing suffix rather than the row count, so
    /// deletions can never produce duplicates; the unique index stays as the
    /// concurrency backstop.
    /// </summary>
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of appointments, optionally filtered by free-text
    /// search (reference, service, problem, notes, client/vehicle/technician
    /// names), status, priority, technician and scheduled date range.
    /// </summary>
    Task<(IReadOnlyList<Appointment> Items, int TotalCount)> GetPagedAsync(
        string? search,
        AppointmentStatus? status,
        AppointmentPriority? priority,
        string? technicianId,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Aggregate counts for the UI's stat cards: the number of appointments
    /// scheduled for today (excluding cancelled / no-show) plus a count per
    /// status.
    /// </summary>
    Task<(IReadOnlyDictionary<AppointmentStatus, int> StatusCounts, int TodayCount)> GetStatsAsync(
        CancellationToken cancellationToken = default);

    /// <summary>Appends a new appointment to the repository.</summary>
    Task AddAsync(Appointment appointment, CancellationToken cancellationToken = default);

    /// <summary>Removes an appointment.</summary>
    void Remove(Appointment appointment);
}
