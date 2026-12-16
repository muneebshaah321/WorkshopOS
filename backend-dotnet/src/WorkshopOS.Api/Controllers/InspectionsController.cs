using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Inspections.Commands.CreateInspection;
using WorkshopOS.Application.Inspections.Commands.DeleteInspection;
using WorkshopOS.Application.Inspections.Commands.GenerateWorkPackage;
using WorkshopOS.Application.Inspections.Commands.StampInspectionLinks;
using WorkshopOS.Application.Inspections.Commands.UpdateInspection;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Queries.GetInspectionById;
using WorkshopOS.Application.Inspections.Queries.GetInspections;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Inspection module endpoints: checklist CRUD plus the atomic
/// inspection → estimate → work order generation endpoint. All requests are
/// dispatched through MediatR (CQRS).
/// </summary>
[ApiController]
[Route("api/inspections")]
[Produces("application/json")]
public sealed class InspectionsController : ControllerBase
{
    private readonly ISender _sender;

    public InspectionsController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists inspections with search, filters and paging.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<InspectionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<InspectionDto>>> GetInspections(
        [FromQuery] GetInspectionsQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Gets a single inspection with its checklist.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(InspectionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InspectionDto>> GetInspectionById(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetInspectionByIdQuery(id), cancellationToken));
    }

    /// <summary>
    /// Records an inspection. Inspections with failed/attention items get an
    /// estimate and a work order generated atomically in the same transaction.
    /// Returns 201 with the full workflow result.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(InspectionWorkflowResultDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InspectionWorkflowResultDto>> CreateInspection(
        CreateInspectionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new CreateInspectionCommand(
                request.ClientId,
                request.VehicleId,
                request.Mileage,
                request.Inspector,
                request.InspectorName,
                request.InspectedAt,
                MapChecklist(request.Checklist),
                request.Photos,
                request.Notes,
                request.Recommendations,
                request.SuppressWorkflowAutomation),
            cancellationToken);

        return CreatedAtAction(
            nameof(GetInspectionById),
            new { id = result.Inspection.Id },
            result);
    }

    /// <summary>
    /// Replaces an inspection's checklist and details. When the checklist now
    /// has issues and no estimate was generated yet, one is created.
    /// </summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(InspectionWorkflowResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InspectionWorkflowResultDto>> UpdateInspection(
        Guid id,
        UpdateInspectionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new UpdateInspectionCommand(
                id,
                request.Mileage,
                request.Inspector,
                request.InspectorName,
                request.InspectedAt,
                MapChecklist(request.Checklist),
                request.Photos,
                request.Notes,
                request.Recommendations),
            cancellationToken);

        return Ok(result);
    }

    /// <summary>
    /// Generates the estimate + work order package for an inspection with
    /// issues. Idempotent: returns the existing links when already generated.
    /// </summary>
    [HttpPost("{id:guid}/generate-work-package")]
    [ProducesResponseType(typeof(InspectionWorkflowResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<InspectionWorkflowResultDto>> GenerateWorkPackage(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new GenerateWorkPackageCommand(id),
            cancellationToken));
    }

    /// <summary>
    /// Records the estimate / work order links for an inspection. Used by the
    /// frontend adapter when the estimate is created before the links are known.
    /// </summary>
    [HttpPatch("{id:guid}/links")]
    [ProducesResponseType(typeof(InspectionWorkflowResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InspectionWorkflowResultDto>> StampLinks(
        Guid id,
        StampInspectionLinksRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new StampInspectionLinksCommand(id, request.EstimateId, request.WorkOrderId),
            cancellationToken));
    }

    /// <summary>Deletes an inspection (linked estimates/work orders are not deleted).</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteInspection(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteInspectionCommand(id), cancellationToken);
        return NoContent();
    }

    private static IReadOnlyList<ChecklistItemInput> MapChecklist(
        IReadOnlyList<ChecklistItemRequest>? checklist)
    {
        if (checklist is null || checklist.Count == 0)
        {
            return [];
        }

        return checklist
            .Select(item => new ChecklistItemInput(
                item.Label,
                item.Category,
                item.Status,
                item.Notes))
            .ToList();
    }
}
