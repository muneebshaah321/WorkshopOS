using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Technicians;

/// <summary>
/// Repository contract for the Technician aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface ITechnicianRepository
{
    /// <summary>Loads one technician by its business key ("emp_1", "item_…").</summary>
    Task<Technician?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of technicians, optionally narrowed by free-text search
    /// (name, designation, speciality, phone, e-mail) and by the active /
    /// inactive filter the list page offers.
    /// </summary>
    Task<(IReadOnlyList<Technician> Items, int TotalCount)> GetPagedAsync(
        string? search,
        TechnicianStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Counts behind the Technicians stat cards: total staff, how many are
    /// active and how many are hourly-paid.
    /// </summary>
    Task<(int Total, int Active, int HourlyPaid)> GetStatsAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Loads a known set of technicians at once — used by reports and by the
    /// timesheet summary, which need names and rates for ids they already
    /// hold rather than another full table scan.
    /// </summary>
    Task<IReadOnlyList<Technician>> GetByIdsAsync(
        IReadOnlyCollection<string> ids,
        CancellationToken cancellationToken = default);

    /// <summary>Appends a new technician. The key is assigned in code, never generated.</summary>
    Task AddAsync(Technician technician, CancellationToken cancellationToken = default);

    /// <summary>Removes a technician.</summary>
    void Remove(Technician technician);
}
