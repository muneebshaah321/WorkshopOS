using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Queries.GetWorkOrders;

/// <summary>
/// Returns a page of work orders supporting free-text search (order number,
/// client/vehicle names, package, notes), status and client/vehicle identity
/// filters.
/// </summary>
public sealed record GetWorkOrdersQuery(
    string? Search = null,
    string? Status = null,
    Guid? ClientId = null,
    Guid? VehicleId = null,
    int Page = 1,
    int PageSize = 15) : IRequest<PagedResult<WorkOrderDto>>;

public sealed class GetWorkOrdersQueryValidator : AbstractValidator<GetWorkOrdersQuery>
{
    public GetWorkOrdersQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(status => WorkOrderStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, In Progress, Completed, Cancelled.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
    }
}

public sealed class GetWorkOrdersQueryHandler : IRequestHandler<GetWorkOrdersQuery, PagedResult<WorkOrderDto>>
{
    private readonly IWorkOrderRepository _workOrderRepository;

    public GetWorkOrdersQueryHandler(IWorkOrderRepository workOrderRepository)
    {
        _workOrderRepository = workOrderRepository;
    }

    public async Task<PagedResult<WorkOrderDto>> Handle(GetWorkOrdersQuery query, CancellationToken cancellationToken)
    {
        WorkOrderStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status) && WorkOrderStatusMapper.TryFromLabel(query.Status, out var parsed))
        {
            status = parsed;
        }

        var (workOrders, totalCount) = await _workOrderRepository.GetPagedAsync(
            query.Search,
            status,
            query.ClientId,
            query.VehicleId,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<WorkOrderDto>(
            workOrders.Select(workOrder => workOrder.ToWorkOrderDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
