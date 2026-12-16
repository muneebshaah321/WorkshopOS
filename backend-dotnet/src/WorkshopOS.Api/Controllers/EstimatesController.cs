using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Estimates.Commands.ApproveEstimate;
using WorkshopOS.Application.Estimates.Commands.CreateEstimate;
using WorkshopOS.Application.Estimates.Commands.DeclineEstimate;
using WorkshopOS.Application.Estimates.Commands.DeleteEstimate;
using WorkshopOS.Application.Estimates.Commands.UpdateEstimate;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Queries.GetEstimateById;
using WorkshopOS.Application.Estimates.Queries.GetEstimateStats;
using WorkshopOS.Application.Estimates.Queries.GetEstimates;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Estimate module endpoints: estimate CRUD, totals calculation and the
/// approve/decline workflow (approving pushes the linked open work order to
/// "In Progress"; declining cancels it). All requests are dispatched through
/// MediatR (CQRS).
/// </summary>
[ApiController]
[Route("api/estimates")]
[Produces("application/json")]
public sealed class EstimatesController : ControllerBase
{
    private readonly ISender _sender;

    public EstimatesController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists estimates with search, filters and paging.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<EstimateDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<EstimateDto>>> GetEstimates(
        [FromQuery] GetEstimatesQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Estimate stats for the dashboard cards (count, pending, approved, quoted value).</summary>
    [HttpGet("stats")]
    [ProducesResponseType(typeof(EstimateStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<EstimateStatsDto>> GetStats(CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetEstimateStatsQuery(), cancellationToken));
    }

    /// <summary>Gets a single estimate with all lines and totals.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(EstimateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EstimateDto>> GetEstimateById(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetEstimateByIdQuery(id), cancellationToken));
    }

    /// <summary>Creates an estimate. Returns 201 with the calculated totals.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(EstimateDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<EstimateDto>> CreateEstimate(
        CreateEstimateRequest request,
        CancellationToken cancellationToken)
    {
        var estimate = await _sender.Send(
            new CreateEstimateCommand(
                request.ClientId,
                request.VehicleId,
                request.InspectionId,
                MapLines(request.Lines),
                request.TaxPercent,
                request.DiscountPercent,
                request.Status,
                request.ValidUntil,
                request.Notes),
            cancellationToken);

        return CreatedAtAction(nameof(GetEstimateById), new { id = estimate.Id }, estimate);
    }

    /// <summary>Replaces an estimate's lines, percentages and metadata. Approved/declined estimates are locked.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(EstimateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<EstimateDto>> UpdateEstimate(
        Guid id,
        UpdateEstimateRequest request,
        CancellationToken cancellationToken)
    {
        var estimate = await _sender.Send(
            new UpdateEstimateCommand(
                id,
                MapLines(request.Lines),
                request.TaxPercent,
                request.DiscountPercent,
                request.Status,
                request.ValidUntil,
                request.Notes),
            cancellationToken);

        return Ok(estimate);
    }

    /// <summary>
    /// Approves an estimate. The linked open work order moves to "In Progress".
    /// Returns the decision result with both documents.
    /// </summary>
    [HttpPost("{id:guid}/approve")]
    [ProducesResponseType(typeof(EstimateDecisionResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EstimateDecisionResultDto>> ApproveEstimate(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new ApproveEstimateCommand(id), cancellationToken));
    }

    /// <summary>
    /// Declines an estimate. The linked open work order is cancelled with the
    /// reason "Estimate declined". Returns the decision result with both documents.
    /// </summary>
    [HttpPost("{id:guid}/decline")]
    [ProducesResponseType(typeof(EstimateDecisionResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EstimateDecisionResultDto>> DeclineEstimate(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new DeclineEstimateCommand(id), cancellationToken));
    }

    /// <summary>Deletes an estimate.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteEstimate(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteEstimateCommand(id), cancellationToken);
        return NoContent();
    }

    private static IReadOnlyList<EstimateLineInput> MapLines(
        IReadOnlyList<EstimateLineRequest>? lines)
    {
        if (lines is null || lines.Count == 0)
        {
            return [];
        }

        return lines
            .Select(line => new EstimateLineInput(
                line.Description,
                line.Quantity,
                line.UnitPrice,
                line.Kind,
                line.SourceItem,
                line.Severity))
            .ToList();
    }
}
