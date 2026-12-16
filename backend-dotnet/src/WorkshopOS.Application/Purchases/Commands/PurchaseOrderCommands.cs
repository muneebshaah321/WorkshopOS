using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Inventory.Workflow;
using WorkshopOS.Application.Purchases.DTOs;
using WorkshopOS.Application.Purchases.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Products;
using WorkshopOS.Domain.Purchases;
using WorkshopOS.Domain.Suppliers;

namespace WorkshopOS.Application.Purchases.Commands;

public sealed record PurchaseOrderLineInput(
    string? Id,
    string? ProductId,
    string? Name,
    decimal Quantity,
    decimal? UnitCost);

public sealed record CreatePurchaseOrderCommand(
    string SupplierId,
    string? SupplierName,
    IReadOnlyList<PurchaseOrderLineInput>? Items,
    decimal? TaxAmount,
    string? Status,
    DateTime? OrderedAt,
    string? Notes,
    bool IsDemo = false) : IRequest<PurchaseOrderDto>;

public sealed class CreatePurchaseOrderCommandValidator : AbstractValidator<CreatePurchaseOrderCommand>
{
    public CreatePurchaseOrderCommandValidator()
    {
        RuleFor(x => x.SupplierId).NotEmpty().MaximumLength(PurchaseOrder.SupplierIdMaxLength);
        RuleFor(x => x.Notes).MaximumLength(PurchaseOrder.NotesMaxLength);
    }
}

public sealed class CreatePurchaseOrderCommandHandler : IRequestHandler<CreatePurchaseOrderCommand, PurchaseOrderDto>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;
    private readonly ISupplierRepository _supplierRepository;
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreatePurchaseOrderCommandHandler(
        IPurchaseOrderRepository purchaseOrderRepository,
        ISupplierRepository supplierRepository,
        IProductRepository productRepository,
        IUnitOfWork unitOfWork)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
        _supplierRepository = supplierRepository;
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PurchaseOrderDto> Handle(CreatePurchaseOrderCommand request, CancellationToken cancellationToken)
    {
        var supplier = await _supplierRepository.GetByIdAsync(request.SupplierId, cancellationToken);
        var supplierName = supplier?.Name ?? request.SupplierName ?? "Unknown Supplier";

        var sequenceNumber = await _purchaseOrderRepository.NextSequenceNumberAsync(cancellationToken);

        var lines = new List<PurchaseOrderLine>();
        if (request.Items is not null)
        {
            foreach (var item in request.Items)
            {
                var prodId = item.ProductId ?? Guid.NewGuid().ToString("N");
                var name = item.Name;
                if (string.IsNullOrWhiteSpace(name) && !string.IsNullOrWhiteSpace(item.ProductId))
                {
                    var prod = await _productRepository.GetByIdAsync(item.ProductId, cancellationToken);
                    name = prod?.Name ?? "Item";
                }
                name ??= "Item";

                lines.Add(new PurchaseOrderLine(
                    item.Id,
                    prodId,
                    name,
                    item.Quantity,
                    0,
                    item.UnitCost ?? 0m));
            }
        }

        var po = new PurchaseOrder(
            id: null,
            sequenceNumber: sequenceNumber,
            supplierId: request.SupplierId,
            supplierName: supplierName,
            lines: lines,
            taxAmount: request.TaxAmount,
            status: request.Status ?? "Draft",
            orderedAt: request.OrderedAt,
            notes: request.Notes,
            isDemo: request.IsDemo);

        await _purchaseOrderRepository.AddAsync(po, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return po.ToDto();
    }
}

public sealed record UpdatePurchaseOrderCommand(
    string Id,
    string SupplierId,
    string? SupplierName,
    IReadOnlyList<PurchaseOrderLineInput>? Items,
    decimal? TaxAmount,
    string? Status,
    DateTime? OrderedAt,
    string? Notes,
    bool IsDemo = false) : IRequest<PurchaseOrderDto>;

