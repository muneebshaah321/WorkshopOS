using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Technicians.Commands.ChangeTechnicianStatus;
using WorkshopOS.Application.Technicians.Commands.CreateTechnician;
using WorkshopOS.Application.Technicians.Commands.DeleteTechnician;
using WorkshopOS.Application.Technicians.Commands.UpdateTechnician;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Queries.GetTechnicianById;
using WorkshopOS.Application.Technicians.Queries.GetTechnicianStats;
using WorkshopOS.Application.Technicians.Queries.GetTechnicianWorkload;
using WorkshopOS.Application.Technicians.Queries.GetTechnicians;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Technician (workshop staff) endpoints. The route stays <c>/api/employees</c>
/// because that is the path the existing frontend calls; the module is the same
/// thing under both names. Every response carries the live workload counts, so
/// the list page needs one request instead of fanning out over work orders and
/// timesheets.
/// </summary>
[ApiController]
[Route("api/employees")]
[Produces("application/json")]
public sealed class EmployeesController : ControllerBase
{
    private readonly ISender _sender;

    public EmployeesController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists technicians with search, active/inactive filter, paging and workload.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<TechnicianDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<TechnicianDto>>> GetTechnicians(
        [FromQuery] GetTechniciansQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Stat cards for the Technicians dashboard.</summary>
    [HttpGet("stats")]
    [ProducesResponseType(typeof(TechnicianStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TechnicianStatsDto>> GetTechnicianStats(
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetTechnicianStatsQuery(), cancellationToken));
    }

    /// <summary>Gets one technician profile with its current workload.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(TechnicianDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TechnicianDto>> GetTechnician(
        string id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetTechnicianByIdQuery(id), cancellationToken));
    }

    /// <summary>Open jobs, logged hours and labour value for one technician over a period.</summary>
    [HttpGet("{id}/workload")]
    [ProducesResponseType(typeof(TechnicianWorkloadDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TechnicianWorkloadDto>> GetTechnicianWorkload(
        string id,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetTechnicianWorkloadQuery(id, from, to), cancellationToken));
    }

    /// <summary>Hires a technician. Send the legacy <c>id</c> on import to keep references intact.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(TechnicianDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TechnicianDto>> CreateTechnician(
        CreateTechnicianRequest request,
        CancellationToken cancellationToken)
    {
        var technician = await _sender.Send(
            new CreateTechnicianCommand(
                request.Id,
                request.Name,
                request.Email,
                request.Phone,
                request.Designation,
                request.Speciality,
                request.IsHourlyPaid,
                request.HourlyRate,
                request.Status,
                request.JoinedDate),
            cancellationToken);

        return CreatedAtAction(nameof(GetTechnician), new { id = technician.Id }, technician);
    }

    /// <summary>Saves a technician profile. Status changes go through PATCH /status.</summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(TechnicianDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<TechnicianDto>> UpdateTechnician(
        string id,
        UpdateTechnicianRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new UpdateTechnicianCommand(
                id,
                request.Name,
                request.Email,
                request.Phone,
                request.Designation,
                request.Speciality,
                request.IsHourlyPaid,
                request.HourlyRate,
                request.JoinedDate),
            cancellationToken));
    }

    /// <summary>Activates or retires a technician.</summary>
    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(TechnicianDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TechnicianDto>> ChangeStatus(
        string id,
        ChangeTechnicianStatusRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(
            new ChangeTechnicianStatusCommand(id, request.Status),
            cancellationToken));
    }

    /// <summary>
    /// Removes a technician. Refused while they still hold open jobs or are
    /// clocked in; their historical timesheet lines are kept.
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteTechnician(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteTechnicianCommand(id), cancellationToken);
        return NoContent();
    }
}
