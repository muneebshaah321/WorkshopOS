using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Domain.Inventory;

/// <summary>
/// One line of the inventory ledger: what happened to which product, how many
/// units, and what the shelf balance was before and after. The ledger is the
/// explanation for <c>products.stock_quantity</c> — the product row says how
/// much there is, these lines say why — so a line is written, never edited.
///
/// Two invariants make that trust possible, and both are checked here rather
/// than at the callers:
///
/// <list type="bullet">
/// <item><description>the line is arithmetically self-consistent (a stock-out
/// of 8 from 50 must land on 42), and</description></item>
/// <item><description>the balance never goes negative.</description></item>
/// </list>
///
/// The product name is copied in on purpose: shelf history has to stay
/// readable after the catalogue entry is renamed or deleted.
/// </summary>
public class InventoryMovement : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int ProductIdMaxLength = 64;
    public const int ProductNameMaxLength = 200;
    public const int ReasonMaxLength = 300;
    public const int ReferenceIdMaxLength = 64;
    public const int CreatedByMaxLength = 140;

    /// <summary>Quantity and balance ceiling; mirrors the product's stock ceiling.</summary>
    public const decimal MaxQuantity = 10_000_000m;

    public const int QuantityDecimals = 3;

    /// <summary>
    /// Why the API refuses DELETE on a movement. Kept here because the ledger
    /// and the endpoint must give the same answer.
    /// </summary>
    public const string DeleteBlockedMessage =
        "Stock movements are a permanent audit trail and cannot be deleted. Post an adjustment to correct the balance instead.";

    public string ProductId { get; private set; } = default!;
    public string ProductName { get; private set; } = default!;
    public MovementType Type { get; private set; }

    /// <summary>Magnitude of the change, always positive; <see cref="ChangeQuantity"/> carries the sign.</summary>
    public decimal Quantity { get; private set; }

    public decimal PreviousStock { get; private set; }
    public decimal NewStock { get; private set; }
    public string? Reason { get; private set; }
    public string? ReferenceId { get; private set; }
    public MovementReferenceType ReferenceType { get; private set; }

    /// <summary>Who posted the line (user id or display name), as the audit asks for it.</summary>
    public string? CreatedBy { get; private set; }

    /// <summary>When the goods actually moved — the ledger's sort key.</summary>
    public DateTime OccurredAtUtc { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    private InventoryMovement()
    {
        // Required by EF Core for materialisation.
    }

    public InventoryMovement(
        string? id,
        string productId,
        string? productName,
        string? type,
        decimal quantity,
        decimal previousStock,
        decimal newStock,
        string? reason,
        string? referenceId,
        string? referenceType,
        string? createdBy,
        DateTime? occurredAtUtc)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(
            Id.Length <= IdMaxLength,
            $"Movement id cannot exceed {IdMaxLength} characters.");

        ProductId = Guard.NotNullOrWhiteSpace(productId, "Product", ProductIdMaxLength);
        ProductName = Guard.NotNullOrWhiteSpace(productName, "Product name", ProductNameMaxLength);

        Type = MovementTypeMapper.ParseRequired(type);
        ReferenceType = MovementReferenceTypeMapper.FromLabelOrDefault(referenceType);

        Quantity = Normalise(quantity, "Quantity");
        PreviousStock = Normalise(previousStock, "Previous stock");
        NewStock = Normalise(newStock, "New stock");

        Guard.AggregateShouldSatisfy(
            PreviousStock >= 0m && NewStock >= 0m,
            "The stock balance cannot go below zero, so a movement line cannot start or end negative.");

        EnsureReconciles();

        Reason = Guard.Optional(reason, ReasonMaxLength);
        ReferenceId = Guard.Optional(referenceId, ReferenceIdMaxLength);
        CreatedBy = Guard.Optional(createdBy, CreatedByMaxLength);

        var occurred = occurredAtUtc ?? DateTime.UtcNow;
        OccurredAtUtc = DateTime.SpecifyKind(occurred, DateTimeKind.Utc);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Books goods arriving. Pass the product <em>after</em> the balance was
    /// raised: <paramref name="previousStock"/> is what the caller read, and
    /// the product's current stock is where the line says the shelf landed.
    /// </summary>
    public static InventoryMovement StockIn(
        Product product,
        decimal quantity,
        decimal previousStock,
        string? reason,
        string? referenceId,
        MovementReferenceType referenceType,
        string? createdBy,
        DateTime? occurredAtUtc,
        string? id = null) =>
        Build(product, MovementType.StockIn, quantity, previousStock, reason, referenceId, referenceType, createdBy, occurredAtUtc, id);

    /// <summary>Books goods leaving the shelf (job cards, sales, transfers out).</summary>
    public static InventoryMovement StockOut(
        Product product,
        decimal quantity,
        decimal previousStock,
        string? reason,
        string? referenceId,
        MovementReferenceType referenceType,
        string? createdBy,
        DateTime? occurredAtUtc,
        string? id = null) =>
        Build(product, MovementType.StockOut, quantity, previousStock, reason, referenceId, referenceType, createdBy, occurredAtUtc, id);

    /// <summary>Books a counted balance (physical count, shrinkage, breakage, a corrected line).</summary>
    public static InventoryMovement Adjustment(
        Product product,
        decimal previousStock,
        string? reason,
        string? referenceId,
        MovementReferenceType referenceType,
        string? createdBy,
        DateTime? occurredAtUtc,
        string? id = null) =>
        Build(product, MovementType.Adjustment, Math.Abs(product.StockQuantity - previousStock), previousStock, reason, referenceId, referenceType, createdBy, occurredAtUtc, id);

    /// <summary>Signed effect on the balance — what the ledger prints as +8 or -3.</summary>
    public decimal ChangeQuantity => Type switch
    {
        MovementType.StockIn => Quantity,
        MovementType.StockOut => -Quantity,
        _ => Round(NewStock - PreviousStock),
    };

    private static InventoryMovement Build(
        Product product,
        MovementType type,
        decimal quantity,
        decimal previousStock,
        string? reason,
        string? referenceId,
        MovementReferenceType referenceType,
        string? createdBy,
        DateTime? occurredAtUtc,
        string? id) =>
        new(
            id,
            product.Id,
            product.Name,
            type.ToLabel(),
            quantity,
            previousStock,
            product.StockQuantity,
            reason,
            referenceId,
            referenceType.ToLabel(),
            createdBy,
            occurredAtUtc);

    private void EnsureReconciles()
    {
        var expected = Type switch
        {
            MovementType.StockIn => Round(PreviousStock + Quantity),
            MovementType.StockOut => Round(PreviousStock - Quantity),
            _ => NewStock,
        };

        Guard.AggregateShouldSatisfy(
            expected == NewStock,
            Type switch
            {
                MovementType.StockIn =>
                    $"The stock-in does not add up: {Format(PreviousStock)} plus {Format(Quantity)} is {Format(expected)}, not {Format(NewStock)}.",
                MovementType.StockOut =>
                    $"The stock-out does not add up: {Format(PreviousStock)} minus {Format(Quantity)} is {Format(expected)}, not {Format(NewStock)}.",
                _ =>
                    $"The adjustment does not add up: the quantity must be the difference between {Format(PreviousStock)} and {Format(NewStock)}.",
            });

        if (Type == MovementType.Adjustment)
        {
            Guard.AggregateShouldSatisfy(
                Quantity > 0m,
                "An adjustment has to change the counted quantity — the before and after are the same.");
        }
        else
        {
            Guard.AggregateShouldSatisfy(
                Quantity > 0m,
                "Enter a quantity greater than 0.");
        }
    }

    private static decimal Normalise(decimal value, string fieldName)
    {
        Guard.AggregateShouldSatisfy(
            value is >= -MaxQuantity and <= MaxQuantity,
            $"{fieldName} must be between {-MaxQuantity} and {MaxQuantity}.");

        return Round(value);
    }

    private static decimal Round(decimal value) => Math.Round(value, QuantityDecimals, MidpointRounding.AwayFromZero);

    private static string Format(decimal value) =>
        value == Math.Truncate(value) ? value.ToString("0") : value.ToString("0.###");
}
