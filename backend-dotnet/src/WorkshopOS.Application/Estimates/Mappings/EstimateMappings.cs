using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Mappings;

internal static class EstimateMappings
{
    public static EstimateDto ToDto(this Estimate estimate) => new(
        estimate.Id,
        estimate.EstimateNumber,
        estimate.EstimateNumber,
        estimate.ClientId,
        estimate.VehicleId,
        estimate.ClientName,
        estimate.VehicleName,
        estimate.InspectionId,
        estimate.Lines.Select(line => new EstimateLineDto(
            line.Description,
            line.Quantity,
            line.UnitPrice,
            line.Kind,
            line.SourceItem,
            line.Severity,
            line.LineTotal)).ToList(),
        estimate.TaxPercent,
        estimate.DiscountPercent,
        estimate.Subtotal,
        estimate.DiscountAmount,
        estimate.TaxAmount,
        estimate.Total,
        estimate.Status.ToLabel(),
        estimate.ValidUntilUtc,
        estimate.Notes,
        estimate.ApprovedAtUtc,
        estimate.DeclinedAtUtc,
        estimate.CreatedAtUtc,
        estimate.UpdatedAtUtc);
}
