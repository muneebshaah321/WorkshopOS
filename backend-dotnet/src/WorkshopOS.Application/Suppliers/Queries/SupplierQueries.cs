using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Suppliers.DTOs;
using WorkshopOS.Domain.Suppliers;

namespace WorkshopOS.Application.Suppliers.Queries;

public sealed record GetSuppliersQuery(string? Search, int Page = 1, int PageSize = 100)
    : IRequest<PagedResult<SupplierDto>>;

public sealed class GetSuppliersQueryHandler : IRequestHandler<GetSuppliersQuery, PagedResult<SupplierDto>>
{
    private readonly ISupplierRepository _supplierRepository;

    public GetSuppliersQueryHandler(ISupplierRepository supplierRepository)
    {
        _supplierRepository = supplierRepository;
    }

    public async Task<PagedResult<SupplierDto>> Handle(GetSuppliersQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _supplierRepository.GetPagedAsync(request.Search, request.Page, request.PageSize, cancellationToken);
        var dtos = items.Select(s => new SupplierDto(
            s.Id, s.Name, s.Company, s.Phone, s.Email, s.Address, s.Notes, s.OutstandingAmount, s.IsDemo, s.CreatedAtUtc, s.UpdatedAtUtc)).ToList();

        return new PagedResult<SupplierDto>(dtos, request.Page, request.PageSize, total);
    }
}

public sealed record GetSupplierByIdQuery(string Id) : IRequest<SupplierDto>;

public sealed class GetSupplierByIdQueryHandler : IRequestHandler<GetSupplierByIdQuery, SupplierDto>
{
    private readonly ISupplierRepository _supplierRepository;

    public GetSupplierByIdQueryHandler(ISupplierRepository supplierRepository)
    {
        _supplierRepository = supplierRepository;
    }

    public async Task<SupplierDto> Handle(GetSupplierByIdQuery request, CancellationToken cancellationToken)
    {
        var s = await _supplierRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Supplier), request.Id);

        return new SupplierDto(
            s.Id, s.Name, s.Company, s.Phone, s.Email, s.Address, s.Notes, s.OutstandingAmount, s.IsDemo, s.CreatedAtUtc, s.UpdatedAtUtc);
    }
}
