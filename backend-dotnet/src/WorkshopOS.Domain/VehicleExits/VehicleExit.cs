using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.VehicleExits;

public class VehicleExit : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int GatePassNumberMaxLength = 40;
    public const int ClientIdMaxLength = 64;
    public const int VehicleIdMaxLength = 64;
    public const int StatusMaxLength = 40;

    public string GatePassNumber { get; private set; } = default!;
    public string ClientId { get; private set; } = default!;
    public string? ClientName { get; private set; }
    public string VehicleId { get; private set; } = default!;
    public string? VehicleName { get; private set; }
    public string Status { get; private set; } = "In Progress";

    // Checklist fields
    public bool RepairsCompleted { get; private set; }
    public bool FinalInspectionDone { get; private set; }
    public bool CustomerApproval { get; private set; }
    public bool InvoiceSettled { get; private set; }
    public bool DocumentsReady { get; private set; }
    public bool ReplacedPartsReturned { get; private set; }
    public bool ProblemsReported { get; private set; }
    public bool RepairSummaryShared { get; private set; }
    public bool WarrantyExplained { get; private set; }
    public bool CustomerHandoverConfirmed { get; private set; }

    // Summary notes
    public string? RepairSummary { get; private set; }
    public string? ReportedProblems { get; private set; }
    public string? WarrantyNotes { get; private set; }
    public string? HandoverNotes { get; private set; }
    public string? Notes { get; private set; }

    public DateTime ExitDate { get; private set; }
    public DateTime? DeliveredAt { get; private set; }
    public bool IsDemo { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private VehicleExit() { }

    public VehicleExit(
        string? id,
        string gatePassNumber,
        string clientId,
        string? clientName,
        string vehicleId,
        string? vehicleName,
        string? status,
        bool repairsCompleted,
        bool finalInspectionDone,
        bool customerApproval,
        bool invoiceSettled,
        bool documentsReady,
        bool replacedPartsReturned,
        bool problemsReported,
        bool repairSummaryShared,
        bool warrantyExplained,
        bool customerHandoverConfirmed,
        string? repairSummary,
        string? reportedProblems,
        string? warrantyNotes,
        string? handoverNotes,
        string? notes,
        DateTime? exitDate,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Vehicle exit id cannot exceed {IdMaxLength} characters.");
        GatePassNumber = Guard.NotNullOrWhiteSpace(gatePassNumber, "Gate pass number", GatePassNumberMaxLength);
        ClientId = Guard.NotNullOrWhiteSpace(clientId, "Client", ClientIdMaxLength);
        ClientName = clientName;
        VehicleId = Guard.NotNullOrWhiteSpace(vehicleId, "Vehicle", VehicleIdMaxLength);
        VehicleName = vehicleName;
        Status = string.IsNullOrWhiteSpace(status) ? "In Progress" : status.Trim();

        RepairsCompleted = repairsCompleted;
        FinalInspectionDone = finalInspectionDone;
        CustomerApproval = customerApproval;
        InvoiceSettled = invoiceSettled;
        DocumentsReady = documentsReady;
        ReplacedPartsReturned = replacedPartsReturned;
        ProblemsReported = problemsReported;
        RepairSummaryShared = repairSummaryShared;
        WarrantyExplained = warrantyExplained;
        CustomerHandoverConfirmed = customerHandoverConfirmed;

        RepairSummary = string.IsNullOrWhiteSpace(repairSummary) ? null : repairSummary.Trim();
        ReportedProblems = string.IsNullOrWhiteSpace(reportedProblems) ? null : reportedProblems.Trim();
        WarrantyNotes = string.IsNullOrWhiteSpace(warrantyNotes) ? null : warrantyNotes.Trim();
        HandoverNotes = string.IsNullOrWhiteSpace(handoverNotes) ? null : handoverNotes.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        ExitDate = exitDate ?? DateTime.UtcNow;
        IsDemo = isDemo;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(
        string clientId,
        string? clientName,
        string vehicleId,
        string? vehicleName,
        string? status,
        bool repairsCompleted,
        bool finalInspectionDone,
        bool customerApproval,
        bool invoiceSettled,
        bool documentsReady,
        bool replacedPartsReturned,
        bool problemsReported,
        bool repairSummaryShared,
        bool warrantyExplained,
        bool customerHandoverConfirmed,
        string? repairSummary,
        string? reportedProblems,
        string? warrantyNotes,
        string? handoverNotes,
        string? notes,
        DateTime? exitDate,
        bool isDemo)
    {
        ClientId = Guard.NotNullOrWhiteSpace(clientId, "Client", ClientIdMaxLength);
        ClientName = clientName;
        VehicleId = Guard.NotNullOrWhiteSpace(vehicleId, "Vehicle", VehicleIdMaxLength);
        VehicleName = vehicleName;
        if (!string.IsNullOrWhiteSpace(status))
        {
            Status = status.Trim();
            if ((Status.Equals("Delivered", StringComparison.OrdinalIgnoreCase) ||
                 Status.Equals("Completed", StringComparison.OrdinalIgnoreCase)) && DeliveredAt is null)
            {
                DeliveredAt = DateTime.UtcNow;
            }
        }

        RepairsCompleted = repairsCompleted;
        FinalInspectionDone = finalInspectionDone;
        CustomerApproval = customerApproval;
        InvoiceSettled = invoiceSettled;
        DocumentsReady = documentsReady;
        ReplacedPartsReturned = replacedPartsReturned;
        ProblemsReported = problemsReported;
        RepairSummaryShared = repairSummaryShared;
        WarrantyExplained = warrantyExplained;
        CustomerHandoverConfirmed = customerHandoverConfirmed;

        RepairSummary = string.IsNullOrWhiteSpace(repairSummary) ? null : repairSummary.Trim();
        ReportedProblems = string.IsNullOrWhiteSpace(reportedProblems) ? null : reportedProblems.Trim();
        WarrantyNotes = string.IsNullOrWhiteSpace(warrantyNotes) ? null : warrantyNotes.Trim();
        HandoverNotes = string.IsNullOrWhiteSpace(handoverNotes) ? null : handoverNotes.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        if (exitDate.HasValue) ExitDate = exitDate.Value;
        IsDemo = isDemo;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkDelivered(DateTime? when = null)
    {
        Status = "Delivered";
        CustomerHandoverConfirmed = true;
        DeliveredAt = when ?? DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

