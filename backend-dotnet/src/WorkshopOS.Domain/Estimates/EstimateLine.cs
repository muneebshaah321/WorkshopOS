using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Estimates;

/// <summary>
/// One priced line of an estimate (part of the Estimate aggregate, persisted
/// as a JSON column). The line kind is exchanged with the frontend as one of
/// the lowercase strings "part" / "service" / "labour" / "other".
/// SourceItem and severity are set on lines generated from inspection
/// findings so the workshop can trace every price back to a checklist item.
/// </summary>
public sealed class EstimateLine
{
    public const int DescriptionMaxLength = 300;
    public const int SourceItemMaxLength = 150;
    public const int SeverityMaxLength = 20;
    public const decimal MaxQuantity = 100_000m;

    public const string KindPart = "part";
    public const string KindService = "service";
    public const string KindLabour = "labour";
    public const string KindOther = "other";

    private static readonly IReadOnlyList<string> AllowedKinds = new[] { KindPart, KindService, KindLabour, KindOther };

    public string Description { get; private set; } = default!;
    public decimal Quantity { get; private set; }
    public decimal UnitPrice { get; private set; }
    public string Kind { get; private set; } = KindOther;
    public string? SourceItem { get; private set; }
    public string? Severity { get; private set; }

    private EstimateLine()
    {
        // Required by serialisers / EF materialisation.
    }

    public EstimateLine(
        string description,
        decimal quantity,
        decimal unitPrice,
        string? kind,
        string? sourceItem,
        string? severity)
    {
        Description = Guard.NotNullOrWhiteSpace(description, "Line description", DescriptionMaxLength);

        if (quantity <= 0 || quantity > MaxQuantity)
        {
            throw new DomainException("Line quantity must be greater than zero.");
        }

        if (unitPrice < 0)
        {
            throw new DomainException("Line unit price cannot be negative.");
        }

        Quantity = Math.Round(quantity, 2);
        UnitPrice = Math.Round(unitPrice, 2);
        Kind = GuardKind(kind);
        SourceItem = Guard.Optional(sourceItem, SourceItemMaxLength);
        Severity = Guard.Optional(severity, SeverityMaxLength);
    }

    /// <summary>Extended amount for this line, rounded to 2 decimals like the frontend's round2().</summary>
    public decimal LineTotal => Math.Round(Quantity * UnitPrice, 2, MidpointRounding.AwayFromZero);

    private static string GuardKind(string? kind)
    {
        var normalised = (kind ?? string.Empty).Trim().ToLowerInvariant();

        if (normalised.Length == 0)
        {
            return KindOther;
        }

        if (!AllowedKinds.Contains(normalised))
        {
            throw new DomainException($"Line kind '{kind}' is not supported (use part, service, labour or other).");
        }

        return normalised;
    }
}
