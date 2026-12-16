using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Purchases.DTOs;
using WorkshopOS.Application.Purchases.Mappings;
using WorkshopOS.Domain.Purchases;

namespace WorkshopOS.Application.Purchases.Queries;

public sealed record GetPurchaseOrdersQuery(
    string? Search,
    string? Status,
    int PageNumber = 1,
    int PageSize = 50) : IRequest<PagedResult<PurchaseOrderDto>>;

public sealed class GetPurchaseOrdersQueryHandler : IRequestHandler<GetPurchaseOrdersQuery, PagedResult<PurchaseOrderDto>>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;

    public GetPurchaseOrdersQueryHandler(IPurchaseOrderRepository purchaseOrderRepository)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
    }

    public async Task<PagedResult<PurchaseOrderDto>> Handle(GetPurchaseOrdersQuery request, CancellationToken cancellationToken)
    {
        var (items, totalCount) = await _purchaseOrderRepository.GetPagedAsync(
            request.Search,
            request.Status,
            request.PageNumber,
            request.PageSize,
            cancellationToken);

        var dtos = items.Select(x => x.ToDto()).ToList();
        return new PagedResult<PurchaseOrderDto>(dtos, request.PageNumber, request.PageSize, totalCount);
    }
}

public sealed record GetPurchaseOrderByIdQuery(string Id) : IRequest<PurchaseOrderDto>;

public sealed class GetPurchaseOrderByIdQueryHandler : IRequestHandler<GetPurchaseOrderByIdQuery, PurchaseOrderDto>
{
    private readonly IPurchaseOrderRepository _purchaseOrderRepository;

    public GetPurchaseOrderByIdQueryHandler(IPurchaseOrderRepository purchaseOrderRepository)
    {
        _purchaseOrderRepository = purchaseOrderRepository;
    }

    public async Task<PurchaseOrderDto> Handle(GetPurchaseOrderByIdQuery request, CancellationToken cancellationToken)
    {
        var po = await _purchaseOrderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(PurchaseOrder), request.Id);

        return po.ToDto();
    }
}
