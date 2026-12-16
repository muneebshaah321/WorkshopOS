using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Reminders.Commands;
using WorkshopOS.Application.Reminders.DTOs;
using WorkshopOS.Application.Reminders.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RemindersController : ControllerBase
{
    private readonly IMediator _mediator;

    public RemindersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? type,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetRemindersQuery(search, status, type, page, pageSize), cancellationToken);

        return Ok(new
        {
            reminders = result.Items,
            items = result.Items,
            data = result.Items,
            total = result.TotalCount,
            pagination = new
            {
                page = result.Page,
                pages = result.TotalPages,
                total = result.TotalCount,
                limit = result.PageSize
            }
        });
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ServiceReminderDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetReminderByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ServiceReminderDto>> Create(
        [FromBody] CreateReminderRequest request,
        CancellationToken cancellationToken)
    {
        var clientId = request.ClientId ?? request.Client ?? string.Empty;
        var vehicleId = request.VehicleId ?? request.Fleet ?? string.Empty;
        var reminderType = request.Type ?? request.ReminderType ?? "General Service";

        var command = new CreateServiceReminderCommand(
            Id: request.Id,
            ClientId: clientId,
            ClientName: request.ClientName,
            VehicleId: vehicleId,
            VehicleName: request.VehicleName,
            Type: reminderType,
            CustomLabel: request.CustomLabel,
            DueDate: request.DueDate ?? DateTime.UtcNow.AddDays(30),
            NotificationMethod: request.NotificationMethod ?? "SMS & Email",
            Notes: request.Notes,
            Status: request.Status ?? "Upcoming",
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ServiceReminderDto>> Update(
        string id,
        [FromBody] UpdateReminderRequest request,
        CancellationToken cancellationToken)
    {
        var clientId = request.ClientId ?? request.Client ?? string.Empty;
        var vehicleId = request.VehicleId ?? request.Fleet ?? string.Empty;
        var reminderType = request.Type ?? request.ReminderType;

        var command = new UpdateServiceReminderCommand(
            Id: id,
            ClientId: clientId,
            ClientName: request.ClientName,
            VehicleId: vehicleId,
            VehicleName: request.VehicleName,
            Type: reminderType,
            CustomLabel: request.CustomLabel,
            DueDate: request.DueDate ?? DateTime.UtcNow.AddDays(30),
            NotificationMethod: request.NotificationMethod,
            Notes: request.Notes,
            Status: request.Status,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id}/notify")]
    public async Task<IActionResult> Notify(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new NotifyServiceReminderCommand(id), cancellationToken);
        return Ok(new { success = true, message = "Customer notification sent via SMS/Email." });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new DeleteServiceReminderCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

