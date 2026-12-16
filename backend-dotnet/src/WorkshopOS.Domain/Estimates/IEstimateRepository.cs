using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Estimates;

/// <summary>
/// Repository contract for the Estimate aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface IEstimateRepository
{
    /// <summary>Loads one estimate by id.</summary>
    Task<Estimate?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Computes the next free estimate number for the current year
    /// (e.g. "EST-2026-0048"). Derived from the highest existing suffix rather
    /// than the row count, so deletions can never produce duplicates; the
    /// unique index stays as the concurrency backstop.
    /// </summary>
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of estimates, optionally filtered by free-text search
    /// (number, client/vehicle names, notes), status and client/vehicle
    /// identity.
    /// </summary>
    Task<(IReadOnlyList<Estimate> Items, int TotalCount)> GetPagedAsync(
        string? search,
        EstimateStatus? status,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>Finds the estimate generated from a given inspection, if any.</summary>
    Task<Estimate?> GetByInspectionIdAsync(Guid inspectionId, CancellationToken cancellationToken = default);

    /// <summary>All estimates (workshop-scale datasets feed the stats card).</summary>
    Task<IReadOnlyList<Estimate>> GetAllAsync(CancellationToken cancellationToken = default);

    /// <summary>Appends a new estimate to the repository.</summary>
    Task AddAsync(Estimate estimate, CancellationToken cancellationToken = default);

    /// <summary>Removes an estimate.</summary>
    void Remove(Estimate estimate);
}
