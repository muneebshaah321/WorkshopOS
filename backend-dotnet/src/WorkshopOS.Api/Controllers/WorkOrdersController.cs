using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.WorkOrders.Commands.ChangeWorkOrderStatus;
using WorkshopOS.Application.WorkOrders.Commands.CreateWorkOrder;
using WorkshopOS.Application.WorkOrders.Commands.DeleteWorkOrder;
using WorkshopOS.Application.WorkOrders.Commands.UpdateWorkOrder;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Queries.GetWorkOrderById;
using WorkshopOS.Application.WorkOrders.Queries.GetWorkOrders;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Work order module endpoints: workshop job CRUD, quick status transitions
/// (PATCH /status) and parts consumption is handled by the frontend inventory
/// adapter. All requests are dispatched through MediatR (CQRS).
/// </summary>
[ApiController]
[Route("api/work-orders")]
[Produces("application/json")]
public sealed class WorkOrdersController : ControllerBase
{
    private readonly ISender _sender;

    public WorkOrdersController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists work orders with search, filters and paging.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<WorkOrderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<WorkOrderDto>>> GetWorkOrders(
        [FromQuery] GetWorkOrdersQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Gets a single work order with all items and the total.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(WorkOrderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<WorkOrderDto>> GetWorkOrderById(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetWorkOrderByIdQuery(id), cancellationToken));
    }

    /// <summary>Creates a work order. Returns 201 with the created job.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(WorkOrderDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<WorkOrderDto>> CreateWorkOrder(
        CreateWorkOrderRequest request,
        CancellationToken cancellationToken)
    {
        var workOrder = await _sender.Send(
            new CreateWorkOrderCommand(
                request.ClientId,
                request.VehicleId,
                request.InspectionId,
                request.EstimateId,
                request.Technician,
                request.TechnicianName,
                request.Status,
                request.Priority,
                request.Notes,
                request.PackageName,
                MapItems(request.Items),
                request.StartDate,
                request.DueDate),
            cancellationToken);

        return CreatedAtAction(nameof(GetWorkOrderById), new { id = workOrder.Id }, workOrder);
    }

    /// <summary>Replaces a work order's details and items. Terminal states reject further transitions.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(WorkOrderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<WorkOrderDto>> UpdateWorkOrder(
        Guid id,
        UpdateWorkOrderRequest request,
        CancellationToken cancellationToken)
    {
        var workOrder = await _sender.Send(
            new UpdateWorkOrderCommand(
                id,
                request.Technician,
                request.TechnicianName,
                MapItems(request.Items),
                request.Notes,
                request.PackageName,
                request.Priority,
                request.Status,
                request.StartDate,
                request.DueDate),
            cancellationToken);

        return Ok(workOrder);
    }

    /// <summary>Quick status action (Start, Complete, Cancel). Completing stamps the completion time.</summary>
    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(WorkOrderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<WorkOrderDto>> ChangeStatus(
        Guid id,
        ChangeWorkOrderStatusRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new ChangeWorkOrderStatusCommand(id, request.Status, request.CancelledReason),
            cancellationToken));
    }

    /// <summary>Deletes a work order.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteWorkOrder(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteWorkOrderCommand(id), cancellationToken);
        return NoContent();
    }

    private static IReadOnlyList<WorkOrderItemInput> MapItems(
        IReadOnlyList<WorkOrderItemRequest>? items)
    {
        if (items is null || items.Count == 0)
        {
            return [];
        }

        return items
            .Select(item => new WorkOrderItemInput(
                item.Name,
                item.Quantity,
                item.Price))
            .ToList();
    }
}
