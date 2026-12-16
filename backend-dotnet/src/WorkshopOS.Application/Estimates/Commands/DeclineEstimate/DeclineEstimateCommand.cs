using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Estimates.Commands.DeclineEstimate;

/// <summary>
/// Records the customer declining the quote. The open work order linked to
/// this estimate (if any) is cancelled with reason "Estimate declined".
/// </summary>
public sealed record DeclineEstimateCommand(Guid Id) : IRequest<EstimateDecisionResultDto>;

public sealed class DeclineEstimateCommandValidator : AbstractValidator<DeclineEstimateCommand>
{
    public DeclineEstimateCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeclineEstimateCommandHandler : IRequestHandler<DeclineEstimateCommand, EstimateDecisionResultDto>
{
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeclineEstimateCommandHandler(
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IUnitOfWork unitOfWork)
    {
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<EstimateDecisionResultDto> Handle(DeclineEstimateCommand command, CancellationToken cancellationToken)
    {
        var estimate = await _estimateRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Estimate", command.Id);

        if (estimate.IsReadOnly)
        {
            throw new ConflictException(
                $"Estimate {estimate.EstimateNumber} has already been {estimate.Status.ToLabel().ToLowerInvariant()}.");
        }

        estimate.Decline();

        var workOrder = await _workOrderRepository.GetOpenByEstimateIdAsync(estimate.Id, cancellationToken);
        workOrder?.ChangeStatus(WorkOrderStatus.Cancelled, "Estimate declined");

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new EstimateDecisionResultDto(
            Success: true,
            estimate.ToDto(),
            workOrder?.ToWorkOrderDto());
    }
}
