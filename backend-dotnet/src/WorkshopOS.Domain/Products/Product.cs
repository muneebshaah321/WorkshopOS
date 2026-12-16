using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Products;

/// <summary>
/// Aggregate root of the Products module — the catalogue the whole workshop
/// sells and stocks. One record carries one stock balance: the current
/// quantity on hand, the minimum level that should be kept and the unit the
/// two are counted in. Nothing else in the system is allowed to hold a copy of
/// that number, and nothing writes it directly: <see
/// cref="ReceiveStock"/>, <see cref="IssueStock"/>, <see cref="AdjustTo"/> and
/// <see cref="AdjustBy"/> are the only ways it moves, and every one of them is
/// mirrored by a line in the inventory ledger.
///
/// Two kinds of product deliberately do not participate: services (labour
/// sold by the hour) and bundles (packages whose stock is the stock of their
/// components). Treating them as non-stocked is what keeps the reorder
/// alerts, the stock value and the ledger honest.
///
/// Prices are stored as given. A sale price under the cost price is a real
/// workshop decision (loss leader, warranty rework, a customer's own part) and
/// the server keeps it exactly as typed instead of "correcting" it.
/// </summary>
public class Product : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 200;
    public const int SkuMaxLength = 64;
    public const int BarcodeMaxLength = 64;
    public const int PartNumberMaxLength = 64;
    public const int CategoryMaxLength = 120;
    public const int BrandMaxLength = 120;
    public const int ModelMaxLength = 120;
    public const int UnitMaxLength = 32;
    public const int SupplierMaxLength = 200;
    public const int SupplierIdMaxLength = 64;
    public const int DescriptionMaxLength = 1000;
    public const int NotesMaxLength = 1000;
    public const int ImageUrlMaxLength = 500;

    /// <summary>Prices and stock are money/quantity sized; anything above this is a typo.</summary>
    public const decimal MaxPrice = 10_000_000m;

    public const decimal MaxQuantity = 10_000_000m;
    public const decimal MaxTaxPercentage = 100m;

    /// <summary>Quantities keep three decimals — half litres and tenth-metres are real.</summary>
    public const int QuantityDecimals = 3;

    public const string DefaultUnit = "pcs";
    public const string DefaultCategory = "General";

    private readonly List<ProductComponent> _components = new();

    // EF Core persistence seam — Infrastructure serialises this to the JSON components column.
    private List<ProductComponent> PersistedComponents
    {
        get => _components;
        set
        {
            _components.Clear();
            if (value is not null)
            {
                _components.AddRange(value);
            }
        }
    }

    public string Name { get; private set; } = default!;
    public string? Sku { get; private set; }
    public string? Barcode { get; private set; }
    public string? PartNumber { get; private set; }
    public string Category { get; private set; } = default!;
    public string? Brand { get; private set; }
    public string? Model { get; private set; }
    public string Unit { get; private set; } = default!;
    public ProductType Type { get; private set; }

    /// <summary>What the item costs the workshop (the frontend's "cost price" / purchase price).</summary>
    public decimal CostPrice { get; private set; }

    public decimal SalePrice { get; private set; }
    public decimal TaxPercentage { get; private set; }

    /// <summary>Physical units on the shelf. Only the ledger methods below change it.</summary>
    public decimal StockQuantity { get; private set; }

    public decimal MinimumStockLevel { get; private set; }

    /// <summary>
    /// Units promised to open documents. Kept on the product so "available"
    /// costs one column read instead of an aggregate over the reservation
    /// table; the reservation records stay the source of truth for who holds
    /// it, and <see cref="ReleaseReservation"/> walks it back.
    /// </summary>
    public decimal ReservedQuantity { get; private set; }

    /// <summary>Free-text supplier name, as the catalogue has always stored it.</summary>
    public string? Supplier { get; private set; }

    /// <summary>
    /// Business key of the supplier record when one is known. Nullable with no
    /// foreign key: legacy rows hold a name and nothing else, and the
    /// Suppliers module is keyed separately.
    /// </summary>
    public string? SupplierId { get; private set; }

    public string? Description { get; private set; }
    public string? Notes { get; private set; }
    public string? ImageUrl { get; private set; }

    /// <summary>The stock-alert flag: when off, a low balance is not escalated.</summary>
    public bool IsStockAlertEnabled { get; private set; } = true;

    public IReadOnlyList<ProductComponent> Components => _components.AsReadOnly();

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Product()
    {
        // Required by EF Core for materialisation.
    }

    /// <summary>
    /// Creates a catalogue entry. <paramref name="stockQuantity"/> is the
    /// opening balance and is only honoured here — later changes go through the
    /// ledger so every unit has a movement line behind it.
    /// </summary>
    public Product(
        string? id,
        string name,
        string? sku,
        string? barcode,
        string? partNumber,
        string? category,
        string? brand,
        string? model,
        string? unit,
        string? type,
        decimal costPrice,
        decimal salePrice,
        decimal? taxPercentage,
        decimal stockQuantity,
        decimal minimumStockLevel,
        string? supplier,
        string? supplierId,
        string? description,
        string? notes,
        string? imageUrl,
        bool? isStockAlertEnabled,
        IEnumerable<ProductComponent>? components)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(
            Id.Length <= IdMaxLength,
            $"Product id cannot exceed {IdMaxLength} characters.");

        Type = ProductTypeMapper.FromLabelOrDefault(type);
        ApplyDetails(
            name, sku, barcode, partNumber, category, brand, model, unit,
            costPrice, salePrice, taxPercentage, minimumStockLevel,
            supplier, supplierId, description, notes, imageUrl, isStockAlertEnabled, components);

        SetOpeningStock(stockQuantity);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Saves the edit form. Stock is not a parameter: an edit that could type
    /// a new quantity would be an unrecorded stock change, which is exactly how
    /// a ledger stops matching the shelf.
    /// </summary>
    public void UpdateDetails(
        string name,
        string? sku,
        string? barcode,
        string? partNumber,
        string? category,
        string? brand,
        string? model,
        string? unit,
        string? type,
        decimal costPrice,
        decimal salePrice,
        decimal? taxPercentage,
        decimal minimumStockLevel,
        string? supplier,
        string? supplierId,
        string? description,
        string? notes,
        string? imageUrl,
        bool? isStockAlertEnabled,
        IEnumerable<ProductComponent>? components)
    {
        var nextType = ProductTypeMapper.ParseRequired(type);

        // Re-typing a stocked part as a service (or a bundle) would strand the
        // units on the shelf outside the ledger, so the stock has to leave
        // first.
        if (nextType != Type && !ProductTypeMapper.CarriesStock(nextType))
        {
            Guard.AggregateShouldSatisfy(
                StockQuantity == 0m,
                $"{Name} still has {FormatQuantity(StockQuantity)} {Unit} on the shelf. Issue or adjust the stock to 0 before changing it to a {nextType.ToLabel()}.");

            Guard.AggregateShouldSatisfy(
                ReservedQuantity == 0m,
                $"{ReservedQuantity:n0} {Unit} of {Name} are still reserved by open documents. Release them before changing the product type.");
        }

        Type = nextType;
        ApplyDetails(
            name, sku, barcode, partNumber, category, brand, model, unit,
            costPrice, salePrice, taxPercentage, minimumStockLevel,
            supplier, supplierId, description, notes, imageUrl, isStockAlertEnabled, components);

        UpdatedAtUtc = DateTime.UtcNow;
    }

    // ── Ledger-facing stock changes ────────────────────────────────────────
    //
    // Each returns the balance before the change so the caller can stamp a
    // movement line with previous/new without re-reading the aggregate.

    /// <summary>Goods arriving: purchase receipts, returns, transfers in.</summary>
    public decimal ReceiveStock(decimal quantity)
    {
        EnsureStockable("receive stock");
        var amount = RequirePositive(quantity, "Quantity");
        Guard.AggregateShouldSatisfy(
            StockQuantity + amount <= MaxQuantity,
            $"{Name} cannot hold more than {FormatQuantity(MaxQuantity)} {Unit}.");

        var previous = StockQuantity;
        StockQuantity = Add(previous, amount);
        Touch();

        return previous;
    }

    /// <summary>Goods leaving: issues to job cards, sales, transfers out.</summary>
    public decimal IssueStock(decimal quantity)
    {
        EnsureStockable("issue stock");
        var amount = RequirePositive(quantity, "Quantity");
        var previous = StockQuantity;

        // Never clamp: the workshop needs to know the shelf does not hold what
        // the paperwork promised, and a silent partial issue is how a job card
        // ends up billing parts that were never fitted.
        Guard.AggregateShouldSatisfy(
            amount <= previous,
            $"Only {FormatQuantity(previous)} {Unit} of {Name} are on the shelf — {FormatQuantity(amount)} cannot be issued. Reduce the quantity or restock first.");

        StockQuantity = Subtract(previous, amount);
        Touch();

        return previous;
    }

    /// <summary>Physical count: the counted figure becomes the balance.</summary>
    public decimal AdjustTo(decimal countedQuantity)
    {
        EnsureStockable("be adjusted");
        var previous = StockQuantity;
        var counted = NormaliseQuantity(countedQuantity, "Counted quantity");

        Guard.AggregateShouldSatisfy(counted >= 0m, "The counted quantity cannot be negative.");

        Guard.AggregateShouldSatisfy(
            counted != previous,
            $"{FormatQuantity(previous)} {Unit} is already the stock on hand for {Name} — an adjustment has to change it.");

        StockQuantity = counted;
        Touch();

        return previous;
    }

    /// <summary>Correction by signed delta (a shrinkage of 2 is -2).</summary>
    public decimal AdjustBy(decimal delta)
    {
        EnsureStockable("be adjusted");
        var amount = NormaliseQuantity(delta, "Adjustment");
        var previous = StockQuantity;

        Guard.AggregateShouldSatisfy(amount != 0m, "Enter an adjustment quantity other than zero.");

        Guard.AggregateShouldSatisfy(
            previous + amount >= 0m,
            $"{Name} holds {FormatQuantity(previous)} {Unit}; removing {FormatQuantity(Math.Abs(amount))} would take it below zero.");

        Guard.AggregateShouldSatisfy(
            previous + amount <= MaxQuantity,
            $"{Name} cannot hold more than {FormatQuantity(MaxQuantity)} {Unit}.");

        StockQuantity = Add(previous, amount);
        Touch();

        return previous;
    }

    // ── Reservations ───────────────────────────────────────────────────────

    /// <summary>
    /// Holds units for a document without moving them: the shelf still has
    /// them, but they are promised, so they stop being available to the next
    /// job card.
    /// </summary>
    public decimal Reserve(decimal quantity)
    {
        EnsureStockable("be reserved against");
        var amount = RequirePositive(quantity, "Reservation quantity");

        Guard.AggregateShouldSatisfy(
            ReservedQuantity + amount <= StockQuantity,
            $"Only {FormatQuantity(AvailableQuantity)} {Unit} of {Name} are unreserved (stock {FormatQuantity(StockQuantity)}, already reserved {FormatQuantity(ReservedQuantity)}).");

        ReservedQuantity = Add(ReservedQuantity, amount);
        Touch();

        return amount;
    }

    /// <summary>Gives promised units back to the pool when the document finishes.</summary>
    public decimal ReleaseReservation(decimal quantity)
    {
        var amount = RequirePositive(quantity, "Release quantity");

        Guard.AggregateShouldSatisfy(
            amount <= ReservedQuantity,
            $"{Name} only has {FormatQuantity(ReservedQuantity)} {Unit} reserved — {FormatQuantity(amount)} cannot be released.");

        ReservedQuantity = Round(ReservedQuantity - amount);
        Touch();

        return amount;
    }

    // ── Derived figures ────────────────────────────────────────────────────

    /// <summary>True for physical parts; services and bundles keep no balance.</summary>
    public bool CarriesStock => ProductTypeMapper.CarriesStock(Type);

    /// <summary>Units free to promise or issue: physical stock minus what is reserved.</summary>
    public decimal AvailableQuantity => CarriesStock ? Round(StockQuantity - ReservedQuantity) : 0m;

    public StockStatus Status =>
        !CarriesStock
            ? StockStatus.InStock
            : StockQuantity <= 0m
                ? StockStatus.OutOfStock
                : StockQuantity <= MinimumStockLevel
                    ? StockStatus.Low
                    : StockStatus.InStock;

    public bool IsOutOfStock => CarriesStock && StockQuantity <= 0m;

    /// <summary>At or below the reorder point, but not empty — the amber badge.</summary>
    public bool IsLowStock => CarriesStock && !IsOutOfStock && StockQuantity <= MinimumStockLevel;

    /// <summary>Units short of the minimum; zero when the balance is healthy.</summary>
    public decimal Deficit =>
        CarriesStock && StockQuantity < MinimumStockLevel
            ? Round(MinimumStockLevel - StockQuantity)
            : 0m;

    /// <summary>What the stock on hand cost the workshop.</summary>
    public decimal StockValue => Money(StockQuantity * CostPrice);

    /// <summary>What the same stock would bring in at the shelf price.</summary>
    public decimal TotalValue => Money(StockQuantity * SalePrice);

    /// <summary>False once a component product has left the catalogue.</summary>
    public bool ReferencesComponent(string productId) =>
        _components.Any(component =>
            string.Equals(component.ProductId, productId, StringComparison.OrdinalIgnoreCase));

    /// <summary>
    /// Throws when a deletion would leave stock, promises or references
    /// behind. The count and the reason go into the message because the UI
    /// shows it verbatim in the delete dialog, and because "why can't I delete
    /// this?" is the single most asked question in a workshop.
    /// </summary>
    /// <param name="openReservationCount">Open reservations holding units of this product — a purchase order or job card that still intends to take them.</param>
    /// <param name="referencingDocuments">Open work orders, job cards or estimates with a line for this product.</param>
    /// <param name="bundleReferences">Bundles that expand into this product.</param>
    public void EnsureDeletable(int openReservationCount, int referencingDocuments, int bundleReferences)
    {
        Guard.AggregateShouldSatisfy(
            openReservationCount == 0 && ReservedQuantity == 0m,
            $"Cannot delete {Name} — {FormatQuantity(ReservedQuantity)} {Unit} {(ReservedQuantity == 1m ? "is" : "are")} still held by {openReservationCount} open reservation{(openReservationCount == 1 ? string.Empty : "s")}. Release them first.");

        Guard.AggregateShouldSatisfy(
            StockQuantity == 0m,
            $"Cannot delete {Name} — {FormatQuantity(StockQuantity)} {Unit} are on the shelf. Issue or adjust the stock to 0 first.");

        Guard.AggregateShouldSatisfy(
            referencingDocuments == 0,
            $"Cannot delete {Name} — it is on {referencingDocuments} open job card{(referencingDocuments == 1 ? string.Empty : "s")} or work order{(referencingDocuments == 1 ? string.Empty : "s")}. Finish or amend those documents first.");

        Guard.AggregateShouldSatisfy(
            bundleReferences == 0,
            $"Cannot delete {Name} — it is a component of {bundleReferences} bundle{(bundleReferences == 1 ? string.Empty : "s")}. Remove it from the bundle first.");
    }

    private void ApplyDetails(
        string name,
        string? sku,
        string? barcode,
        string? partNumber,
        string? category,
        string? brand,
        string? model,
        string? unit,
        decimal costPrice,
        decimal salePrice,
        decimal? taxPercentage,
        decimal minimumStockLevel,
        string? supplier,
        string? supplierId,
        string? description,
        string? notes,
        string? imageUrl,
        bool? isStockAlertEnabled,
        IEnumerable<ProductComponent>? components)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Product name", NameMaxLength);
        Sku = Guard.Optional(sku, SkuMaxLength);
        Barcode = Guard.Optional(barcode, BarcodeMaxLength);
        PartNumber = Guard.Optional(partNumber, PartNumberMaxLength);
        Brand = Guard.Optional(brand, BrandMaxLength);
        Model = Guard.Optional(model, ModelMaxLength);
        Supplier = Guard.Optional(supplier, SupplierMaxLength);
        SupplierId = Guard.Optional(supplierId, SupplierIdMaxLength);
        Description = Guard.Optional(description, DescriptionMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);
        ImageUrl = Guard.Optional(imageUrl, ImageUrlMaxLength);

        Category = WithDefault(category, DefaultCategory, CategoryMaxLength);

        // The unit is required for anything the workshop stocks; services are
        // still sold by one (Hour), so it is required for them too.
        Unit = WithDefault(unit, DefaultUnit, UnitMaxLength);

        CostPrice = GuardPrice(costPrice, "Purchase price");
        SalePrice = GuardPrice(salePrice, "Sale price");
        TaxPercentage = NormaliseTax(taxPercentage);

        MinimumStockLevel = CarriesStock
            ? NormaliseQuantity(minimumStockLevel, "Minimum stock level")
            : 0m;

        if (isStockAlertEnabled.HasValue)
        {
            IsStockAlertEnabled = isStockAlertEnabled.Value;
        }

        var materialisedComponents = components?.ToList() ?? _components;

        if (Type == ProductType.Bundle)
        {
            Guard.AggregateShouldSatisfy(
                materialisedComponents.Count > 0,
                $"{Name} is a bundle and needs at least one component product.");
        }
        else
        {
            // Only bundles expand; a part or a service is a plain line, and
            // components left over from a re-typed form would be a lie.
            materialisedComponents = [];
        }

        _components.Clear();
        _components.AddRange(materialisedComponents);

        foreach (var component in _components)
        {
            Guard.AggregateShouldSatisfy(
                !string.Equals(component.ProductId, Id, StringComparison.OrdinalIgnoreCase),
                $"{Name} cannot contain itself as a component.");
        }
    }

    /// <summary>
    /// Opening balance, honoured at creation only. A non-stocked type with a
    /// quantity is refused rather than quietly zeroed — the person typing it
    /// means something different from the product they selected, and that
    /// deserves an answer.
    /// </summary>
    private void SetOpeningStock(decimal stockQuantity)
    {
        var opening = NormaliseQuantity(stockQuantity, "Opening stock quantity");

        Guard.AggregateShouldSatisfy(opening >= 0m, "The opening stock quantity cannot be negative.");

        if (opening == 0m)
        {
            StockQuantity = 0m;
            return;
        }

        Guard.AggregateShouldSatisfy(
            CarriesStock,
            Type == ProductType.Service
                ? $"{Name} is a service — labour items are not kept on a shelf, so they cannot open with stock. Remove the opening quantity."
                : $"{Name} is a bundle — its stock comes from its component products, so it cannot open with stock of its own.");

        Guard.AggregateShouldSatisfy(
            opening <= MaxQuantity,
            $"The opening stock quantity cannot exceed {FormatQuantity(MaxQuantity)} {Unit}.");

        StockQuantity = opening;
    }

    private void EnsureStockable(string verb)
    {
        Guard.AggregateShouldSatisfy(
            CarriesStock,
            Type == ProductType.Service
                ? $"{Name} is a service (labour), not a stocked part — it cannot {verb}."
                : $"{Name} is a bundle; its stock is tracked on its component parts, so the package itself cannot {verb}.");
    }

    private static decimal GuardPrice(decimal price, string fieldName)
    {
        Guard.AggregateShouldSatisfy(price >= 0m, $"{fieldName} cannot be negative.");
        Guard.AggregateShouldSatisfy(price <= MaxPrice, $"{fieldName} cannot exceed {MaxPrice:0.##}.");

        return Math.Round(price, 2, MidpointRounding.AwayFromZero);
    }

    private static decimal NormaliseTax(decimal? percentage)
    {
        if (percentage is null)
        {
            return 0m;
        }

        var value = percentage.Value;
        Guard.AggregateShouldSatisfy(
            value is >= 0m and <= MaxTaxPercentage,
            $"Tax percentage must be between 0 and {MaxTaxPercentage:n0}.");

        return Math.Round(value, 2, MidpointRounding.AwayFromZero);
    }

    private decimal RequirePositive(decimal quantity, string fieldName)
    {
        var value = NormaliseQuantity(quantity, fieldName);

        Guard.AggregateShouldSatisfy(
            value > 0m,
            $"Enter a {fieldName.ToLowerInvariant()} greater than 0 for {Name}.");

        return value;
    }

    private static decimal NormaliseQuantity(decimal quantity, string fieldName)
    {
        Guard.AggregateShouldSatisfy(
            quantity is >= -MaxQuantity and <= MaxQuantity,
            $"{fieldName} must be between {-MaxQuantity} and {MaxQuantity}.");

        return Round(quantity);
    }

    private static decimal Add(decimal current, decimal amount) => Round(current + amount);

    private static decimal Subtract(decimal current, decimal amount) => Round(current - amount);

    private static decimal Round(decimal value) => Math.Round(value, QuantityDecimals, MidpointRounding.AwayFromZero);

    private static decimal Money(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string FormatQuantity(decimal value) =>
        value == Math.Truncate(value) ? value.ToString("0") : value.ToString("0.###");

    private static string WithDefault(string? value, string fallback, int maxLength)
    {
        var trimmed = (value ?? string.Empty).Trim();

        Guard.AggregateShouldSatisfy(
            trimmed.Length <= maxLength,
            $"Value cannot exceed {maxLength} characters.");

        return trimmed.Length == 0 ? fallback : trimmed;
    }

    private void Touch() => UpdatedAtUtc = DateTime.UtcNow;
}
