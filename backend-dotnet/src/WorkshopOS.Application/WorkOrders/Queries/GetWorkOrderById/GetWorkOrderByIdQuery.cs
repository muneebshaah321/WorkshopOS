using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Queries.GetWorkOrderById;

public sealed record GetWorkOrderByIdQuery(Guid Id) : IRequest<WorkOrderDto>;

public sealed class GetWorkOrderByIdQueryValidator : AbstractValidator<GetWorkOrderByIdQuery>
{
    public GetWorkOrderByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class GetWorkOrderByIdQueryHandler : IRequestHandler<GetWorkOrderByIdQuery, WorkOrderDto>
{
    private readonly IWorkOrderRepository _workOrderRepository;

    public GetWorkOrderByIdQueryHandler(IWorkOrderRepository workOrderRepository)
    {
        _workOrderRepository = workOrderRepository;
    }

    public async Task<WorkOrderDto> Handle(GetWorkOrderByIdQuery query, CancellationToken cancellationToken)
    {
        var workOrder = await _workOrderRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Work order", query.Id);

        return workOrder.ToWorkOrderDto();
    }
}
