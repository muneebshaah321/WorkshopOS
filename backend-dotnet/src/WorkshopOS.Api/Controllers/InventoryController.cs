using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Inventory.DTOs;
using WorkshopOS.Application.Inventory.Mappings;
using WorkshopOS.Application.Inventory.Workflow;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Queries.GetLowStockAlerts;
using WorkshopOS.Application.Products.Queries.GetProductCategories;
using WorkshopOS.Application.Products.Queries.GetProducts;
using WorkshopOS.Application.Products.Queries.GetProductStats;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/inventory")]
[Produces("application/json")]
public sealed class InventoryController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IStockLedger _stockLedger;
    private readonly IProductRepository _productRepository;
    private readonly IInventoryMovementRepository _movementRepository;
    private readonly IUnitOfWork _unitOfWork;

    public InventoryController(
        ISender sender,
        IStockLedger stockLedger,
        IProductRepository productRepository,
        IInventoryMovementRepository movementRepository,
        IUnitOfWork unitOfWork)
    {
        _sender = sender;
        _stockLedger = stockLedger;
        _productRepository = productRepository;
        _movementRepository = movementRepository;
        _unitOfWork = unitOfWork;
    }

    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(CancellationToken cancellationToken)
    {
        var stats = await _productRepository.GetStatisticsAsync(cancellationToken);
        var lowStockProducts = await _productRepository.GetLowStockAsync(10, cancellationToken);

        return Ok(new
        {
            success = true,
            stats = new
            {
                totalItems = stats.TotalStockUnits,
                totalValue = stats.TotalStockValue,
                lowStockCount = stats.LowStock,
                outOfStockCount = stats.OutOfStock
            },
            lowStockItems = lowStockProducts.Select(p => new
            {
                p.Id,
                p.Name,
                p.Sku,
                p.Category,
                p.Unit,
                p.StockQuantity,
                p.MinimumStockLevel,
                p.CostPrice,
                p.SalePrice
            })
        });
    }

    [HttpGet("products")]
    public async Task<IActionResult> GetInventoryProducts(
        [FromQuery] string? search,
        [FromQuery] string? category,
        [FromQuery] string? type,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var query = new GetProductsQuery(
            Search: search,
            Category: category,
            Type: string.IsNullOrWhiteSpace(type) ? "Storable" : type,
            Page: page,
            PageSize: pageSize);

        var paged = await _sender.Send(query, cancellationToken);
        var categories = await _sender.Send(new GetProductCategoriesQuery(), cancellationToken);

        return Ok(new
        {
            success = true,
            products = paged.Items,
            categories,
            pagination = new
            {
                page = paged.Page,
                pages = paged.TotalPages,
                total = paged.TotalCount,
                limit = paged.PageSize
            }
        });
    }

    [HttpGet("alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken cancellationToken)
    {
        var alerts = await _sender.Send(new GetLowStockAlertsQuery(), cancellationToken);
        var outOfStock = alerts.Where(a => a.StockQuantity <= 0).ToList();
        var lowStock = alerts.Where(a => a.StockQuantity > 0 && a.StockQuantity <= a.MinimumStockLevel).ToList();

        return Ok(new
        {
            alerts = new { outOfStock, lowStock },
            outOfStock,
            lowStock
        });
    }

    [HttpGet("movements")]
    public async Task<IActionResult> GetMovements(
        [FromQuery] string? search,
        [FromQuery] string? productId,
        [FromQuery] string? type,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        MovementType? movementType = null;
        if (!string.IsNullOrWhiteSpace(type) && !type.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            if (MovementTypeMapper.TryFromLabel(type, out var mt))
                movementType = mt;
        }

        var (items, total) = await _movementRepository.GetPagedAsync(
            search,
            productId,
            movementType,
            referenceType: null,
            fromUtc: null,
            toUtc: null,
            page,
            pageSize,
            cancellationToken);

        var dtos = items.Select(m => m.ToDto()).ToList();

        return Ok(new
        {
            success = true,
            movements = dtos,
            pagination = new
            {
                page,
                pages = (int)Math.Ceiling(total / (double)pageSize),
                total,
                limit = pageSize
            }
        });
    }

    [HttpPost("movements")]
    public async Task<IActionResult> PostMovement(
        [FromBody] InventoryMovementRequest request,
        CancellationToken cancellationToken)
    {
        var outcome = await _stockLedger.PostAsync(new StockMovementRequest(
            ProductId: request.ProductId,
            Type: request.Type,
            Quantity: request.Quantity,
            Reason: request.Reason ?? "Manual inventory movement",
            ReferenceId: request.ReferenceId,
            ReferenceType: request.ReferenceType ?? "manual",
            CreatedBy: User?.Identity?.Name ?? "system",
            Date: DateTime.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            success = true,
            product = outcome.Product,
            movement = outcome.Movement
        });
    }

    [HttpPost("stock-in")]
    public async Task<IActionResult> StockIn(
        [FromBody] StockInRequest request,
        CancellationToken cancellationToken)
    {
        var outcome = await _stockLedger.PostAsync(new StockMovementRequest(
            ProductId: request.ProductId,
            Type: "STOCK_IN",
            Quantity: request.Quantity,
            Reason: request.Reason ?? "Manual stock-in",
            ReferenceId: request.ReferenceId,
            ReferenceType: "manual",
            CreatedBy: User?.Identity?.Name ?? "system",
            Date: DateTime.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            success = true,
            product = outcome.Product,
            movement = outcome.Movement
        });
    }

    [HttpPost("stock-out")]
    public async Task<IActionResult> StockOut(
        [FromBody] StockOutRequest request,
        CancellationToken cancellationToken)
    {
        var outcome = await _stockLedger.PostAsync(new StockMovementRequest(
            ProductId: request.ProductId,
            Type: "STOCK_OUT",
            Quantity: request.Quantity,
            Reason: request.Reason ?? "Manual stock-out",
            ReferenceId: request.ReferenceId,
            ReferenceType: "manual",
            CreatedBy: User?.Identity?.Name ?? "system",
            Date: DateTime.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            success = true,
            product = outcome.Product,
            movement = outcome.Movement
        });
    }

    [HttpPost("adjust")]
    public async Task<IActionResult> Adjust(
        [FromBody] InventoryAdjustRequest request,
        CancellationToken cancellationToken)
    {
        var outcome = await _stockLedger.PostAsync(new StockMovementRequest(
            ProductId: request.ProductId,
            Type: "ADJUSTMENT",
            CountedQuantity: request.NewStockQuantity,
            Reason: request.Reason ?? "Manual inventory count adjustment",
            ReferenceType: "manual",
            CreatedBy: User?.Identity?.Name ?? "system",
            Date: DateTime.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            success = true,
            product = outcome.Product,
            movement = outcome.Movement
        });
    }
}

