using WorkshopOS.Application.VehicleExits.DTOs;
using WorkshopOS.Domain.VehicleExits;

namespace WorkshopOS.Application.VehicleExits.Mappings;

public static class VehicleExitMappings
{
    public static VehicleExitDto ToDto(this VehicleExit e)
    {
        return new VehicleExitDto(
            e.Id,
            e.GatePassNumber,
            e.ClientId,
            e.ClientId,
            e.ClientName,
            e.VehicleId,
            e.VehicleId,
            e.VehicleName,
            e.Status,
            e.RepairsCompleted,
            e.FinalInspectionDone,
            e.CustomerApproval,
            e.InvoiceSettled,
            e.DocumentsReady,
            e.ReplacedPartsReturned,
            e.ProblemsReported,
            e.RepairSummaryShared,
            e.WarrantyExplained,
            e.CustomerHandoverConfirmed,
            e.RepairSummary,
            e.ReportedProblems,
            e.WarrantyNotes,
            e.HandoverNotes,
            e.Notes,
            e.ExitDate,
            e.DeliveredAt,
            e.IsDemo,
            e.CreatedAtUtc,
            e.UpdatedAtUtc);
    }
}

