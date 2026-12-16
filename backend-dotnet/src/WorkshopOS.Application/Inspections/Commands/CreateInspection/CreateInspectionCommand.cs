using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Mappings;
using WorkshopOS.Application.Inspections.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Inspections.Commands.CreateInspection;

public sealed record ChecklistItemInput(string Label, string? Category, string? Status, string? Notes);

/// <summary>
/// Records a completed vehicle inspection. When the checklist detects
/// failed / attention items, the workflow automatically generates the
/// estimate and work order in the same transaction. Historical imports
/// set <paramref name="SuppressWorkflowAutomation"/> because the imported
/// estimate / work order records already represent that output.
/// </summary>
public sealed record CreateInspectionCommand(
    Guid ClientId,
    Guid VehicleId,
    int? Mileage,
    string? Inspector,
    string? InspectorName,
    DateTime InspectedAt,
    IReadOnlyList<ChecklistItemInput> Checklist,
    IReadOnlyList<string>? Photos,
    string? Notes,
    string? Recommendations,
    bool SuppressWorkflowAutomation = false) : IRequest<InspectionWorkflowResultDto>;

public sealed class CreateInspectionCommandValidator : AbstractValidator<CreateInspectionCommand>
{
    public CreateInspectionCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.VehicleId).NotEmpty();
        RuleFor(x => x.InspectedAt)
            .Must(date => date > new DateTime(2000, 1, 1, 0, 0, 0, DateTimeKind.Utc))
            .WithMessage("Inspection date is required.");
        RuleFor(x => x.Mileage).GreaterThanOrEqualTo(0).When(x => x.Mileage.HasValue);
        RuleFor(x => x.Checklist).NotEmpty().WithMessage("An inspection needs at least one checklist item.");
        // Note: a checklist where every row is still "na" / blank is allowed —
        // CSV imports create such inspections; the overall status stays "pending".
        RuleFor(x => x.Photos)
            .Must(photos => photos is null || photos.Count(p => !string.IsNullOrWhiteSpace(p)) <= Inspection.MaxPhotos)
            .WithMessage($"An inspection can hold at most {Inspection.MaxPhotos} photos.");
        RuleFor(x => x.Notes).MaximumLength(Inspection.NotesMaxLength);
        RuleFor(x => x.Recommendations).MaximumLength(Inspection.RecommendationsMaxLength);
        RuleFor(x => x.Inspector).MaximumLength(Inspection.InspectorIdMaxLength);
        RuleFor(x => x.InspectorName).MaximumLength(Inspection.InspectorNameMaxLength);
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

public sealed class CreateInspectionCommandHandler : IRequestHandler<CreateInspectionCommand, InspectionWorkflowResultDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IInspectionWorkPackageService _workPackageService;
    private readonly IUnitOfWork _unitOfWork;

    public CreateInspectionCommandHandler(
        IClientRepository clientRepository,
        IInspectionRepository inspectionRepository,
        IEstimateRepository estimateRepository,
        IWorkOrderRepository workOrderRepository,
        IInspectionWorkPackageService workPackageService,
        IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _inspectionRepository = inspectionRepository;
        _estimateRepository = estimateRepository;
        _workOrderRepository = workOrderRepository;
        _workPackageService = workPackageService;
        _unitOfWork = unitOfWork;
    }

    public async Task<InspectionWorkflowResultDto> Handle(CreateInspectionCommand command, CancellationToken cancellationToken)
    {
        var (client, vehicle) = await ClientVehicleResolver.ResolveAsync(
            _clientRepository, command.ClientId, command.VehicleId, cancellationToken);

        var sequenceNumber = await _inspectionRepository.NextSequenceNumberAsync(cancellationToken);
        var inspection = new Inspection(
            sequenceNumber,
            command.ClientId,
            client.Name,
            command.VehicleId,
            VehicleDisplay.WithDash(vehicle),
            command.Mileage,
            command.Inspector,
            command.InspectorName,
            command.InspectedAt,
            command.Checklist.Select(item => new InspectionChecklistItem(
                item.Label,
                item.Category,
                ParseStatus(item.Status),
                item.Notes)),
            command.Photos,
            command.Notes,
            command.Recommendations);

        await _inspectionRepository.AddAsync(inspection, cancellationToken);

        if (inspection.HasIssues && !command.SuppressWorkflowAutomation)
        {
            await _workPackageService.GenerateAsync(inspection, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await InspectionResultBuilder.BuildAsync(inspection, _estimateRepository, _workOrderRepository, cancellationToken);
    }

    private static ChecklistItemStatus ParseStatus(string? status) =>
        ChecklistItemStatusMapper.TryFromCode(status, out var parsed) ? parsed : ChecklistItemStatus.NotAssessed;
}
