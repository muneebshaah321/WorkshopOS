using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Mappings;

internal static class WorkOrderMappings
{
    public static WorkOrderDto ToWorkOrderDto(this WorkOrder workOrder) => new(
        workOrder.Id,
        workOrder.OrderNumber,
        workOrder.OrderNumber,
        workOrder.ClientId,
        workOrder.VehicleId,
        workOrder.ClientName,
        workOrder.VehicleName,
        workOrder.InspectionId,
        workOrder.EstimateId,
        workOrder.TechnicianId,
        workOrder.TechnicianName,
        workOrder.Status.ToLabel(),
        workOrder.Priority.ToLabel(),
        workOrder.Notes,
        workOrder.PackageName,
        workOrder.Items.Select(item => new WorkOrderItemDto(
            item.Name,
            item.Quantity,
            item.Price,
            item.TotalPrice)).ToList(),
        workOrder.TotalAmount,
        workOrder.TotalAmount,
        workOrder.StartDateUtc,
        workOrder.DueDateUtc,
        workOrder.ApprovedAtUtc,
        workOrder.CompletedAtUtc,
        workOrder.CancelledReason,
        workOrder.CreatedAtUtc,
        workOrder.UpdatedAtUtc);
}
