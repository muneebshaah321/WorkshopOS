using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Suppliers.Commands;
using WorkshopOS.Application.Suppliers.DTOs;
using WorkshopOS.Application.Suppliers.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SuppliersController : ControllerBase
{
    private readonly IMediator _mediator;

    public SuppliersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetSuppliersQuery(search, page, pageSize), cancellationToken);
        return Ok(new
        {
            suppliers = result.Items,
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
    public async Task<ActionResult<SupplierDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetSupplierByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<SupplierDto>> Create(
        [FromBody] CreateSupplierRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CreateSupplierCommand(
            Id: null,
            Name: request.Name,
            Company: request.Company,
            Phone: request.Phone,
            Email: request.Email,
            Address: request.Address,
            Notes: request.Notes,
            OutstandingAmount: request.OutstandingAmount ?? 0,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<SupplierDto>> Update(
        string id,
        [FromBody] UpdateSupplierRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateSupplierCommand(
            Id: id,
            Name: request.Name,
            Company: request.Company,
            Phone: request.Phone,
            Email: request.Email,
            Address: request.Address,
            Notes: request.Notes,
            OutstandingAmount: request.OutstandingAmount ?? 0,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new DeleteSupplierCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}
