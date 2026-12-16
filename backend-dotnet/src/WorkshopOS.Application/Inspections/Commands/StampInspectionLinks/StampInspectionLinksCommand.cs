using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Inspections.Commands.CreateInspection;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Inspections.Commands.StampInspectionLinks;

/// <summary>
/// Records which estimate / work order belong to an inspection. Used by the
/// frontend adapter after it drives the estimate-first workflow, so the
/// backend links stay as truthful as the atomic generation path.
/// </summary>
public sealed record StampInspectionLinksCommand(
    Guid Id,
    Guid? EstimateId,
    Guid? WorkOrderId) : IRequest<InspectionWorkflowResultDto>;

public sealed class StampInspectionLinksCommandValidator : AbstractValidator<StampInspectionLinksCommand>
{
    public StampInspectionLinksCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class StampInspectionLinksCommandHandler
    : IRequestHandler<StampInspectionLinksCommand, InspectionWorkflowResultDto>
{
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public StampInspectionLinksCommandHandler(
        IInspectionRepository inspectionRepository,
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IUnitOfWork unitOfWork)
    {
        _inspectionRepository = inspectionRepository;
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<InspectionWorkflowResultDto> Handle(
        StampInspectionLinksCommand command,
        CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Inspection", command.Id);

        if (command.EstimateId.HasValue)
        {
            _ = await _estimateRepository.GetByIdAsync(command.EstimateId.Value, cancellationToken)
                ?? throw new NotFoundException("Estimate", command.EstimateId.Value);
        }

        if (command.WorkOrderId.HasValue)
        {
            _ = await _workOrderRepository.GetByIdAsync(command.WorkOrderId.Value, cancellationToken)
                ?? throw new NotFoundException("WorkOrder", command.WorkOrderId.Value);
        }

        inspection.StampLinks(command.EstimateId, command.WorkOrderId);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await InspectionResultBuilder.BuildAsync(
            inspection,
            _estimateRepository,
            _workOrderRepository,
            cancellationToken);
    }
}
