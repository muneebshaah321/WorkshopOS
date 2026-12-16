using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Estimates.Commands.CreateEstimate;

public sealed record EstimateLineInput(
    string Description,
    decimal Quantity,
    decimal? UnitPrice,
    string? Kind,
    string? SourceItem,
    string? Severity);

/// <summary>Creates a priced quotation for one of a client's vehicles.</summary>
public sealed record CreateEstimateCommand(
    Guid ClientId,
    Guid VehicleId,
    Guid? InspectionId,
    IReadOnlyList<EstimateLineInput> Lines,
    decimal TaxPercent,
    decimal DiscountPercent,
    string? Status,
    DateTime? ValidUntil,
    string? Notes) : IRequest<EstimateDto>;

public sealed class CreateEstimateCommandValidator : AbstractValidator<CreateEstimateCommand>
{
    public CreateEstimateCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.VehicleId).NotEmpty();
        RuleFor(x => x.Lines).NotEmpty().WithMessage("An estimate needs at least one line.");
        RuleFor(x => x.TaxPercent).InclusiveBetween(0, 100);
        RuleFor(x => x.DiscountPercent).InclusiveBetween(0, 100);
        RuleFor(x => x.Notes).MaximumLength(Estimate.NotesMaxLength);
        RuleFor(x => x.Status)
            .Must(status => status is null ||
                (EstimateStatusMapper.TryFromLabel(status, out var parsed) &&
                 parsed is EstimateStatus.Draft or EstimateStatus.Pending or EstimateStatus.Sent))
            .WithMessage("New estimates can start as Draft, Pending or Sent.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.Description).NotEmpty().MaximumLength(EstimateLine.DescriptionMaxLength);
            line.RuleFor(l => l.Quantity).GreaterThan(0);
            line.RuleFor(l => l.UnitPrice).GreaterThanOrEqualTo(0).When(l => l.UnitPrice.HasValue);
            line.RuleFor(l => l.Kind)
                .Must(kind => string.IsNullOrWhiteSpace(kind) ||
                    kind.Trim().ToLowerInvariant() is EstimateLine.KindPart or EstimateLine.KindService or EstimateLine.KindLabour or EstimateLine.KindOther)
                .WithMessage("Line kind must be one of: part, service, labour, other.");
            line.RuleFor(l => l.SourceItem).MaximumLength(EstimateLine.SourceItemMaxLength);
            line.RuleFor(l => l.Severity).MaximumLength(EstimateLine.SeverityMaxLength);
        });
    }
}

public sealed class CreateEstimateCommandHandler : IRequestHandler<CreateEstimateCommand, EstimateDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateEstimateCommandHandler(
        IClientRepository clientRepository,
        IInspectionRepository inspectionRepository,
        IEstimateRepository estimateRepository,
        IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _inspectionRepository = inspectionRepository;
        _estimateRepository = estimateRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<EstimateDto> Handle(CreateEstimateCommand command, CancellationToken cancellationToken)
    {
        var (client, vehicle) = await ClientVehicleResolver.ResolveAsync(
            _clientRepository, command.ClientId, command.VehicleId, cancellationToken);

        if (command.InspectionId is { } inspectionId
            && await _inspectionRepository.GetByIdAsync(inspectionId, cancellationToken) is null)
        {
            throw new NotFoundException("Inspection", inspectionId);
        }

        var estimateNumber = await _estimateRepository.NextSequenceNumberAsync(cancellationToken);

        var status = EstimateStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : EstimateStatus.Pending;

        var estimate = new Estimate(
            estimateNumber,
            command.ClientId,
            client.Name,
            command.VehicleId,
            VehicleDisplay.WithParentheses(vehicle),
            command.InspectionId,
            command.Lines.Select(line => new EstimateLine(
                line.Description,
                line.Quantity,
                line.UnitPrice ?? 0m,
                line.Kind,
                line.SourceItem,
                line.Severity)),
            command.TaxPercent,
            command.DiscountPercent,
            status,
            command.ValidUntil,
            command.Notes);

        await _estimateRepository.AddAsync(estimate, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return estimate.ToDto();
    }
}
