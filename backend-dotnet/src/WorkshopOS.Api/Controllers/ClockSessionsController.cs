using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.TimeTracking.Commands.CancelClockSession;
using WorkshopOS.Application.TimeTracking.Commands.DeleteClockSession;
using WorkshopOS.Application.TimeTracking.Commands.EndClockSession;
using WorkshopOS.Application.TimeTracking.Commands.StartClockSession;
using WorkshopOS.Application.TimeTracking.Commands.UpdateClockSession;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Queries.GetClockSessionById;
using WorkshopOS.Application.TimeTracking.Queries.GetClockSessions;
using WorkshopOS.Application.TimeTracking.Queries.GetOpenClockSession;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Attendance endpoints. A technician can hold only one open session; closing
/// one books its worked minutes into the time ledger and returns both objects,
/// so the floor view never has to guess what the shift cost.
/// </summary>
[ApiController]
[Route("api/clock-sessions")]
[Produces("application/json")]
public sealed class ClockSessionsController : ControllerBase
{
    private readonly ISender _sender;

    public ClockSessionsController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists sessions; open ones sort first so the floor view leads with who is working.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ClockSessionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ClockSessionDto>>> GetClockSessions(
        [FromQuery] GetClockSessionsQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>The session a technician is currently inside, or null when they are not clocked in.</summary>
    [HttpGet("open")]
    [ProducesResponseType(typeof(ClockSessionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClockSessionDto>> GetOpen(
        [FromQuery] string technicianId,
        CancellationToken cancellationToken)
    {
        var session = await _sender.Send(new GetOpenClockSessionQuery(technicianId), cancellationToken);
        return session is null ? NotFound() : Ok(session);
    }

    /// <summary>Gets one session by key.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ClockSessionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClockSessionDto>> GetClockSession(
        string id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetClockSessionByIdQuery(id), cancellationToken));
    }

    /// <summary>Clocks a technician in. Refused while they are already on the floor.</summary>
    [HttpPost("start")]
    [ProducesResponseType(typeof(ClockSessionDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ClockSessionDto>> Start(
        StartClockSessionRequest request,
        CancellationToken cancellationToken)
    {
        var session = await _sender.Send(
            new StartClockSessionCommand(
                request.TechnicianId,
                request.JobCardId,
                request.JobRef,
                request.Notes,
                request.StartedAtUtc),
            cancellationToken);

        return CreatedAtAction(nameof(GetClockSessions), new { technicianId = session.TechnicianId }, session);
    }

    /// <summary>
    /// Clocks out. The session may be addressed by its id in the route or in
    /// the body; when neither is given the technician's open session closes.
    /// </summary>
    [HttpPost("end")]
    [ProducesResponseType(typeof(ClockOutResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ClockOutResultDto>> End(
        EndClockSessionRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new EndClockSessionCommand(
                request.SessionId,
                request.TechnicianId,
                request.EndedAtUtc,
                request.BreakMinutes,
                request.Notes),
            cancellationToken));
    }

    /// <summary>Clocks out the session named in the route.</summary>
    [HttpPost("{id}/end")]
    [ProducesResponseType(typeof(ClockOutResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ClockOutResultDto>> EndById(
        string id,
        EndClockSessionRequest? request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new EndClockSessionCommand(
                id,
                request?.TechnicianId,
                request?.EndedAtUtc,
                request?.BreakMinutes,
                request?.Notes),
            cancellationToken));
    }

    /// <summary>Moves an open session to another job or records break time.</summary>
    [HttpPatch("{id}")]
    [ProducesResponseType(typeof(ClockSessionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ClockSessionDto>> Update(
        string id,
        UpdateClockSessionRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new UpdateClockSessionCommand(
                id,
                request.JobCardId,
                request.JobRef,
                request.BreakMinutes,
                request.Notes),
            cancellationToken));
    }

    /// <summary>Drops an accidental clock-in without booking any time.</summary>
    [HttpPost("{id}/cancel")]
    [ProducesResponseType(typeof(ClockSessionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ClockSessionDto>> Cancel(
        string id,
        CancelClockSessionRequest? request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new CancelClockSessionCommand(id, request?.Reason),
            cancellationToken));
    }

    /// <summary>Deletes a cancelled or still-open session; closed ones stay for audit.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteClockSessionCommand(id), cancellationToken);
        return NoContent();
    }
}
