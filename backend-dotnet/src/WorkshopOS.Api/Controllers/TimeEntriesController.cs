using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.TimeTracking.Commands.ChangeTimeEntryStatus;
using WorkshopOS.Application.TimeTracking.Commands.CreateTimeEntry;
using WorkshopOS.Application.TimeTracking.Commands.DeleteTimeEntry;
using WorkshopOS.Application.TimeTracking.Commands.UpdateTimeEntry;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Queries.GetTimeEntries;
using WorkshopOS.Application.TimeTracking.Queries.GetTimeEntryById;
using WorkshopOS.Application.TimeTracking.Queries.GetTimeEntrySummary;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Time ledger endpoints. This is the single source of working hours for the
/// whole workshop: the timesheet page, the job-card stopwatch and the clock
/// in / clock out buttons all write here, and labour costing reads back from
/// it. Lines produced by another workflow, and approved lines, are locked.
/// </summary>
[ApiController]
[Route("api/time-entries")]
[Produces("application/json")]
public sealed class TimeEntriesController : ControllerBase
{
    private readonly ISender _sender;

    public TimeEntriesController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists ledger lines with search, technician / job / action / status / date filters.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<TimeEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<TimeEntryDto>>> GetTimeEntries(
        [FromQuery] GetTimeEntriesQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Hours per technician plus the labour cost of the period.</summary>
    [HttpGet("summary")]
    [ProducesResponseType(typeof(TimeTrackingSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TimeTrackingSummaryDto>> GetSummary(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetTimeEntrySummaryQuery(from, to), cancellationToken));
    }

    /// <summary>Gets one ledger line.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(TimeEntryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TimeEntryDto>> GetTimeEntry(
        string id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetTimeEntryByIdQuery(id), cancellationToken));
    }

    /// <summary>Adds a hand-written line. Pass either minutes or hours.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(TimeEntryDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<TimeEntryDto>> CreateTimeEntry(
        CreateTimeEntryRequest request,
        CancellationToken cancellationToken)
    {
        var entry = await _sender.Send(
            new CreateTimeEntryCommand(
                request.Id,
                request.EmployeeId,
                request.EmployeeName,
                request.Action,
                request.JobCardId,
                request.JobRef,
                request.Notes,
                request.DurationMinutes,
                request.Hours,
                request.StartedAtUtc,
                request.Date,
                request.Status),
            cancellationToken);

        return CreatedAtAction(nameof(GetTimeEntry), new { id = entry.Id }, entry);
    }

    /// <summary>Corrects an unapproved, hand-written line.</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(TimeEntryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<TimeEntryDto>> UpdateTimeEntry(
        string id,
        UpdateTimeEntryRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new UpdateTimeEntryCommand(
                id,
                request.EmployeeId,
                request.EmployeeName,
                request.JobCardId,
                request.JobRef,
                request.Notes,
                request.DurationMinutes,
                request.Hours,
                request.StartedAtUtc,
                request.Date),
            cancellationToken));
    }

    /// <summary>Approves, rejects or reopens a line. Approval locks it.</summary>
    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(TimeEntryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<TimeEntryDto>> ChangeStatus(
        string id,
        ChangeTimeEntryStatusRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new ChangeTimeEntryStatusCommand(id, request.Status),
            cancellationToken));
    }

    /// <summary>Deletes a hand-written, unreviewed line.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> DeleteTimeEntry(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteTimeEntryCommand(id), cancellationToken);
        return NoContent();
    }
}
