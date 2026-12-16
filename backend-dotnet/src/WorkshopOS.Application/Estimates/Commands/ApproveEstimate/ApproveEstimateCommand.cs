using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Application.WorkOrders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Estimates.Commands.ApproveEstimate;

/// <summary>
/// Records the customer approving the quote. The open work order linked to
/// this estimate (if any) moves to In Progress with an approval timestamp.
/// </summary>
public sealed record ApproveEstimateCommand(Guid Id) : IRequest<EstimateDecisionResultDto>;

public sealed class ApproveEstimateCommandValidator : AbstractValidator<ApproveEstimateCommand>
{
    public ApproveEstimateCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class ApproveEstimateCommandHandler : IRequestHandler<ApproveEstimateCommand, EstimateDecisionResultDto>
{
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ApproveEstimateCommandHandler(
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IUnitOfWork unitOfWork)
    {
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<EstimateDecisionResultDto> Handle(ApproveEstimateCommand command, CancellationToken cancellationToken)
    {
        var estimate = await _estimateRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Estimate", command.Id);

        if (estimate.IsReadOnly)
        {
            throw new ConflictException(
                $"Estimate {estimate.EstimateNumber} has already been {estimate.Status.ToLabel().ToLowerInvariant()}.");
        }

        estimate.Approve();

        var workOrder = await _workOrderRepository.GetOpenByEstimateIdAsync(estimate.Id, cancellationToken);
        workOrder?.MarkApproved();

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new EstimateDecisionResultDto(
            Success: true,
            estimate.ToDto(),
            workOrder?.ToWorkOrderDto());
    }
}
