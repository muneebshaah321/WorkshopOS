using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Inspections.Workflow;

/// <summary>
/// The Inspection → Estimate → Work Order workflow: when an inspection
/// detects failed / attention items, the workshop needs a priced quotation
/// and a job to perform. This service generates both records in one
/// transaction (the caller saves), links them to the inspection and applies
/// the frontend's exact pricing defaults (tax/discount 0, 14-day validity,
/// high priority when a hard failure exists).
/// </summary>
public interface IInspectionWorkPackageService
{
    /// <summary>Generates the estimate + work order for an inspection and stamps their ids on it. Not persisted — the caller saves.</summary>
    Task<(Estimate Estimate, WorkOrder WorkOrder)> GenerateAsync(Inspection inspection, CancellationToken cancellationToken);
}

public sealed class InspectionWorkPackageService : IInspectionWorkPackageService
{
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;

    public InspectionWorkPackageService(
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository)
    {
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
    }

    public async Task<(Estimate Estimate, WorkOrder WorkOrder)> GenerateAsync(
        Inspection inspection,
        CancellationToken cancellationToken)
    {
        var checklist = inspection.Checklist;
        var fails = inspection.CountFailures;
        var attentions = inspection.CountAttentionItems;

        if (!inspection.HasIssues)
        {
            throw new ConflictException(
                $"Inspection {inspection.SequenceNumber} has no failed or attention items — there is nothing to quote.");
        }

        // 1) Estimate priced from the detected issues.
        var lines = IssuePricingCatalog.BuildLines(checklist)
            .Select(line => new EstimateLine(line.Description, line.Quantity, line.UnitPrice, line.Kind, line.SourceItem, line.Severity))
            .ToList();

        var estimateNumber = await _estimateRepository.NextSequenceNumberAsync(cancellationToken);
        var notes =
            $"Auto-generated from inspection {inspection.SequenceNumber} — {fails} item{(fails == 1 ? string.Empty : "s")} failed, " +
            $"{attentions} need{(attentions == 1 ? "s" : string.Empty)} attention. Review prices before sending to the customer.";

        var estimate = new Estimate(
            estimateNumber,
            inspection.ClientId,
            inspection.ClientName,
            inspection.VehicleId,
            inspection.VehicleName,
            inspection.Id,
            lines,
            taxPercent: 0m,
            discountPercent: 0m,
            EstimateStatus.Pending,
            DateTime.UtcNow.AddDays(14),
            notes);

        await _estimateRepository.AddAsync(estimate, cancellationToken);

        // 2) Work order linked to the inspection + estimate.
        var orderNumber = await _workOrderRepository.NextSequenceNumberAsync(cancellationToken);
        var items = estimate.Lines.Select(line => new WorkOrderItem(line.Description, line.Quantity, line.UnitPrice));
        var workOrderNotes = inspection.Recommendations
            ?? inspection.Notes
            ?? $"From inspection {inspection.SequenceNumber}. Waiting for estimate approval.";

        var workOrder = new WorkOrder(
            orderNumber,
            inspection.ClientId,
            inspection.ClientName,
            inspection.VehicleId,
            inspection.VehicleName,
            inspection.Id,
            estimate.Id,
            technicianId: null,
            technicianName: null,
            items,
            workOrderNotes,
            $"Inspection {inspection.SequenceNumber}",
            WorkOrderStatus.Pending,
            fails > 0 ? WorkOrderPriority.High : WorkOrderPriority.Medium,
            DateTime.UtcNow,
            dueDateUtc: null);

        await _workOrderRepository.AddAsync(workOrder, cancellationToken);

        // 3) Stamp the links on the inspection (same transaction).
        inspection.StampLinks(estimate.Id, workOrder.Id);

        return (estimate, workOrder);
    }
}
