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

namespace WorkshopOS.Application.Inspections.Commands.GenerateWorkPackage;

/// <summary>
/// Runs the Inspection → Estimate → Work Order workflow on demand
/// (idempotent: if the inspection already links an estimate, that one is
/// returned instead of generating a duplicate).
/// </summary>
public sealed record GenerateWorkPackageCommand(Guid InspectionId) : IRequest<InspectionWorkflowResultDto>;

public sealed class GenerateWorkPackageCommandValidator : AbstractValidator<GenerateWorkPackageCommand>
{
    public GenerateWorkPackageCommandValidator()
    {
        RuleFor(x => x.InspectionId).NotEmpty();
    }
}

public sealed class GenerateWorkPackageCommandHandler : IRequestHandler<GenerateWorkPackageCommand, InspectionWorkflowResultDto>
{
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IInspectionWorkPackageService _workPackageService;
    private readonly IUnitOfWork _unitOfWork;

    public GenerateWorkPackageCommandHandler(
        IInspectionRepository inspectionRepository,
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IInspectionWorkPackageService workPackageService,
        IUnitOfWork unitOfWork)
    {
        _inspectionRepository = inspectionRepository;
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _workPackageService = workPackageService;
        _unitOfWork = unitOfWork;
    }

    public async Task<InspectionWorkflowResultDto> Handle(GenerateWorkPackageCommand command, CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(command.InspectionId, cancellationToken)
            ?? throw new NotFoundException("Inspection", command.InspectionId);

        if (inspection.EstimateId is null && inspection.HasIssues)
        {
            await _workPackageService.GenerateAsync(inspection, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return await InspectionResultBuilder.BuildAsync(inspection, _estimateRepository, _workOrderRepository, cancellationToken);
    }
}
