using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Inventory.Workflow;

/// <summary>
/// One request to move stock. The shape is deliberately the same as the
/// legacy movement record so an adapter can map it field for field.
/// </summary>
/// <param name="ProductId">Which catalogue entry the units belong to.</param>
/// <param name="Type">Direction, in any of the frontend's spellings ("in", "STOCK_IN", "out", "adjustment").</param>
/// <param name="Quantity">Units for stock-in / stock-out. Ignored when <paramref name="countedQuantity"/> is set.</param>
/// <param name="CountedQuantity">Physical-count figure for an adjustment: the balance becomes this.</param>
/// <param name="Delta">Signed correction for an adjustment when the count is expressed as a change.</param>
/// <param name="Reason">Why, as the ledger prints it.</param>
/// <param name="ReferenceId">Document that caused the move (WO-2026-0099, PO-2026-0014, a job card key).</param>
/// <param name="ReferenceType">Kind of document — drives reservation release on completion.</param>
/// <param name="CreatedBy">Who posted it.</param>
/// <param name="Date">When the goods moved; defaults to now.</param>
/// <param name="ExpectedPreviousStock">Balance the caller read. When the shelf has moved on in the meantime the whole request is refused rather than guessed at.</param>
public sealed record StockMovementRequest(
    string ProductId,
    string Type,
    decimal? Quantity = null,
    decimal? CountedQuantity = null,
    decimal? Delta = null,
    string? Reason = null,
    string? ReferenceId = null,
    string? ReferenceType = null,
    string? CreatedBy = null,
    DateTime? Date = null,
    decimal? ExpectedPreviousStock = null);

/// <summary>
/// The single door to the stock balance. Anything in the workshop that changes
/// what is on a shelf — the inventory screen, a purchase order being
/// received, a job card consuming parts, a stock count, a cancelled sale —
/// posts a line here rather than writing <c>stockQuantity</c> itself.
///
/// That is what keeps the two halves of the module true: every balance on the
/// product row has ledger lines behind it, every ledger line reconciles with
/// the balance it produced. The service enforces all of it in one place:
/// a movement may not start from a balance the shelf no longer holds, may not
/// take a balance below zero, may not touch a service, and may not be edited
/// afterwards.
///
/// Nothing here saves. Callers stage their own changes and commit once, which
/// is what makes a multi-part issue from a job card atomic: either every line
/// and every new balance land, or none of them do.
/// </summary>
public interface IStockLedger
{
    /// <summary>
    /// Posts a single movement and updates the product's balance. Throws when
    /// the product is unknown, is not a stocked item, would go negative, or
    /// the balance moved since the caller read it.
    /// </summary>
    Task<StockMovementOutcome> PostAsync(StockMovementRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Posts several movements for one document as a unit: a job card taking
    /// its parts, a purchase order being received line by line. Any line that
    /// would leave a balance below zero rejects the whole call, and each line
    /// releases the document's reservation for that product.
    /// </summary>
    Task<IReadOnlyList<StockMovementOutcome>> PostRangeAsync(
        IReadOnlyCollection<StockMovementRequest> requests,
        CancellationToken cancellationToken);

    /// <summary>
    /// Promises units to a document without moving them. Returns the product
    /// with its new available figure.
    /// </summary>
    Task<(Product Product, StockReservation Reservation)> ReserveAsync(
        string productId,
        decimal quantity,
        string? referenceType,
        string? referenceId,
        string? reservedBy,
        string? notes,
        CancellationToken cancellationToken);

    /// <summary>
    /// Gives the units of every open reservation of one document back to the
    /// available pool (or marks them consumed). Called when the referencing
    /// document is completed or cancelled, so a finished job card stops
    /// blocking the shelf. Returns the reservations it closed.
    /// </summary>
    Task<IReadOnlyList<StockReservation>> ReleaseForReferenceAsync(
        string referenceType,
        string referenceId,
        string? outcome,
        CancellationToken cancellationToken);
}

/// <summary>A posted movement together with the product line it updated.</summary>
public sealed record StockMovementOutcome(InventoryMovement Movement, Product Product);
