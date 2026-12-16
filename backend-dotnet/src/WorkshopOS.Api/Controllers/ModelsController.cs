using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Models.Commands;
using WorkshopOS.Application.Models.DTOs;
using WorkshopOS.Application.Models.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/models")]
[Produces("application/json")]
public sealed class ModelsController : ControllerBase
{
    private readonly ISender _sender;

    public ModelsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetModels(
        [FromQuery] string? search,
        [FromQuery] string? manufacturerId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetVehicleModelsQuery(search, manufacturerId, page, pageSize), cancellationToken);

        return Ok(new
        {
            models = result.Items,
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
    public async Task<ActionResult<VehicleModelDto>> GetModel(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetVehicleModelByIdQuery(id), cancellationToken));
    }

    [HttpPost]
    public async Task<ActionResult<VehicleModelDto>> CreateModel(
        [FromBody] CreateVehicleModelRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new CreateVehicleModelCommand(
            request.Id, request.ManufacturerId, request.Name, request.VinNumber), cancellationToken);

        return CreatedAtAction(nameof(GetModel), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<VehicleModelDto>> UpdateModel(
        string id,
        [FromBody] UpdateVehicleModelRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new UpdateVehicleModelCommand(
            id, request.ManufacturerId, request.Name, request.VinNumber), cancellationToken);

        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteModel(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteVehicleModelCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

