using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inspections;

/// <summary>
/// Repository contract for the Inspection aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface IInspectionRepository
{
    /// <summary>Loads one inspection by id.</summary>
    Task<Inspection?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Computes the next free inspection reference (e.g. "INS-006"). Derived
    /// from the highest existing suffix rather than the row count, so
    /// deletions can never produce duplicates; the unique index stays as the
    /// concurrency backstop.
    /// </summary>
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of inspections, optionally filtered by free-text
    /// search (reference, client/vehicle names, notes, recommendations),
    /// overall status and client/vehicle identity.
    /// </summary>
    Task<(IReadOnlyList<Inspection> Items, int TotalCount)> GetPagedAsync(
        string? search,
        InspectionOverallStatus? overall,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>Appends a new inspection to the repository.</summary>
    Task AddAsync(Inspection inspection, CancellationToken cancellationToken = default);

    /// <summary>Removes an inspection.</summary>
    void Remove(Inspection inspection);
}
