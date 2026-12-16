using FluentValidation;
using MediatR;
using WorkshopOS.Application.Inventory.DTOs;
using WorkshopOS.Application.Inventory.Mappings;
using WorkshopOS.Application.Inventory.Workflow;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Commands.AdjustProductStock;

/// <summary>
/// Corrects the balance of one product and writes the ledger line that
/// explains it. The panel offers two ways to say the same thing, so both are
/// accepted: <paramref name="CountedQuantity"/> is what the shelf was actually
/// counted at (a stock take), <paramref name="Delta"/> is the correction to
/// apply (a signed -2 for shrinkage). A count wins when both arrive, because
/// it is the more direct statement about reality.
///
/// <paramref name="ExpectedPreviousStock"/> is the balance the screen was
/// showing. Where it disagrees with the shelf, nothing is written.
/// </summary>
public sealed record AdjustProductStockCommand(
    string Id,
    decimal? CountedQuantity,
    decimal? Delta,
    string? Reason,
    string? ReferenceId,
    string? CreatedBy,
    DateTime? Date,
    decimal? ExpectedPreviousStock) : IRequest<StockMovementResultDto>;

public sealed class AdjustProductStockCommandValidator : AbstractValidator<AdjustProductStockCommand>
{
    public AdjustProductStockCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Product.IdMaxLength);
        RuleFor(x => x)
            .Must(x => x.CountedQuantity.HasValue || x.Delta.HasValue)
            .WithMessage("Enter the counted quantity or the adjustment to apply.");
        RuleFor(x => x.CountedQuantity)
            .GreaterThanOrEqualTo(0m).WithMessage("The counted quantity cannot be negative.")
            .LessThanOrEqualTo(Product.MaxQuantity)
            .When(x => x.CountedQuantity.HasValue);
        RuleFor(x => x.Delta)
            .InclusiveBetween(-Product.MaxQuantity, Product.MaxQuantity)
            .When(x => x.Delta.HasValue);
        RuleFor(x => x.Reason).MaximumLength(InventoryMovement.ReasonMaxLength);
        RuleFor(x => x.ReferenceId).MaximumLength(InventoryMovement.ReferenceIdMaxLength);
        RuleFor(x => x.CreatedBy).MaximumLength(InventoryMovement.CreatedByMaxLength);
        RuleFor(x => x.ExpectedPreviousStock)
            .GreaterThanOrEqualTo(0m)
            .When(x => x.ExpectedPreviousStock.HasValue);
    }
}

public sealed class AdjustProductStockCommandHandler : IRequestHandler<AdjustProductStockCommand, StockMovementResultDto>
{
    private const string DefaultReason = "Manual inventory count adjustment";

    private readonly IStockLedger _stockLedger;
    private readonly IUnitOfWork _unitOfWork;

    public AdjustProductStockCommandHandler(IStockLedger stockLedger, IUnitOfWork unitOfWork)
    {
        _stockLedger = stockLedger;
        _unitOfWork = unitOfWork;
    }

    public async Task<StockMovementResultDto> Handle(
        AdjustProductStockCommand command,
        CancellationToken cancellationToken)
    {
        var outcome = await _stockLedger.PostAsync(
            new StockMovementRequest(
                ProductId: command.Id,
                Type: MovementType.Adjustment.ToLabel(),
                CountedQuantity: command.CountedQuantity,
                Delta: command.CountedQuantity.HasValue ? null : command.Delta,
                Reason: string.IsNullOrWhiteSpace(command.Reason) ? DefaultReason : command.Reason.Trim(),
                ReferenceId: command.ReferenceId,
                ReferenceType: MovementReferenceType.StockCount.ToLabel(),
                CreatedBy: command.CreatedBy,
                Date: command.Date,
                ExpectedPreviousStock: command.ExpectedPreviousStock),
            cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var movement = outcome.Movement;

        return new StockMovementResultDto(
            movement.ToDto(),
            outcome.Product.ToDto(),
            $"{outcome.Product.Name} adjusted from {movement.PreviousStock:0.###} to {movement.NewStock:0.###} {outcome.Product.Unit}.");
    }
}
