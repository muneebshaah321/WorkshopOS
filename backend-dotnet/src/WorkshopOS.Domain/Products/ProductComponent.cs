using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Products;

/// <summary>
/// One component of a bundle / combo product (part of the Product aggregate,
/// persisted as a JSON column). Bundles are sold as a single line but expand
/// into these components on estimates and job cards, so each line names the
/// product it consumes, how much of it the job takes and what it is.
///
/// Quantities keep two decimals because the UI allows fractional units (a
/// half-litre of additive is a real line) but never below <see
/// cref="MinimumQuantity"/> — a zero component would silently disappear from
/// a quotation.
/// </summary>
public sealed class ProductComponent
{
    public const int ProductIdMaxLength = 64;
    public const int KindMaxLength = 16;
    public const decimal MinimumQuantity = 0.01m;
    public const decimal MaxQuantity = 100_000m;

    public const string KindPart = "part";
    public const string KindService = "service";
    public const string KindLabour = "labour";

    private static readonly IReadOnlyList<string> AllowedKinds = [KindPart, KindService, KindLabour];

    /// <summary>Key of the product this component consumes ("prod_5", "item_…").</summary>
    public string ProductId { get; private set; } = default!;

    public decimal Quantity { get; private set; }

    /// <summary>How the expanded line is priced: a stocked part, a service or plain labour.</summary>
    public string Kind { get; private set; } = KindPart;

    private ProductComponent()
    {
        // Required by serialisers / EF materialisation.
    }

    public ProductComponent(string? productId, decimal quantity, string? kind)
    {
        ProductId = Guard.NotNullOrWhiteSpace(productId, "Component product", ProductIdMaxLength);

        if (quantity < MinimumQuantity)
        {
            throw new DomainException($"Component quantity must be at least {MinimumQuantity}.");
        }

        if (quantity > MaxQuantity)
        {
            throw new DomainException($"A single component cannot exceed {MaxQuantity} units.");
        }

        Quantity = Math.Round(quantity, 2, MidpointRounding.AwayFromZero);
        Kind = GuardKind(kind);
    }

    private static string GuardKind(string? kind)
    {
        var normalised = (kind ?? string.Empty).Trim().ToLowerInvariant();

        if (normalised.Length == 0)
        {
            return KindPart;
        }

        // The UI writes "labor" for US shops and "labour" elsewhere; both mean
        // the same pricing kind, and the stored form follows the app's spelling.
        if (normalised == "labor")
        {
            return KindLabour;
        }

        if (!AllowedKinds.Contains(normalised, StringComparer.Ordinal))
        {
            throw new DomainException($"Component kind '{kind}' is not supported (use part, service or labour).");
        }

        return normalised;
    }
}
