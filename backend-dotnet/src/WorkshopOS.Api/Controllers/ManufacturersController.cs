using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Manufacturers.Commands;
using WorkshopOS.Application.Manufacturers.DTOs;
using WorkshopOS.Application.Manufacturers.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/manufacturers")]
[Produces("application/json")]
public sealed class ManufacturersController : ControllerBase
{
    private readonly ISender _sender;

    public ManufacturersController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetManufacturers(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetManufacturersQuery(search, page, pageSize), cancellationToken);

        return Ok(new
        {
            manufacturers = result.Items,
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
    public async Task<ActionResult<ManufacturerDto>> GetManufacturer(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetManufacturerByIdQuery(id), cancellationToken));
    }

    [HttpPost]
    public async Task<ActionResult<ManufacturerDto>> CreateManufacturer(
        [FromBody] CreateManufacturerRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new CreateManufacturerCommand(request.Id, request.Name, request.Description), cancellationToken);
        return CreatedAtAction(nameof(GetManufacturer), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ManufacturerDto>> UpdateManufacturer(
        string id,
        [FromBody] UpdateManufacturerRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new UpdateManufacturerCommand(id, request.Name, request.Description), cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteManufacturer(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteManufacturerCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

