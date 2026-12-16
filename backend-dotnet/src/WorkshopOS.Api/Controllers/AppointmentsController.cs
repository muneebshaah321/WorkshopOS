using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Appointments.Commands.ChangeAppointmentStatus;
using WorkshopOS.Application.Appointments.Commands.CreateAppointment;
using WorkshopOS.Application.Appointments.Commands.DeleteAppointment;
using WorkshopOS.Application.Appointments.Commands.UpdateAppointment;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Application.Appointments.Queries.GetAppointmentById;
using WorkshopOS.Application.Appointments.Queries.GetAppointmentStats;
using WorkshopOS.Application.Appointments.Queries.GetAppointments;
using WorkshopOS.Application.Common.Models;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Appointments module endpoints: scheduling CRUD, quick status actions
/// (PATCH /status) and booking stats. All requests are dispatched through
/// MediatR (CQRS).
/// </summary>
[ApiController]
[Route("api/appointments")]
[Produces("application/json")]
public sealed class AppointmentsController : ControllerBase
{
    private readonly ISender _sender;

    public AppointmentsController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists appointments with search, filters and paging.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<AppointmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AppointmentDto>>> GetAppointments(
        [FromQuery] GetAppointmentsQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Booking stats for the dashboard cards (today, upcoming, in workshop…).</summary>
    [HttpGet("stats")]
    [ProducesResponseType(typeof(AppointmentStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AppointmentStatsDto>> GetStats(CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetAppointmentStatsQuery(), cancellationToken));
    }

    /// <summary>Gets a single appointment.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AppointmentDto>> GetAppointmentById(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetAppointmentByIdQuery(id), cancellationToken));
    }

    /// <summary>Books a new appointment. Returns 201 with the created appointment.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<AppointmentDto>> CreateAppointment(
        CreateAppointmentRequest request,
        CancellationToken cancellationToken)
    {
        var appointment = await _sender.Send(
            new CreateAppointmentCommand(
                request.ClientId,
                request.VehicleId,
                request.Service,
                request.ScheduledAt,
                request.DurationMinutes,
                request.Technician,
                request.TechnicianName,
                request.Priority,
                request.Status,
                request.Problem,
                request.Notes,
                request.IsDemo),
            cancellationToken);

        return CreatedAtAction(nameof(GetAppointmentById), new { id = appointment.Id }, appointment);
    }

    /// <summary>Replaces an appointment's details (full form save).</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<AppointmentDto>> UpdateAppointment(
        Guid id,
        UpdateAppointmentRequest request,
        CancellationToken cancellationToken)
    {
        var appointment = await _sender.Send(
            new UpdateAppointmentCommand(
                id,
                request.Service,
                request.ScheduledAt,
                request.DurationMinutes,
                request.Technician,
                request.TechnicianName,
                request.Priority,
                request.Status,
                request.Problem,
                request.Notes,
                request.IsDemo),
            cancellationToken);

        return Ok(appointment);
    }

    /// <summary>Quick status action (Confirm, Check In, Start, Complete, Cancel, No Show).</summary>
    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<AppointmentDto>> ChangeStatus(
        Guid id,
        ChangeAppointmentStatusRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new ChangeAppointmentStatusCommand(id, request.Status),
            cancellationToken));
    }

    /// <summary>Deletes an appointment.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteAppointment(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteAppointmentCommand(id), cancellationToken);
        return NoContent();
    }
}
