using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Purchases;

public sealed class PurchaseOrderLine
{
    public string Id { get; private set; } = default!;
    public string ProductId { get; private set; } = default!;
    public string Name { get; private set; } = default!;
    public decimal Quantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public decimal UnitCost { get; private set; }
    public decimal Total { get; private set; }

    private PurchaseOrderLine() { }

    public PurchaseOrderLine(
        string? id,
        string productId,
        string name,
        decimal quantity,
        decimal receivedQuantity,
        decimal unitCost)
    {
        Id = RecordIds.Normalize(id);
        ProductId = Guard.NotNullOrWhiteSpace(productId, "Product", 64);
        Name = Guard.NotNullOrWhiteSpace(name, "Item name", 200);
        Quantity = Math.Max(0.01m, quantity);
        ReceivedQuantity = Math.Max(0, receivedQuantity);
        UnitCost = Math.Max(0, unitCost);
        Total = Math.Round(Quantity * UnitCost, 2);
    }

    public void MarkReceived(decimal quantity)
    {
        ReceivedQuantity = Math.Max(Quantity, quantity);
    }
}

public class PurchaseOrder : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int SequenceNumberMaxLength = 40;
    public const int SupplierIdMaxLength = 64;
    public const int StatusMaxLength = 40;
    public const int NotesMaxLength = 1000;

    private readonly List<PurchaseOrderLine> _lines = new();

    public string SequenceNumber { get; private set; } = default!;
    public string SupplierId { get; private set; } = default!;
    public string? SupplierName { get; private set; }
    public decimal Subtotal { get; private set; }
    public decimal TaxAmount { get; private set; }
    public decimal Total { get; private set; }
    public string Status { get; private set; } = "Draft";
    public DateTime? OrderedAt { get; private set; }
    public DateTime? ReceivedAt { get; private set; }
    public string? Notes { get; private set; }
    public bool IsDemo { get; private set; }

    public IReadOnlyList<PurchaseOrderLine> Lines => _lines.AsReadOnly();

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private List<PurchaseOrderLine> PersistedLines
    {
        get => _lines;
        set
        {
            _lines.Clear();
            if (value is not null)
                _lines.AddRange(value);
        }
    }

    private PurchaseOrder() { }

    public PurchaseOrder(
        string? id,
        string sequenceNumber,
        string supplierId,
        string? supplierName,
        IEnumerable<PurchaseOrderLine>? lines,
        decimal? taxAmount,
        string? status,
        DateTime? orderedAt,
        string? notes,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Purchase order id cannot exceed {IdMaxLength} characters.");
        SequenceNumber = Guard.NotNullOrWhiteSpace(sequenceNumber, "PO number", SequenceNumberMaxLength);
        SupplierId = Guard.NotNullOrWhiteSpace(supplierId, "Supplier", SupplierIdMaxLength);
        SupplierName = supplierName;
        Status = string.IsNullOrWhiteSpace(status) ? "Draft" : status.Trim();
        OrderedAt = orderedAt ?? DateTime.UtcNow;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsDemo = isDemo;

        if (lines is not null)
            _lines.AddRange(lines);

        Subtotal = _lines.Sum(l => l.Total);
        TaxAmount = Math.Max(0, taxAmount ?? 0);
        Total = Math.Round(Subtotal + TaxAmount, 2);

        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(
        string supplierId,
        string? supplierName,
        IEnumerable<PurchaseOrderLine>? lines,
        decimal? taxAmount,
        string? status,
        DateTime? orderedAt,
        string? notes,
        bool isDemo)
    {
        SupplierId = Guard.NotNullOrWhiteSpace(supplierId, "Supplier", SupplierIdMaxLength);
        SupplierName = supplierName;
        if (!string.IsNullOrWhiteSpace(status))
            Status = status.Trim();
        if (orderedAt.HasValue)
            OrderedAt = orderedAt.Value;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsDemo = isDemo;

        _lines.Clear();
        if (lines is not null)
            _lines.AddRange(lines);

        Subtotal = _lines.Sum(l => l.Total);
        TaxAmount = Math.Max(0, taxAmount ?? 0);
        Total = Math.Round(Subtotal + TaxAmount, 2);

        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkReceived(DateTime? when = null)
    {
        Status = "Received";
        ReceivedAt = when ?? DateTime.UtcNow;
        foreach (var line in _lines)
        {
            line.MarkReceived(line.Quantity);
        }
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

