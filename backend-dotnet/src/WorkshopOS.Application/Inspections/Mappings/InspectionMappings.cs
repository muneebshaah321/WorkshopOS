using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Inspections.Mappings;

internal static class InspectionMappings
{
    public static InspectionDto ToDto(this Inspection inspection) => new(
        inspection.Id,
        inspection.SequenceNumber,
        inspection.ClientId,
        inspection.VehicleId,
        inspection.ClientName,
        inspection.VehicleName,
        inspection.Mileage,
        inspection.InspectorId,
        inspection.InspectorName,
        inspection.InspectedAtUtc,
        inspection.Checklist.Select(item => new ChecklistItemDto(
            item.Label,
            item.Category,
            item.Status.ToCode(),
            item.Notes)).ToList(),
        inspection.Photos.ToList(),
        inspection.Notes,
        inspection.Recommendations,
        inspection.OverallStatus.ToCode(),
        inspection.EstimateId,
        inspection.WorkOrderId,
        inspection.HasIssues,
        inspection.CountFailures,
        inspection.CountAttentionItems,
        inspection.CreatedAtUtc,
        inspection.UpdatedAtUtc);
}
