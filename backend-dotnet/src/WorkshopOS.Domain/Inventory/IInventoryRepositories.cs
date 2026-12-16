using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inventory;

/// <summary>
/// Repository contract for the inventory ledger. Every method is either a
/// single write or a paged read, because the ledger grows for the life of the
/// workshop and nothing may scan it to answer one question. There is no
/// update and no delete: the lines are the audit trail, and corrections are
/// new lines.
/// </summary>
public interface IInventoryMovementRepository
{
    /// <summary>Loads one ledger line by its key.</summary>
    Task<InventoryMovement?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// One page of the ledger, narrowed by free-text search (product name,
    /// product key, reason, reference), product, direction, reference kind and
    /// the date range the movements tab picks. Newest first.
    /// </summary>
    Task<(IReadOnlyList<InventoryMovement> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? productId,
        MovementType? type,
        MovementReferenceType? referenceType,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task AddAsync(InventoryMovement movement, CancellationToken cancellationToken = default);

    /// <summary>
    /// Stages a whole request's lines together. A multi-part issue is one
    /// transaction or none, so this is the only way a batch reaches the table.
    /// </summary>
    Task AddRangeAsync(IEnumerable<InventoryMovement> movements, CancellationToken cancellationToken = default);
}

/// <summary>Repository contract for stock reservations (<see cref="StockReservation"/>).</summary>
public interface IStockReservationRepository
{
    /// <summary>Loads one reservation by its key.</summary>
    Task<StockReservation?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// One page of reservations, newest first, with open lines surfacing first
    /// so "who is holding my stock" leads with what still counts.
    /// </summary>
    Task<(IReadOnlyList<StockReservation> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? productId,
        ReservationStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Open reservations of a set of products. The availability maths for a
    /// multi-line issue reads this once instead of once per line.
    /// </summary>
    Task<IReadOnlyList<StockReservation>> GetOpenForProductsAsync(
        IReadOnlyCollection<string> productIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Open reservations belonging to one document — what consuming them on a
    /// job card, or releasing them when that document is cancelled, acts on.
    /// </summary>
    Task<IReadOnlyList<StockReservation>> GetOpenForReferenceAsync(
        string referenceType,
        string referenceId,
        CancellationToken cancellationToken = default);

    /// <summary>How many open reservations a product has, for the delete guard's wording.</summary>
    Task<int> CountOpenForProductAsync(string productId, CancellationToken cancellationToken = default);

    Task AddAsync(StockReservation reservation, CancellationToken cancellationToken = default);
}
