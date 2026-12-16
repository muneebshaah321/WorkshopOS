using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Estimates.Commands.CreateEstimate;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Commands.UpdateEstimate;

/// <summary>Replaces an estimate's lines and metadata. Blocked once approved / declined.</summary>
public sealed record UpdateEstimateCommand(
    Guid Id,
    IReadOnlyList<EstimateLineInput> Lines,
    decimal TaxPercent,
    decimal DiscountPercent,
    string? Status,
    DateTime? ValidUntil,
    string? Notes) : IRequest<EstimateDto>;

public sealed class UpdateEstimateCommandValidator : AbstractValidator<UpdateEstimateCommand>
{
    public UpdateEstimateCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Lines).NotEmpty().WithMessage("An estimate needs at least one line.");
        RuleFor(x => x.TaxPercent).InclusiveBetween(0, 100);
        RuleFor(x => x.DiscountPercent).InclusiveBetween(0, 100);
        RuleFor(x => x.Notes).MaximumLength(Estimate.NotesMaxLength);
        RuleFor(x => x.Status)
            .Must(status => string.IsNullOrWhiteSpace(status) || EstimateStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, Sent, Approved, Declined.")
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

public sealed class UpdateEstimateCommandHandler : IRequestHandler<UpdateEstimateCommand, EstimateDto>
{
    private readonly IEstimateRepository _estimateRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateEstimateCommandHandler(IEstimateRepository estimateRepository, IUnitOfWork unitOfWork)
    {
        _estimateRepository = estimateRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<EstimateDto> Handle(UpdateEstimateCommand command, CancellationToken cancellationToken)
    {
        var estimate = await _estimateRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Estimate", command.Id);

        if (estimate.IsReadOnly)
        {
            throw new ConflictException(
                $"Estimate {estimate.EstimateNumber} has already been {estimate.Status.ToLabel().ToLowerInvariant()} and can no longer be edited.");
        }

        var status = EstimateStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : estimate.Status;

        estimate.UpdateDetails(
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

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return estimate.ToDto();
    }
}
