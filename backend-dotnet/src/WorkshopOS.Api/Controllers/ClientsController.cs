using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Clients.Commands.AddVehicle;
using WorkshopOS.Application.Clients.Commands.CreateClient;
using WorkshopOS.Application.Clients.Commands.DeleteClient;
using WorkshopOS.Application.Clients.Commands.RemoveVehicle;
using WorkshopOS.Application.Clients.Commands.UpdateClient;
using WorkshopOS.Application.Clients.Commands.UpdateVehicle;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Queries.GetClientById;
using WorkshopOS.Application.Clients.Queries.GetClientVehicles;
using WorkshopOS.Application.Clients.Queries.GetClients;
using WorkshopOS.Application.Clients.Queries.GetVehicleById;
using WorkshopOS.Application.Common.Models;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Client Info module endpoints: client CRUD plus the vehicles registered
/// to each client. All requests are dispatched through MediatR (CQRS).
/// </summary>
[ApiController]
[Route("api/clients")]
[Produces("application/json")]
public sealed class ClientsController : ControllerBase
{
    private readonly ISender _sender;

    public ClientsController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>Lists clients (with vehicles) with optional search and paging.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ClientDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ClientDto>>> GetClients(
        [FromQuery] GetClientsQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(query, cancellationToken));
    }

    /// <summary>Gets one client, including all of its vehicles.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ClientDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClientDto>> GetClientById(Guid id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetClientByIdQuery(id), cancellationToken));
    }

    /// <summary>Creates a client (optionally with vehicles). Returns 201 with the full client.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(ClientDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientDto>> CreateClient(
        CreateClientRequest request,
        CancellationToken cancellationToken)
    {
        var client = await _sender.Send(
            new CreateClientCommand(
                request.Name,
                request.Phone,
                request.Email,
                request.Country,
                request.City,
                request.Address,
                request.Notes,
                request.Vehicles),
            cancellationToken);

        return CreatedAtAction(nameof(GetClientById), new { id = client.Id }, client);
    }

    /// <summary>Replaces a client's profile and (when provided) its vehicles.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(ClientDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientDto>> UpdateClient(
        Guid id,
        UpdateClientRequest request,
        CancellationToken cancellationToken)
    {
        var client = await _sender.Send(
            new UpdateClientCommand(
                id,
                request.Name,
                request.Phone,
                request.Email,
                request.Country,
                request.City,
                request.Address,
                request.Notes,
                request.Vehicles),
            cancellationToken);

        return Ok(client);
    }

    /// <summary>Deletes a client and all vehicles registered to it.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteClient(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteClientCommand(id), cancellationToken);
        return NoContent();
    }

    /// <summary>Lists all vehicles registered to a client.</summary>
    [HttpGet("{id:guid}/vehicles")]
    [ProducesResponseType(typeof(IReadOnlyList<VehicleDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<VehicleDto>>> GetClientVehicles(
        Guid id,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetClientVehiclesQuery(id), cancellationToken));
    }

    /// <summary>Gets a single vehicle of a client.</summary>
    [HttpGet("{id:guid}/vehicles/{vehicleId:guid}")]
    [ProducesResponseType(typeof(VehicleDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<VehicleDto>> GetVehicleById(
        Guid id,
        Guid vehicleId,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetVehicleByIdQuery(id, vehicleId), cancellationToken));
    }

    /// <summary>Registers a new vehicle for a client. Returns 201.</summary>
    [HttpPost("{id:guid}/vehicles")]
    [ProducesResponseType(typeof(VehicleDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VehicleDto>> AddVehicle(
        Guid id,
        AddVehicleRequest request,
        CancellationToken cancellationToken)
    {
        var vehicle = await _sender.Send(
            new AddVehicleCommand(
                id,
                request.Make,
                request.Model,
                request.Year,
                request.RegistrationNumber,
                request.Vin,
                request.Color,
                request.Mileage,
                request.Transmission,
                request.FuelType,
                request.Notes),
            cancellationToken);

        return CreatedAtAction(
            nameof(GetVehicleById),
            new { id, vehicleId = vehicle.Id },
            vehicle);
    }

    /// <summary>Replaces the details of one vehicle.</summary>
    [HttpPut("{id:guid}/vehicles/{vehicleId:guid}")]
    [ProducesResponseType(typeof(VehicleDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VehicleDto>> UpdateVehicle(
        Guid id,
        Guid vehicleId,
        UpdateVehicleRequest request,
        CancellationToken cancellationToken)
    {
        var vehicle = await _sender.Send(
            new UpdateVehicleCommand(
                id,
                vehicleId,
                request.Make,
                request.Model,
                request.Year,
                request.RegistrationNumber,
                request.Vin,
                request.Color,
                request.Mileage,
                request.Transmission,
                request.FuelType,
                request.Notes),
            cancellationToken);

        return Ok(vehicle);
    }

    /// <summary>Removes a vehicle from the client's fleet.</summary>
    [HttpDelete("{id:guid}/vehicles/{vehicleId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveVehicle(
        Guid id,
        Guid vehicleId,
        CancellationToken cancellationToken)
    {
        await _sender.Send(new RemoveVehicleCommand(id, vehicleId), cancellationToken);
        return NoContent();
    }
}