public sealed class UpdatePurchaseOrderCommandHandler : IRequestHandler<UpdatePurchaseOrderCommand, PurchaseOrderDto>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;
    private readonly ISupplierRepository _supplierRepository;
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdatePurchaseOrderCommandHandler(
        IPurchaseOrderRepository purchaseOrderRepository,
        ISupplierRepository supplierRepository,
        IProductRepository productRepository,
        IUnitOfWork unitOfWork)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
        _supplierRepository = supplierRepository;
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PurchaseOrderDto> Handle(UpdatePurchaseOrderCommand request, CancellationToken cancellationToken)
    {
        var po = await _purchaseOrderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(PurchaseOrder), request.Id);

        var supplier = await _supplierRepository.GetByIdAsync(request.SupplierId, cancellationToken);
        var supplierName = supplier?.Name ?? request.SupplierName ?? po.SupplierName;

        var lines = new List<PurchaseOrderLine>();
        if (request.Items is not null)
        {
            foreach (var item in request.Items)
            {
                var prodId = item.ProductId ?? Guid.NewGuid().ToString("N");
                var name = item.Name;
                if (string.IsNullOrWhiteSpace(name) && !string.IsNullOrWhiteSpace(item.ProductId))
                {
                    var prod = await _productRepository.GetByIdAsync(item.ProductId, cancellationToken);
                    name = prod?.Name ?? "Item";
                }
                name ??= "Item";

                lines.Add(new PurchaseOrderLine(
                    item.Id,
                    prodId,
                    name,
                    item.Quantity,
                    0,
                    item.UnitCost ?? 0m));
            }
        }

        po.Update(
            request.SupplierId,
            supplierName,
            lines,
            request.TaxAmount,
            request.Status,
            request.OrderedAt,
            request.Notes,
            request.IsDemo);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return po.ToDto();
    }
}

public sealed record ReceivePurchaseOrderCommand(string Id) : IRequest<PurchaseOrderDto>;

public sealed class ReceivePurchaseOrderCommandHandler : IRequestHandler<ReceivePurchaseOrderCommand, PurchaseOrderDto>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;
    private readonly IStockLedger _stockLedger;
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ReceivePurchaseOrderCommandHandler(
        IPurchaseOrderRepository purchaseOrderRepository,
        IStockLedger stockLedger,
        IProductRepository productRepository,
        IUnitOfWork unitOfWork)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
        _stockLedger = stockLedger;
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PurchaseOrderDto> Handle(ReceivePurchaseOrderCommand request, CancellationToken cancellationToken)
    {
        var po = await _purchaseOrderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(PurchaseOrder), request.Id);

        if (string.Equals(po.Status, "Received", StringComparison.OrdinalIgnoreCase))
        {
            return po.ToDto();
        }

        po.MarkReceived(DateTime.UtcNow);

        // Auto post stock-in movements for stocked items
        var stockRequests = new List<StockMovementRequest>();
        foreach (var line in po.Lines)
        {
            if (string.IsNullOrWhiteSpace(line.ProductId))
                continue;

            var product = await _productRepository.GetByIdAsync(line.ProductId, cancellationToken);
            if (product is not null && product.CarriesStock)
            {
                stockRequests.Add(new StockMovementRequest(
                    ProductId: line.ProductId,
                    Type: "STOCK_IN",
                    Quantity: line.Quantity,
                    Reason: $"PO Received: {po.SequenceNumber}",
                    ReferenceId: po.SequenceNumber,
                    ReferenceType: "PURCHASE_ORDER",
                    CreatedBy: "System",
                    Date: DateTime.UtcNow));
            }
        }

        if (stockRequests.Count > 0)
        {
            await _stockLedger.PostRangeAsync(stockRequests, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return po.ToDto();
    }
}

public sealed record DeletePurchaseOrderCommand(string Id) : IRequest;

public sealed class DeletePurchaseOrderCommandHandler : IRequestHandler<DeletePurchaseOrderCommand>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeletePurchaseOrderCommandHandler(
        IPurchaseOrderRepository purchaseOrderRepository,
        IUnitOfWork unitOfWork)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeletePurchaseOrderCommand request, CancellationToken cancellationToken)
    {
        var po = await _purchaseOrderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(PurchaseOrder), request.Id);

        _purchaseOrderRepository.Remove(po);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
