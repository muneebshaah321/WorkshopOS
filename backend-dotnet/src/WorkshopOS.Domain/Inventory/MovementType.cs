using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inventory;

/// <summary>
/// Direction of one ledger line. The canonical stored labels are the ones the
/// frontend seeds its history with (<c>STOCK_IN</c>, <c>STOCK_OUT</c>,
/// <c>ADJUSTMENT</c>), while the inline Stock In / Stock Out / Adjust panel
/// posts its own mode buttons as <c>in</c>, <c>out</c> and <c>adjustment</c>.
/// Both spellings normalise to the same line, so a legacy import and a click
/// in the new UI agree about what happened.
/// </summary>
public enum MovementType
{
    StockIn = 0,
    StockOut = 1,
    Adjustment = 2,
}

public static class MovementTypeMapper
{
    public const string StockInLabel = "STOCK_IN";
    public const string StockOutLabel = "STOCK_OUT";
    public const string AdjustmentLabel = "ADJUSTMENT";

    private static readonly Dictionary<string, MovementType> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        [StockInLabel] = MovementType.StockIn,
        [StockOutLabel] = MovementType.StockOut,
        [AdjustmentLabel] = MovementType.Adjustment,
        // The panel's mode buttons and the older screens.
        ["in"] = MovementType.StockIn,
        ["stock_in"] = MovementType.StockIn,
        ["stockin"] = MovementType.StockIn,
        ["receive"] = MovementType.StockIn,
        ["out"] = MovementType.StockOut,
        ["stock_out"] = MovementType.StockOut,
        ["stockout"] = MovementType.StockOut,
        ["issue"] = MovementType.StockOut,
        ["consume"] = MovementType.StockOut,
        ["adjustment"] = MovementType.Adjustment,
        ["adjust"] = MovementType.Adjustment,
        ["count"] = MovementType.Adjustment,
        ["correction"] = MovementType.Adjustment,
    };

    public static string ToLabel(this MovementType type) => type switch
    {
        MovementType.StockOut => StockOutLabel,
        MovementType.Adjustment => AdjustmentLabel,
        _ => StockInLabel,
    };

    public static bool TryFromLabel(string? label, out MovementType type)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            type = parsed;
            return true;
        }

        type = MovementType.StockIn;
        return false;
    }

    /// <summary>
    /// Parses a movement direction where a misspelling must not quietly become
    /// a stock-in: an unknown label throws with the accepted list.
    /// </summary>
    public static MovementType ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var type),
            $"Movement type must be one of: {StockInLabel}, {StockOutLabel}, {AdjustmentLabel} (in, out and adjustment are also accepted).");

        return type;
    }
}

/// <summary>
/// Which kind of document produced a ledger line. The values are the frontend's
/// abbreviations, and they matter because a line's <c>referenceType</c> +
/// <c>referenceId</c> pair is what lets a reservation be released automatically
/// when that document is completed or cancelled.
/// </summary>
public enum MovementReferenceType
{
    PurchaseOrder = 0,
    WorkOrder = 1,
    RepairJob = 2,
    Manual = 3,
    StockCount = 4,
    Transfer = 5,
    Sale = 6,
    Return = 7,
}

public static class MovementReferenceTypeMapper
{
    public const string PurchaseOrderLabel = "PO";
    public const string WorkOrderLabel = "WO";
    public const string RepairJobLabel = "REPAIR";
    public const string ManualLabel = "MANUAL";
    public const string StockCountLabel = "COUNT";
    public const string TransferLabel = "TRANSFER";
    public const string SaleLabel = "SALE";
    public const string ReturnLabel = "RETURN";

    private static readonly Dictionary<string, MovementReferenceType> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        [PurchaseOrderLabel] = MovementReferenceType.PurchaseOrder,
        ["purchase_order"] = MovementReferenceType.PurchaseOrder,
        ["purchaseorder"] = MovementReferenceType.PurchaseOrder,
        ["goods_received"] = MovementReferenceType.PurchaseOrder,
        ["receipt"] = MovementReferenceType.PurchaseOrder,
        [WorkOrderLabel] = MovementReferenceType.WorkOrder,
        ["workorder"] = MovementReferenceType.WorkOrder,
        ["job"] = MovementReferenceType.WorkOrder,
        [RepairJobLabel] = MovementReferenceType.RepairJob,
        ["repair"] = MovementReferenceType.RepairJob,
        ["job_card"] = MovementReferenceType.RepairJob,
        ["jobcard"] = MovementReferenceType.RepairJob,
        [ManualLabel] = MovementReferenceType.Manual,
        ["manual"] = MovementReferenceType.Manual,
        [""] = MovementReferenceType.Manual,
        [StockCountLabel] = MovementReferenceType.StockCount,
        ["count"] = MovementReferenceType.StockCount,
        ["stock_count"] = MovementReferenceType.StockCount,
        ["cycle_count"] = MovementReferenceType.StockCount,
        [TransferLabel] = MovementReferenceType.Transfer,
        ["transfer"] = MovementReferenceType.Transfer,
        [SaleLabel] = MovementReferenceType.Sale,
        ["sale"] = MovementReferenceType.Sale,
        ["invoice"] = MovementReferenceType.Sale,
        [ReturnLabel] = MovementReferenceType.Return,
        ["return"] = MovementReferenceType.Return,
    };

    public static string ToLabel(this MovementReferenceType type) => type switch
    {
        MovementReferenceType.PurchaseOrder => PurchaseOrderLabel,
        MovementReferenceType.WorkOrder => WorkOrderLabel,
        MovementReferenceType.RepairJob => RepairJobLabel,
        MovementReferenceType.StockCount => StockCountLabel,
        MovementReferenceType.Transfer => TransferLabel,
        MovementReferenceType.Sale => SaleLabel,
        MovementReferenceType.Return => ReturnLabel,
        _ => ManualLabel,
    };

    public static bool TryFromLabel(string? label, out MovementReferenceType type)
    {
        var trimmed = (label ?? string.Empty).Trim();

        if (FromLabel.TryGetValue(trimmed, out var parsed))
        {
            type = parsed;
            return true;
        }

        type = MovementReferenceType.Manual;
        return false;
    }

    public static MovementReferenceType FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var type) ? type : MovementReferenceType.Manual;

    /// <summary>Used by the explicit filter on the movements list.</summary>
    public static MovementReferenceType ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var type),
            $"Reference type must be one of: {PurchaseOrderLabel}, {WorkOrderLabel}, {RepairJobLabel}, {ManualLabel}, {StockCountLabel}, {TransferLabel}, {SaleLabel}, {ReturnLabel}.");

        return type;
    }
}
