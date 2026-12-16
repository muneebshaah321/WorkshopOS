using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.WorkOrders.DTOs;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.WorkOrders.Commands.CreateWorkOrder;

public sealed record WorkOrderItemInput(string Name, decimal Quantity, decimal? Price);

/// <summary>Opens a workshop job for one of a client's vehicles, optionally linked to an inspection / estimate.</summary>
public sealed record CreateWorkOrderCommand(
    Guid ClientId,
    Guid VehicleId,
    Guid? InspectionId,
    Guid? EstimateId,
    string? Technician,
    string? TechnicianName,
    string? Status,
    string? Priority,
    string? Notes,
    string? PackageName,
    IReadOnlyList<WorkOrderItemInput> Items,
    DateTime? StartDate,
    DateTime? DueDate) : IRequest<WorkOrderDto>;

public sealed class CreateWorkOrderCommandValidator : AbstractValidator<CreateWorkOrderCommand>
{
    public CreateWorkOrderCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.VehicleId).NotEmpty();
        RuleFor(x => x.Notes).MaximumLength(WorkOrder.NotesMaxLength);
        RuleFor(x => x.PackageName).MaximumLength(WorkOrder.PackageNameMaxLength);
        RuleFor(x => x.Technician).MaximumLength(WorkOrder.TechnicianIdMaxLength);
        RuleFor(x => x.TechnicianName).MaximumLength(WorkOrder.TechnicianNameMaxLength);
        RuleFor(x => x.Status)
            .Must(status => WorkOrderStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, In Progress, Completed, Cancelled.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleFor(x => x.Priority)
            .Must(priority => WorkOrderPriorityMapper.TryFromLabel(priority, out _))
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

public sealed class CreateWorkOrderCommandHandler : IRequestHandler<CreateWorkOrderCommand, WorkOrderDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateWorkOrderCommandHandler(
        IClientRepository clientRepository,
        IInspectionRepository inspectionRepository,
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _inspectionRepository = inspectionRepository;
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<WorkOrderDto> Handle(CreateWorkOrderCommand command, CancellationToken cancellationToken)
    {
        var (client, vehicle) = await ClientVehicleResolver.ResolveAsync(
            _clientRepository, command.ClientId, command.VehicleId, cancellationToken);

        if (command.InspectionId is { } inspectionId
            && await _inspectionRepository.GetByIdAsync(inspectionId, cancellationToken) is null)
        {
            throw new NotFoundException("Inspection", inspectionId);
        }

        if (command.EstimateId is { } estimateId
            && await _estimateRepository.GetByIdAsync(estimateId, cancellationToken) is null)
        {
            throw new NotFoundException("Estimate", estimateId);
        }

        var orderNumber = await _workOrderRepository.NextSequenceNumberAsync(cancellationToken);

        var status = WorkOrderStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : WorkOrderStatus.Draft;
        var priority = WorkOrderPriorityMapper.TryFromLabel(command.Priority, out var parsedPriority)
            ? parsedPriority
            : WorkOrderPriority.Medium;

        var workOrder = new WorkOrder(
            orderNumber,
            command.ClientId,
            client.Name,
            command.VehicleId,
            VehicleDisplay.WithParentheses(vehicle),
            command.InspectionId,
            command.EstimateId,
            command.Technician,
            command.TechnicianName,
            command.Items.Select(item => new WorkOrderItem(item.Name, item.Quantity, item.Price ?? 0m)),
            command.Notes,
            command.PackageName,
            status,
            priority,
            command.StartDate,
            command.DueDate);

        await _workOrderRepository.AddAsync(workOrder, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return workOrder.ToWorkOrderDto();
    }
}
