using WorkshopOS.Application.Inventory.DTOs;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Inventory.Mappings;

public static class InventoryMappings
{
    /// <summary>
    /// Maps a ledger line. <c>Date</c> is the frontend's field name for when
    /// the goods moved, and <c>Type</c> is the canonical label so a screen can
    /// compare against the strings its legacy history already holds.
    /// </summary>
    public static InventoryMovementDto ToDto(this InventoryMovement movement) => new(
        movement.Id,
        movement.ProductId,
        movement.ProductName,
        movement.Type.ToLabel(),
        movement.Quantity,
        movement.ChangeQuantity,
        movement.PreviousStock,
        movement.NewStock,
        movement.Reason,
        movement.ReferenceId,
        movement.ReferenceType.ToLabel(),
        movement.CreatedBy,
        movement.OccurredAtUtc,
        movement.CreatedAtUtc);

    public static StockReservationDto ToDto(this StockReservation reservation) => new(
        reservation.Id,
        reservation.ProductId,
        reservation.ProductName,
        reservation.Quantity,
        reservation.Status.ToLabel(),
        reservation.IsOpen,
        reservation.ReferenceType.ToLabel(),
        reservation.ReferenceId,
        reservation.ReservedBy,
        reservation.Notes,
        reservation.CreatedAtUtc,
        reservation.ClosedAtUtc);

    /// <summary>Bundles the two halves a stock write always returns together.</summary>
    public static StockMovementResultDto ToResult(this InventoryMovement movement, Product product, string message) =>
        new(movement.ToDto(), product.ToDto(), message);
}
