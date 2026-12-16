using WorkshopOS.Application.Purchases.DTOs;
using WorkshopOS.Domain.Purchases;

namespace WorkshopOS.Application.Purchases.Mappings;

public static class PurchaseOrderMappings
{
    public static PurchaseOrderDto ToDto(this PurchaseOrder po)
    {
        var lines = po.Lines.Select(l => new PurchaseOrderLineDto(
            l.Id, l.ProductId, l.Name, l.Quantity, l.ReceivedQuantity, l.UnitCost, l.Total)).ToList();

        return new PurchaseOrderDto(
            po.Id,
            po.SequenceNumber,
            po.SequenceNumber,
            po.SupplierId,
            po.SupplierName,
            po.Subtotal,
            po.TaxAmount,
            po.Total,
            po.Status,
            po.OrderedAt,
            po.OrderedAt,
            po.ReceivedAt,
            po.ReceivedAt,
            po.Notes,
            po.IsDemo,
            lines,
            lines,
            po.CreatedAtUtc,
            po.UpdatedAtUtc);
    }
}

