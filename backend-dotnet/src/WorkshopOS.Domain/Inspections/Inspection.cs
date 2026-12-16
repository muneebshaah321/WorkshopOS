using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Inspections;

/// <summary>
/// Aggregate root of the Vehicle Inspection module: one performed inspection
/// of a client's vehicle with a 7-category checklist, photo evidence, the
/// inspector's notes and the computed overall outcome. When the inspection
/// detects issues, the workflow stamps the generated estimate and work order
/// ids here (see the Application layer's work-package service).
/// </summary>
public class Inspection : Entity, IAggregateRoot
{
    public const int SequenceNumberMaxLength = 24;
    public const int NotesMaxLength = 2000;
    public const int RecommendationsMaxLength = 2000;
    public const int InspectorIdMaxLength = 64;
    public const int InspectorNameMaxLength = 100;
    public const int ClientNameMaxLength = 140;
    public const int VehicleNameMaxLength = 200;
    public const int MaxPhotos = 8;

    private readonly List<InspectionChecklistItem> _checklist = new();
    private readonly List<string> _photos = new();

    // EF Core persistence seams — Infrastructure serialises these to the JSON checklist / photos columns.
    private List<InspectionChecklistItem> PersistedChecklist
    {
        get => _checklist;
        set
        {
            _checklist.Clear();
            if (value is not null)
            {
                _checklist.AddRange(value);
            }
        }
    }

    private List<string> PersistedPhotos
    {
        get => _photos;
        set
        {
            _photos.Clear();
            if (value is not null)
            {
                _photos.AddRange(value);
            }
        }
    }

    public string SequenceNumber { get; private set; } = default!;
    public Guid ClientId { get; private set; }
    public string ClientName { get; private set; } = default!;
    public Guid VehicleId { get; private set; }
    public string VehicleName { get; private set; } = default!;
    public int? Mileage { get; private set; }
    public string? InspectorId { get; private set; }
    public string? InspectorName { get; private set; }
    public DateTime InspectedAtUtc { get; private set; }
    public IReadOnlyList<InspectionChecklistItem> Checklist => _checklist.AsReadOnly();
    public IReadOnlyList<string> Photos => _photos.AsReadOnly();
    public string? Notes { get; private set; }
    public string? Recommendations { get; private set; }
    public InspectionOverallStatus OverallStatus { get; private set; }
    public Guid? EstimateId { get; private set; }
    public Guid? WorkOrderId { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Inspection()
    {
        // Required by EF Core for materialisation.
    }

    public Inspection(
        string sequenceNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        int? mileage,
        string? inspectorId,
        string? inspectorName,
        DateTime inspectedAtUtc,
        IEnumerable<InspectionChecklistItem> checklist,
        IEnumerable<string>? photos,
        string? notes,
        string? recommendations)
    {
        SetDetails(
            sequenceNumber, clientId, clientName, vehicleId, vehicleName, mileage,
            inspectorId, inspectorName, inspectedAtUtc, checklist, photos, notes, recommendations);
        RecomputeOverall();
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Replaces the inspection's details (the UI's edit form) and recomputes the overall status.</summary>
    public void UpdateDetails(
        int? mileage,
        string? inspectorId,
        string? inspectorName,
        DateTime inspectedAtUtc,
        IEnumerable<InspectionChecklistItem> checklist,
        IEnumerable<string>? photos,
        string? notes,
        string? recommendations)
    {
        SetDetails(
            SequenceNumber, ClientId, ClientName, VehicleId, VehicleName, mileage,
            inspectorId, inspectorName, inspectedAtUtc, checklist, photos, notes, recommendations);
        RecomputeOverall();
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Stamps the ids of the estimate / work order generated from this inspection (workflow links).</summary>
    public void StampLinks(Guid? estimateId, Guid? workOrderId)
    {
        EstimateId = estimateId;
        WorkOrderId = workOrderId;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>True when at least one checklist item failed or needs attention.</summary>
    public bool HasIssues => _checklist.Any(item => item.IsFailed || item.NeedsAttention);

    public int CountFailures => _checklist.Count(item => item.IsFailed);

    public int CountAttentionItems => _checklist.Count(item => item.NeedsAttention);

    /// <summary>Mirrors the UI's computeOverall(): fail wins over attention, attention over all-pass, no assessed items = pending.</summary>
    private void RecomputeOverall()
    {
        var assessed = _checklist.Where(item => item.IsAssessed).ToList();

        OverallStatus = assessed.Any(item => item.IsFailed)
            ? InspectionOverallStatus.Fail
            : assessed.Any(item => item.NeedsAttention)
                ? InspectionOverallStatus.Attention
                : assessed.Count > 0
                    ? InspectionOverallStatus.Pass
                    : InspectionOverallStatus.Pending;
    }

    private void SetDetails(
        string sequenceNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        int? mileage,
        string? inspectorId,
        string? inspectorName,
        DateTime inspectedAtUtc,
        IEnumerable<InspectionChecklistItem> checklist,
        IEnumerable<string>? photos,
        string? notes,
        string? recommendations)
    {
        SequenceNumber = Guard.NotNullOrWhiteSpace(sequenceNumber, "Sequence number", SequenceNumberMaxLength);

        if (clientId == Guid.Empty)
        {
            throw new DomainException("An inspection must reference a client.");
        }

        if (vehicleId == Guid.Empty)
        {
            throw new DomainException("An inspection must reference a vehicle.");
        }

        ClientId = clientId;
        ClientName = Guard.NotNullOrWhiteSpace(clientName, "Client name", ClientNameMaxLength);
        VehicleId = vehicleId;
        VehicleName = Guard.NotNullOrWhiteSpace(vehicleName, "Vehicle name", VehicleNameMaxLength);

        if (mileage.HasValue && mileage.Value < 0)
        {
            throw new DomainException("Mileage cannot be negative.");
        }

        Mileage = mileage;
        InspectorId = Guard.Optional(inspectorId, InspectorIdMaxLength);
        InspectorName = Guard.Optional(inspectorName, InspectorNameMaxLength);
        InspectedAtUtc = inspectedAtUtc.ToUniversalTime();

        var materialisedChecklist = checklist?.ToList() ?? new List<InspectionChecklistItem>();
        if (materialisedChecklist.Count == 0)
        {
            throw new DomainException("An inspection needs at least one checklist item.");
        }

        _checklist.Clear();
        _checklist.AddRange(materialisedChecklist);

        var materialisedPhotos = photos?.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => p.Trim()).ToList()
            ?? new List<string>();
        if (materialisedPhotos.Count > MaxPhotos)
        {
            throw new DomainException($"An inspection can hold at most {MaxPhotos} photos.");
        }

        _photos.Clear();
        _photos.AddRange(materialisedPhotos);

        Notes = Guard.Optional(notes, NotesMaxLength);
        Recommendations = Guard.Optional(recommendations, RecommendationsMaxLength);
    }
}
