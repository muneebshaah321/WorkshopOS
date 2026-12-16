namespace WorkshopOS.Application.Inventory.DTOs;

/// <summary>
/// One line of the inventory ledger. <see cref="Quantity"/> is the magnitude
/// as posted (always positive, the shape the legacy history uses) and
/// <see cref="ChangeQuantity"/> carries the sign, so a table can print "+8"
/// without re-deriving the direction. Previous/new travel with every line:
/// they are what makes the running balance provable.
/// </summary>
public sealed record InventoryMovementDto(
    string Id,
    string ProductId,
    string ProductName,
    string Type,
    decimal Quantity,
    decimal ChangeQuantity,
    decimal PreviousStock,
    decimal NewStock,
    string? Reason,
    string? ReferenceId,
    string? ReferenceType,
    string? CreatedBy,
    DateTime Date,
    DateTime CreatedAt);

/// <summary>
/// What a single stock write returns: the line that was posted and the
/// product's new figures, so the calling screen can repaint its row without a
/// second request.
/// </summary>
public sealed record StockMovementResultDto(
    InventoryMovementDto Movement,
    Products.DTOs.ProductDto Product,
    string Message);

/// <summary>
/// A reservation: units promised to a document. Physical stock is unchanged —
/// the difference between <c>stockQuantity</c> and <c>availableQuantity</c> on
/// the product is what this row holds.
/// </summary>
public sealed record StockReservationDto(
    string Id,
    string ProductId,
    string ProductName,
    decimal Quantity,
    string Status,
    bool IsOpen,
    string? ReferenceType,
    string? ReferenceId,
    string? ReservedBy,
    string? Notes,
    DateTime CreatedAt,
    DateTime? ClosedAt);

/// <summary>
/// Outcome of a multi-line issue (a job card taking its parts). The lines are
/// all-or-nothing, so the response hands back every movement posted and every
/// product whose balance changed, plus the reservations released on the way.
/// </summary>
public sealed record ConsumeStockResultDto(
    IReadOnlyList<InventoryMovementDto> Movements,
    IReadOnlyList<Products.DTOs.ProductDto> Products,
    IReadOnlyList<StockReservationDto> ReleasedReservations,
    int LineCount,
    decimal TotalUnits,
    string Message);
