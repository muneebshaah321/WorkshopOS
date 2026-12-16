using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.WorkOrders.Commands.CreateWorkOrder;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Commands.UpdateWorkOrder;

/// <summary>Replaces a work order's details (the UI's edit form; status flows through transition rules).</summary>
public sealed record UpdateWorkOrderCommand(
    Guid Id,
    string? Technician,
    string? TechnicianName,
    IReadOnlyList<WorkOrderItemInput> Items,
    string? Notes,
    string? PackageName,
    string? Priority,
    string? Status,
    DateTime? StartDate,
    DateTime? DueDate) : IRequest<WorkOrderDto>;

public sealed class UpdateWorkOrderCommandValidator : AbstractValidator<UpdateWorkOrderCommand>
{
    public UpdateWorkOrderCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Notes).MaximumLength(WorkOrder.NotesMaxLength);
        RuleFor(x => x.PackageName).MaximumLength(WorkOrder.PackageNameMaxLength);
        RuleFor(x => x.Technician).MaximumLength(WorkOrder.TechnicianIdMaxLength);
        RuleFor(x => x.TechnicianName).MaximumLength(WorkOrder.TechnicianNameMaxLength);
        RuleFor(x => x.Status)
            .Must(status => string.IsNullOrWhiteSpace(status) || WorkOrderStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, In Progress, Completed, Cancelled.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleFor(x => x.Priority)
            .Must(priority => string.IsNullOrWhiteSpace(priority) || WorkOrderPriorityMapper.TryFromLabel(priority, out _))
            .WithMessage("Priority must be one of: Low, Medium, High.")
            .When(x => !string.IsNullOrWhiteSpace(x.Priority));
        RuleForEach(x => x.Items).ChildRules(item =>
        {
            item.RuleFor(i => i.Name).NotEmpty().MaximumLength(WorkOrderItem.NameMaxLength);
            item.RuleFor(i => i.Quantity).GreaterThan(0);
            item.RuleFor(i => i.Price).GreaterThanOrEqualTo(0).When(i => i.Price.HasValue);
        });
    }
}

public sealed class UpdateWorkOrderCommandHandler : IRequestHandler<UpdateWorkOrderCommand, WorkOrderDto>
{
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateWorkOrderCommandHandler(IWorkOrderRepository workOrderRepository, IUnitOfWork unitOfWork)
    {
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<WorkOrderDto> Handle(UpdateWorkOrderCommand command, CancellationToken cancellationToken)
    {
        var workOrder = await _workOrderRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Work order", command.Id);

        var status = WorkOrderStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : workOrder.Status;
        var priority = WorkOrderPriorityMapper.TryFromLabel(command.Priority, out var parsedPriority)
            ? parsedPriority
            : workOrder.Priority;

        workOrder.UpdateDetails(
            command.Technician ?? workOrder.TechnicianId,
            command.TechnicianName ?? workOrder.TechnicianName,
            command.Items.Select(item => new WorkOrderItem(item.Name, item.Quantity, item.Price ?? 0m)),
            command.Notes,
            command.PackageName,
            priority,
            status,
            command.StartDate ?? workOrder.StartDateUtc,
            command.DueDate ?? workOrder.DueDateUtc);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return workOrder.ToWorkOrderDto();
    }
}
