using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Packages.Commands;
using WorkshopOS.Application.Packages.DTOs;
using WorkshopOS.Application.Packages.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/packages")]
[Produces("application/json")]
public sealed class PackagesController : ControllerBase
{
    private readonly ISender _sender;

    public PackagesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetPackages(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetPackagesQuery(search, page, pageSize), cancellationToken);

        return Ok(new
        {
            packages = result.Items,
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
    public async Task<ActionResult<PackageDto>> GetPackage(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetPackageByIdQuery(id), cancellationToken));
    }

    [HttpPost]
    public async Task<ActionResult<PackageDto>> CreatePackage(
        [FromBody] CreatePackageRequest request,
        CancellationToken cancellationToken)
    {
        var price = request.TotalPrice > 0 ? request.TotalPrice : (request.Price ?? 0);
        var result = await _sender.Send(new CreatePackageCommand(
            request.Id,
            request.Name,
            price,
            request.Description,
            request.Items), cancellationToken);

        return CreatedAtAction(nameof(GetPackage), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<PackageDto>> UpdatePackage(
        string id,
        [FromBody] UpdatePackageRequest request,
        CancellationToken cancellationToken)
    {
        var price = request.TotalPrice > 0 ? request.TotalPrice : (request.Price ?? 0);
        var result = await _sender.Send(new UpdatePackageCommand(
            id,
            request.Name,
            price,
            request.Description,
            request.Items), cancellationToken);

        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeletePackage(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeletePackageCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

