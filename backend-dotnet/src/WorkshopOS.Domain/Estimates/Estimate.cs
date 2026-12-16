using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Estimates;

/// <summary>
/// Aggregate root of the Estimate module: a priced quotation for one of a
/// client's vehicles, optionally generated from an inspection. Owns its
/// lines and all money maths (frontend-identical formula: discount applies
/// to the subtotal, tax applies to the discounted subtotal).
/// Once approved or declined the estimate is read-only; the decision also
/// drives the linked work order (Application layer).
/// </summary>
public class Estimate : Entity, IAggregateRoot
{
    public const int EstimateNumberMaxLength = 24;
    public const int NotesMaxLength = 1000;
    public const int ClientNameMaxLength = 140;
    public const int VehicleNameMaxLength = 200;

    private readonly List<EstimateLine> _lines = new();

    // EF Core persistence seam — Infrastructure serialises this to the JSON lines column.
    private List<EstimateLine> PersistedLines
    {
        get => _lines;
        set
        {
            _lines.Clear();
            if (value is not null)
            {
                _lines.AddRange(value);
            }
        }
    }

    public string EstimateNumber { get; private set; } = default!;
    public Guid ClientId { get; private set; }
    public string ClientName { get; private set; } = default!;
    public Guid VehicleId { get; private set; }
    public string VehicleName { get; private set; } = default!;
    public Guid? InspectionId { get; private set; }
    public IReadOnlyList<EstimateLine> Lines => _lines.AsReadOnly();
    public decimal TaxPercent { get; private set; }
    public decimal DiscountPercent { get; private set; }
    public EstimateStatus Status { get; private set; }
    public DateTime? ValidUntilUtc { get; private set; }
    public string? Notes { get; private set; }
    public DateTime? ApprovedAtUtc { get; private set; }
    public DateTime? DeclinedAtUtc { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Estimate()
    {
        // Required by EF Core for materialisation.
    }

    public Estimate(
        string estimateNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        Guid? inspectionId,
        IEnumerable<EstimateLine> lines,
        decimal taxPercent,
        decimal discountPercent,
        EstimateStatus status,
        DateTime? validUntilUtc,
        string? notes)
    {
        EstimateNumber = Guard.NotNullOrWhiteSpace(estimateNumber, "Estimate number", EstimateNumberMaxLength);

        if (clientId == Guid.Empty)
        {
            throw new DomainException("An estimate must reference a client.");
        }

        if (vehicleId == Guid.Empty)
        {
            throw new DomainException("An estimate must reference a vehicle.");
        }

        ClientId = clientId;
        ClientName = Guard.NotNullOrWhiteSpace(clientName, "Client name", ClientNameMaxLength);
        VehicleId = vehicleId;
        VehicleName = Guard.NotNullOrWhiteSpace(vehicleName, "Vehicle name", VehicleNameMaxLength);
        InspectionId = inspectionId == Guid.Empty ? null : inspectionId;

        ReplaceLines(lines);
        SetAdjustments(taxPercent, discountPercent);
        Status = status;
        ValidUntilUtc = validUntilUtc?.ToUniversalTime();
        Notes = Guard.Optional(notes, NotesMaxLength);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>True once the customer decision has been recorded — the estimate becomes read-only.</summary>
    public bool IsReadOnly => EstimateStatusMapper.IsReadOnly(Status);

    /// <summary>Replaces the lines and metadata (the UI's edit form). Blocked once approved / declined.</summary>
    public void UpdateDetails(
        IEnumerable<EstimateLine> lines,
        decimal taxPercent,
        decimal discountPercent,
        EstimateStatus status,
        DateTime? validUntilUtc,
        string? notes)
    {
        if (IsReadOnly)
        {
            throw new DomainException($"Estimate {EstimateNumber} has already been {Status.ToLabel().ToLowerInvariant()} and can no longer be edited.");
        }

        ReplaceLines(lines);
        SetAdjustments(taxPercent, discountPercent);
        Status = status;
        ValidUntilUtc = validUntilUtc?.ToUniversalTime();
        Notes = Guard.Optional(notes, NotesMaxLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Records customer approval. Idempotent-guard: cannot approve twice or approve a declined estimate.</summary>
    public void Approve()
    {
        if (IsReadOnly)
        {
            throw new DomainException($"Estimate {EstimateNumber} has already been {Status.ToLabel().ToLowerInvariant()}.");
        }

        Status = EstimateStatus.Approved;
        ApprovedAtUtc = DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Records the customer declining the quote.</summary>
    public void Decline()
    {
        if (IsReadOnly)
        {
            throw new DomainException($"Estimate {EstimateNumber} has already been {Status.ToLabel().ToLowerInvariant()}.");
        }

        Status = EstimateStatus.Declined;
        DeclinedAtUtc = DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public decimal Subtotal => Math.Round(_lines.Sum(line => line.LineTotal), 2, MidpointRounding.AwayFromZero);

    public decimal DiscountAmount => Math.Round(Subtotal * DiscountPercent / 100m, 2, MidpointRounding.AwayFromZero);

    public decimal TaxAmount => Math.Round((Subtotal - DiscountAmount) * TaxPercent / 100m, 2, MidpointRounding.AwayFromZero);

    /// <summary>Grand total: subtotal minus discount plus tax (frontend-identical formula).</summary>
    public decimal Total => Math.Round(Subtotal - DiscountAmount + TaxAmount, 2, MidpointRounding.AwayFromZero);

    private void ReplaceLines(IEnumerable<EstimateLine> lines)
    {
        var materialised = lines?.ToList() ?? new List<EstimateLine>();
        if (materialised.Count == 0)
        {
            throw new DomainException("An estimate needs at least one line.");
        }

        _lines.Clear();
        _lines.AddRange(materialised);
    }

    private void SetAdjustments(decimal taxPercent, decimal discountPercent)
    {
        if (taxPercent < 0 || taxPercent > 100)
        {
            throw new DomainException("Tax percent must be between 0 and 100.");
        }

        if (discountPercent < 0 || discountPercent > 100)
        {
            throw new DomainException("Discount percent must be between 0 and 100.");
        }

        TaxPercent = Math.Round(taxPercent, 2);
        DiscountPercent = Math.Round(discountPercent, 2);
    }
}
