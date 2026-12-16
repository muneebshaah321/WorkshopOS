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

namespace WorkshopOS.Application.Inspections.Commands.UpdateInspection;

/// <summary>
/// Replaces an inspection's details (the UI's edit form). When the edited
/// checklist now detects issues and no estimate has been generated yet, the
/// workflow generates the estimate + work order in the same transaction.
/// </summary>
public sealed record UpdateInspectionCommand(
    Guid Id,
    int? Mileage,
    string? Inspector,
    string? InspectorName,
    DateTime InspectedAt,
    IReadOnlyList<ChecklistItemInput> Checklist,
    IReadOnlyList<string>? Photos,
    string? Notes,
    string? Recommendations) : IRequest<InspectionWorkflowResultDto>;

public sealed class UpdateInspectionCommandValidator : AbstractValidator<UpdateInspectionCommand>
{
    public UpdateInspectionCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.InspectedAt)
            .Must(date => date > new DateTime(2000, 1, 1, 0, 0, 0, DateTimeKind.Utc))
            .WithMessage("Inspection date is required.");
        RuleFor(x => x.Mileage).GreaterThanOrEqualTo(0).When(x => x.Mileage.HasValue);
        RuleFor(x => x.Checklist).NotEmpty().WithMessage("An inspection needs at least one checklist item.");
        // Note: unassessed ("na"/blank) checklists are allowed — CSV imports and
        // partial saves create them; the overall status stays "pending".
        RuleFor(x => x.Photos)
            .Must(photos => photos is null || photos.Count(p => !string.IsNullOrWhiteSpace(p)) <= Inspection.MaxPhotos)
            .WithMessage($"An inspection can hold at most {Inspection.MaxPhotos} photos.");
        RuleFor(x => x.Notes).MaximumLength(Inspection.NotesMaxLength);
        RuleFor(x => x.Recommendations).MaximumLength(Inspection.RecommendationsMaxLength);
        RuleForEach(x => x.Checklist).ChildRules(item =>
        {
            item.RuleFor(i => i.Label).NotEmpty().MaximumLength(InspectionChecklistItem.LabelMaxLength);
            item.RuleFor(i => i.Category).MaximumLength(InspectionChecklistItem.CategoryMaxLength);
            item.RuleFor(i => i.Notes).MaximumLength(InspectionChecklistItem.NotesMaxLength);
        });
        RuleForEach(x => x.Checklist)
            .Must(item => item.Status is null || ChecklistItemStatusMapper.TryFromCode(item.Status, out _))
            .WithMessage("Checklist statuses must be one of: pass, attention, fail, na (or empty for not assessed).");
    }
}

public sealed class UpdateInspectionCommandHandler : IRequestHandler<UpdateInspectionCommand, InspectionWorkflowResultDto>
{
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IInspectionWorkPackageService _workPackageService;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateInspectionCommandHandler(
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

    public async Task<InspectionWorkflowResultDto> Handle(UpdateInspectionCommand command, CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Inspection", command.Id);

        inspection.UpdateDetails(
            command.Mileage,
            command.Inspector,
            command.InspectorName,
            command.InspectedAt,
            command.Checklist.Select(item => new InspectionChecklistItem(
                item.Label,
                item.Category,
                ChecklistItemStatusMapper.TryFromCode(item.Status, out var status) ? status : ChecklistItemStatus.NotAssessed,
                item.Notes)),
            command.Photos,
            command.Notes,
            command.Recommendations);

        if (inspection.HasIssues && inspection.EstimateId is null)
        {
            // An estimate may already exist for this inspection even when the
            // link stamp is missing (e.g. it was created through the
            // estimate-first workflow). Never generate a duplicate package.
            var existingEstimate = await _estimateRepository.GetByInspectionIdAsync(inspection.Id, cancellationToken);
            if (existingEstimate is null)
            {
                await _workPackageService.GenerateAsync(inspection, cancellationToken);
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await InspectionResultBuilder.BuildAsync(inspection, _estimateRepository, _workOrderRepository, cancellationToken);
    }
}
