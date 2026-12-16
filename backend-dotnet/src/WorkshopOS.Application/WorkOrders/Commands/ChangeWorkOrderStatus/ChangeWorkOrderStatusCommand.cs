using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Commands.ChangeWorkOrderStatus;

/// <summary>Quick status change (Start → Complete / Cancel). Terminal states are locked.</summary>
public sealed record ChangeWorkOrderStatusCommand(Guid Id, string Status, string? CancelledReason) : IRequest<WorkOrderDto>;

public sealed class ChangeWorkOrderStatusCommandValidator : AbstractValidator<ChangeWorkOrderStatusCommand>
{
    public ChangeWorkOrderStatusCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Status)
            .NotEmpty()
            .Must(status => WorkOrderStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, In Progress, Completed, Cancelled.");
        RuleFor(x => x.CancelledReason).MaximumLength(WorkOrder.CancelledReasonMaxLength);
    }
}

public sealed class ChangeWorkOrderStatusCommandHandler : IRequestHandler<ChangeWorkOrderStatusCommand, WorkOrderDto>
{
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ChangeWorkOrderStatusCommandHandler(IWorkOrderRepository workOrderRepository, IUnitOfWork unitOfWork)
    {
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<WorkOrderDto> Handle(ChangeWorkOrderStatusCommand command, CancellationToken cancellationToken)
    {
        var workOrder = await _workOrderRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Work order", command.Id);

        WorkOrderStatusMapper.TryFromLabel(command.Status, out var status);
        workOrder.ChangeStatus(status, command.CancelledReason);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return workOrder.ToWorkOrderDto();
    }
}
