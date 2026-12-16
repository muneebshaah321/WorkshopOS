using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Purchases.Commands;
using WorkshopOS.Application.Purchases.DTOs;
using WorkshopOS.Application.Purchases.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PurchasesController : ControllerBase
{
    private readonly IMediator _mediator;

    public PurchasesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetPurchaseOrdersQuery(search, status, page, pageSize), cancellationToken);

        return Ok(new
        {
            purchases = result.Items,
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
    public async Task<ActionResult<PurchaseOrderDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetPurchaseOrderByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<PurchaseOrderDto>> Create(
        [FromBody] CreatePurchaseOrderRequest request,
        CancellationToken cancellationToken)
    {
        var supplierId = request.SupplierId ?? request.Supplier ?? string.Empty;
        var rawLines = request.Lines ?? request.Items ?? new List<PurchaseOrderLinePayload>();

        var lineInputs = rawLines.Select(l => new PurchaseOrderLineInput(
            l.Id,
            l.ProductId ?? l.Product,
            l.Name ?? l.Description,
            l.Quantity ?? l.Qty ?? 1m,
            l.UnitCost ?? l.Cost ?? l.Price ?? 0m)).ToList();

        var command = new CreatePurchaseOrderCommand(
            SupplierId: supplierId,
            SupplierName: request.SupplierName,
            Items: lineInputs,
            TaxAmount: request.TaxAmount ?? request.Tax,
            Status: request.Status ?? "Ordered",
            OrderedAt: request.OrderedAt ?? request.OrderDate ?? DateTime.UtcNow,
            Notes: request.Notes,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<PurchaseOrderDto>> Update(
        string id,
        [FromBody] UpdatePurchaseOrderRequest request,
        CancellationToken cancellationToken)
    {
        var supplierId = request.SupplierId ?? request.Supplier ?? string.Empty;
        var rawLines = request.Lines ?? request.Items ?? new List<PurchaseOrderLinePayload>();

        var lineInputs = rawLines.Select(l => new PurchaseOrderLineInput(
            l.Id,
            l.ProductId ?? l.Product,
            l.Name ?? l.Description,
            l.Quantity ?? l.Qty ?? 1m,
            l.UnitCost ?? l.Cost ?? l.Price ?? 0m)).ToList();

        var command = new UpdatePurchaseOrderCommand(
            Id: id,
            SupplierId: supplierId,
            SupplierName: request.SupplierName,
            Items: lineInputs,
            TaxAmount: request.TaxAmount ?? request.Tax,
            Status: request.Status,
            OrderedAt: request.OrderedAt ?? request.OrderDate,
            Notes: request.Notes,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id}/receive")]
    public async Task<ActionResult<PurchaseOrderDto>> Receive(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ReceivePurchaseOrderCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new DeletePurchaseOrderCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

