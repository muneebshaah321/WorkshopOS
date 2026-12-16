using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Inventory.DTOs;
using WorkshopOS.Application.Products.Commands.AdjustProductStock;
using WorkshopOS.Application.Products.Commands.CreateProduct;
using WorkshopOS.Application.Products.Commands.DeleteProduct;
using WorkshopOS.Application.Products.Commands.UpdateProduct;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Queries.GetLowStockAlerts;
using WorkshopOS.Application.Products.Queries.GetProductById;
using WorkshopOS.Application.Products.Queries.GetProductCategories;
using WorkshopOS.Application.Products.Queries.GetProducts;
using WorkshopOS.Application.Products.Queries.GetProductStats;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/products")]
[Produces("application/json")]
public sealed class ProductsController : ControllerBase
{
    private readonly ISender _sender;

    public ProductsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? search,
        [FromQuery] string? category,
        [FromQuery] string? type,
        [FromQuery] string? stockStatus,
        [FromQuery] bool lowStockOnly = false,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetProductsQuery(
            search, category, type, stockStatus, lowStockOnly, page, pageSize), cancellationToken);

        return Ok(new
        {
            products = result.Items,
            items = result.Items,
            data = result.Items,
            total = result.TotalCount,
            totalCount = result.TotalCount,
            page = result.Page,
            pageSize = result.PageSize,
            totalPages = result.TotalPages,
            pagination = new
            {
                page = result.Page,
                pages = result.TotalPages,
                total = result.TotalCount,
                limit = result.PageSize
            }
        });
    }

    [HttpGet("categories")]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<string>>> GetCategories(CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetProductCategoriesQuery(), cancellationToken));
    }

    [HttpGet("stats")]
    [ProducesResponseType(typeof(ProductStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ProductStatsDto>> GetStats(CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetProductStatsQuery(), cancellationToken));
    }

    [HttpGet("alerts")]
    [ProducesResponseType(typeof(IReadOnlyList<LowStockAlertDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LowStockAlertDto>>> GetAlerts(
        [FromQuery] int? limit,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetLowStockAlertsQuery(limit), cancellationToken));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ProductDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductDto>> GetProduct(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetProductByIdQuery(id), cancellationToken));
    }

    [HttpPost]
    [ProducesResponseType(typeof(ProductDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ProductDto>> CreateProduct(
        [FromBody] CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new CreateProductCommand(
            request.Id,
            request.Name,
            request.Sku,
            request.Barcode,
            request.PartNumber,
            request.Category,
            request.Brand,
            request.Model,
            request.Unit,
            request.Type,
            request.CostPrice,
            request.SalePrice,
            request.TaxPercentage,
            request.OpeningStock ?? request.StockQuantity,
            request.MinimumStock ?? request.MinimumStockLevel,
            request.Supplier,
            request.SupplierId,
            request.Description,
            request.Notes,
            request.ImageUrl,
            request.IsStockAlertEnabled,
            request.Components), cancellationToken);

        return CreatedAtAction(nameof(GetProduct), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(ProductDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductDto>> UpdateProduct(
        string id,
        [FromBody] UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new UpdateProductCommand(
            id,
            request.Name,
            request.Sku,
            request.Barcode,
            request.PartNumber,
            request.Category,
            request.Brand,
            request.Model,
            request.Unit,
            request.Type,
            request.CostPrice,
            request.SalePrice,
            request.TaxPercentage,
            request.MinimumStockLevel,
            request.Supplier,
            request.SupplierId,
            request.Description,
            request.Notes,
            request.ImageUrl,
            request.IsStockAlertEnabled,
            request.Components), cancellationToken);

        return Ok(result);
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteProduct(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteProductCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpPost("{id}/adjust")]
    [ProducesResponseType(typeof(StockMovementResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<StockMovementResultDto>> AdjustStock(
        string id,
        [FromBody] AdjustStockRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new AdjustProductStockCommand(
            id,
            request.CountedQuantity,
            request.Delta,
            request.Reason,
            request.ReferenceId,
            User?.Identity?.Name ?? "system",
            DateTime.UtcNow,
            request.ExpectedPreviousStock), cancellationToken);

        return Ok(result);
    }
}
