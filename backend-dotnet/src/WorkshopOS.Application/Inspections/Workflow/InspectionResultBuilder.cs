using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Mappings;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Inspections.Workflow;

/// <summary>Assembles the composite inspection result (inspection + linked estimate / work order) returned by the workflow endpoints.</summary>
internal static class InspectionResultBuilder
{
    public static async Task<InspectionWorkflowResultDto> BuildAsync(
        Inspection inspection,
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        CancellationToken cancellationToken)
    {
        EstimateDto? estimateDto = null;
        WorkOrderDto? workOrderDto = null;

        if (inspection.EstimateId is { } estimateId)
        {
            estimateDto = (await estimateRepository.GetByIdAsync(estimateId, cancellationToken))?.ToDto();
        }

        if (inspection.WorkOrderId is { } workOrderId)
        {
            workOrderDto = (await workOrderRepository.GetByIdAsync(workOrderId, cancellationToken))?.ToWorkOrderDto();
        }

        return new InspectionWorkflowResultDto(inspection.ToDto(), estimateDto, workOrderDto);
    }
}
