using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inventory;

/// <summary>
/// State of a stock reservation. Only <see cref="Open"/> lines hold units; the
/// others are history, which is why the product's reserved total is rolled
/// forward rather than recomputed from every row on each read.
/// </summary>
public enum ReservationStatus
{
    Open = 0,
    Released = 1,
    Consumed = 2,
    Cancelled = 3,
}

public static class ReservationStatusMapper
{
    private static readonly Dictionary<string, ReservationStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["open"] = ReservationStatus.Open,
        ["active"] = ReservationStatus.Open,
        ["reserved"] = ReservationStatus.Open,
        ["released"] = ReservationStatus.Released,
        ["free"] = ReservationStatus.Released,
        ["consumed"] = ReservationStatus.Consumed,
        ["issued"] = ReservationStatus.Consumed,
        ["cancelled"] = ReservationStatus.Cancelled,
        ["canceled"] = ReservationStatus.Cancelled,
    };

    public static string ToLabel(this ReservationStatus status) => status switch
    {
        ReservationStatus.Released => "released",
        ReservationStatus.Consumed => "consumed",
        ReservationStatus.Cancelled => "cancelled",
        _ => "open",
    };

    public static bool TryFromLabel(string? label, out ReservationStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = ReservationStatus.Open;
        return false;
    }

    public static ReservationStatus FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var status) ? status : ReservationStatus.Open;

    /// <summary>Outcome accepted by the release action.</summary>
    public static ReservationStatus ParseOutcome(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var status) && status != ReservationStatus.Open,
            "Reservation outcome must be one of: released, consumed, cancelled.");

        return status;
    }
}

/// <summary>
/// Aggregate root of a stock reservation: units of one product promised to a
/// document (a job card, an estimate, a transfer) while the work is still
/// being decided. Reserving changes <see cref="Products.Product.AvailableQuantity"/>
/// but never the physical balance — the parts are still on the shelf, they are
/// just no longer free for the next job card to take.
///
/// A reservation is closed exactly once, and only by the document that opened
/// it: <see cref="Consume"/> when the parts were actually fitted,
/// <see cref="Release"/> when the document was finished without them, and
/// <see cref="Cancel"/> when the document itself was cancelled. All three stop
/// the units counting against availability, which is what makes the reservation
/// total self-healing.
/// </summary>
public class StockReservation : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int ProductIdMaxLength = 64;
    public const int ProductNameMaxLength = 200;
    public const int ReferenceIdMaxLength = 64;
    public const int ReservedByMaxLength = 140;
    public const int NotesMaxLength = 500;

    public const decimal MaxQuantity = 10_000_000m;

    public string ProductId { get; private set; } = default!;
    public string ProductName { get; private set; } = default!;
    public decimal Quantity { get; private set; }
    public ReservationStatus Status { get; private set; }

    /// <summary>Kind of document holding the units — the pair with <see cref="ReferenceId"/> identifies it.</summary>
    public MovementReferenceType ReferenceType { get; private set; }

    public string? ReferenceId { get; private set; }
    public string? ReservedBy { get; private set; }
    public string? Notes { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? ClosedAtUtc { get; private set; }

    private StockReservation()
    {
        // Required by EF Core for materialisation.
    }

    public StockReservation(
        string? id,
        string productId,
        string? productName,
        decimal quantity,
        string? referenceType,
        string? referenceId,
        string? reservedBy,
        string? notes)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(
            Id.Length <= IdMaxLength,
            $"Reservation id cannot exceed {IdMaxLength} characters.");

        ProductId = Guard.NotNullOrWhiteSpace(productId, "Product", ProductIdMaxLength);
        ProductName = Guard.NotNullOrWhiteSpace(productName, "Product name", ProductNameMaxLength);

        Guard.AggregateShouldSatisfy(quantity > 0m, "Enter a reservation quantity greater than 0.");
        Guard.AggregateShouldSatisfy(
            quantity <= MaxQuantity,
            $"A reservation cannot exceed {MaxQuantity} units.");

        Quantity = Math.Round(quantity, 3, MidpointRounding.AwayFromZero);
        ReferenceType = MovementReferenceTypeMapper.FromLabelOrDefault(referenceType);
        ReferenceId = Guard.Optional(referenceId, ReferenceIdMaxLength);
        ReservedBy = Guard.Optional(reservedBy, ReservedByMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);

        Status = ReservationStatus.Open;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public bool IsOpen => Status == ReservationStatus.Open;

    /// <summary>The document held the units and then took them out of the shelf.</summary>
    public void Consume() => Close(ReservationStatus.Consumed);

    /// <summary>The document finished without needing the units.</summary>
    public void Release() => Close(ReservationStatus.Released);

    /// <summary>The document itself was cancelled, so the promise is void.</summary>
    public void Cancel() => Close(ReservationStatus.Cancelled);

    /// <summary>Closes the reservation as whichever outcome the release action recorded.</summary>
    public void Close(string? outcome) => Close(ReservationStatusMapper.ParseOutcome(outcome));

    /// <summary>True when the units still count against the product's availability.</summary>
    public static bool HoldsStock(ReservationStatus status) => status == ReservationStatus.Open;

    private void Close(ReservationStatus outcome)
    {
        Guard.AggregateShouldSatisfy(
            Status == ReservationStatus.Open,
            outcome switch
            {
                ReservationStatus.Consumed => $"These reserved units were already consumed by {DescribeHolder()}.",
                ReservationStatus.Cancelled => "This reservation was already cancelled.",
                _ => "This reservation was already released — the units are back in the available pool.",
            });

        Status = outcome;
        ClosedAtUtc = DateTime.UtcNow;
    }

    private string DescribeHolder() =>
        string.IsNullOrWhiteSpace(ReferenceId) ? "its document" : $"{ReferenceId}";
}
