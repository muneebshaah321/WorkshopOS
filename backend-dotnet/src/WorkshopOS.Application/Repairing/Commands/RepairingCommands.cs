using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Inventory.Workflow;
using WorkshopOS.Application.Repairing.DTOs;
using WorkshopOS.Application.Repairing.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Repairing;

namespace WorkshopOS.Application.Repairing.Commands;

public sealed record EstimateItemInput(
    string? Id,
    string? ProductId,
    string? Product,
    string Description,
    decimal Quantity,
    decimal Price);

public sealed record CreateRepairingCommand(
    string? Id,
    string? SequenceNumber,
    string? RepairNumber,
    string? Client,
    string? ClientId,
    string? Fleet,
    string? VehicleId,
    string? ClientName,
    string? VehicleName,
    DateTime? ReceivingDatetime,
    string Fault,
    string? Status,
    IReadOnlyList<EstimateItemInput>? EstimateItems) : IRequest<RepairingDto>;

public sealed class CreateRepairingCommandValidator : AbstractValidator<CreateRepairingCommand>
{
    public CreateRepairingCommandValidator()
    {
        RuleFor(x => x.Fault).NotEmpty().MaximumLength(1000);
    }
}

public sealed class CreateRepairingCommandHandler : IRequestHandler<CreateRepairingCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateRepairingCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(CreateRepairingCommand request, CancellationToken cancellationToken)
    {
        var clientId = request.ClientId ?? request.Client ?? "";
        var vehicleId = request.VehicleId ?? request.Fleet ?? "";
        var seq = request.SequenceNumber ?? request.RepairNumber;
        if (string.IsNullOrWhiteSpace(seq))
            seq = await _repairingRepository.NextSequenceNumberAsync(cancellationToken);

        var items = (request.EstimateItems ?? Array.Empty<EstimateItemInput>())
            .Select(i => new RepairEstimateItem(
                i.Id,
                i.ProductId ?? i.Product,
                i.Description,
                i.Quantity,
                i.Price))
            .ToList();

        var repair = new Domain.Repairing.Repairing(
            request.Id,
            seq,
            clientId,
            vehicleId,
            request.ClientName,
            request.VehicleName,
            request.ReceivingDatetime,
            request.Fault,
            request.Status,
            items,
            jobCard: null,
            invoice: null);

        await _repairingRepository.AddAsync(repair, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record UpdateRepairingCommand(
    string Id,
    string? Fault,
    string? Status,
    DateTime? ReceivingDatetime,
    string? ClientName,
    string? VehicleName) : IRequest<RepairingDto>;

public sealed class UpdateRepairingCommandHandler : IRequestHandler<UpdateRepairingCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateRepairingCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(UpdateRepairingCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        repair.Update(request.Fault, request.Status, request.ReceivingDatetime, request.ClientName, request.VehicleName);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record StartRepairingCommand(string Id, DateTime? When = null) : IRequest<RepairingDto>;

public sealed class StartRepairingCommandHandler : IRequestHandler<StartRepairingCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public StartRepairingCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(StartRepairingCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        repair.Start(request.When);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record CloseRepairingCommand(string Id, DateTime? When = null) : IRequest<RepairingDto>;

public sealed class CloseRepairingCommandHandler : IRequestHandler<CloseRepairingCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IStockLedger _stockLedger;
    private readonly IUnitOfWork _unitOfWork;

    public CloseRepairingCommandHandler(
        IRepairingRepository repairingRepository,
        IStockLedger stockLedger,
        IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _stockLedger = stockLedger;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(CloseRepairingCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        repair.Close(request.When);

        if (!repair.StockDeducted)
        {
            foreach (var item in repair.EstimateItems)
            {
                if (!string.IsNullOrWhiteSpace(item.ProductId) && item.Quantity > 0)
                {
                    try
                    {
                        await _stockLedger.PostAsync(new StockMovementRequest(
                            ProductId: item.ProductId,
                            Type: "STOCK_OUT",
                            Quantity: item.Quantity,
                            Reason: $"Consumed in repair {repair.SequenceNumber}",
                            ReferenceId: repair.SequenceNumber,
                            ReferenceType: "repair_order",
                            Date: DateTime.UtcNow), cancellationToken);
                    }
                    catch
                    {
                        // Storable item deduction is best effort if non-storable or already adjusted
                    }
                }
            }
            repair.MarkStockDeducted();
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record UpdateEstimateCommand(
    string Id,
    IReadOnlyList<EstimateItemInput> Items) : IRequest<RepairingDto>;

public sealed class UpdateEstimateCommandHandler : IRequestHandler<UpdateEstimateCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateEstimateCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(UpdateEstimateCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        var items = (request.Items ?? Array.Empty<EstimateItemInput>())
            .Select(i => new RepairEstimateItem(
                i.Id,
                i.ProductId ?? i.Product,
                i.Description,
                i.Quantity,
                i.Price))
            .ToList();

        repair.UpdateEstimate(items);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record UpdateJobCardCommand(
    string Id,
    string? AssignedEmployee,
    string? AssignedEmployeeName,
    decimal LaborHours,
    decimal LaborRate,
    string? Status,
    string? Notes) : IRequest<RepairingDto>;

public sealed class UpdateJobCardCommandHandler : IRequestHandler<UpdateJobCardCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateJobCardCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(UpdateJobCardCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        repair.UpdateJobCard(
            request.AssignedEmployee,
            request.AssignedEmployeeName,
            request.LaborHours,
            request.LaborRate,
            request.Status,
            request.Notes);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record GenerateRepairInvoiceCommand(
    string Id,
    DateTime? IssuedDate = null,
    string? Notes = null) : IRequest<RepairingDto>;

public sealed class GenerateRepairInvoiceCommandHandler : IRequestHandler<GenerateRepairInvoiceCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IStockLedger _stockLedger;
    private readonly IUnitOfWork _unitOfWork;

    public GenerateRepairInvoiceCommandHandler(
        IRepairingRepository repairingRepository,
        IStockLedger stockLedger,
        IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _stockLedger = stockLedger;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(GenerateRepairInvoiceCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        if (string.IsNullOrWhiteSpace(repair.Invoice.InvoiceNumber))
        {
            var invNum = await _repairingRepository.NextInvoiceNumberAsync(cancellationToken);
            repair.GenerateInvoice(invNum, request.IssuedDate, request.Notes);
        }

        if (!repair.StockDeducted)
        {
            foreach (var item in repair.EstimateItems)
            {
                if (!string.IsNullOrWhiteSpace(item.ProductId) && item.Quantity > 0)
                {
                    try
                    {
                        await _stockLedger.PostAsync(new StockMovementRequest(
                            ProductId: item.ProductId,
                            Type: "STOCK_OUT",
                            Quantity: item.Quantity,
                            Reason: $"Parts deducted on invoice for repair {repair.SequenceNumber}",
                            ReferenceId: repair.SequenceNumber,
                            ReferenceType: "repair_order",
                            Date: DateTime.UtcNow), cancellationToken);
                    }
                    catch
                    {
                        // Best effort
                    }
                }
            }
            repair.MarkStockDeducted();
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record UpdateRepairInvoiceCommand(
    string Id,
    decimal TotalAmount,
    decimal? PaymentAmount,
    decimal? PaidAmount,
    string? PaymentMethod,
    string? PaymentStatus,
    string? Notes) : IRequest<RepairingDto>;

public sealed class UpdateRepairInvoiceCommandHandler : IRequestHandler<UpdateRepairInvoiceCommand, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateRepairInvoiceCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<RepairingDto> Handle(UpdateRepairInvoiceCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        var payment = request.PaymentAmount ?? (request.PaidAmount > repair.Invoice.PaidAmount ? request.PaidAmount - repair.Invoice.PaidAmount : null);
        if (payment.HasValue && payment.Value > 0)
        {
            repair.RecordPayment(payment.Value, request.PaymentMethod ?? "Cash");
        }

        repair.UpdateInvoice(
            request.TotalAmount > 0 ? request.TotalAmount : repair.Invoice.TotalAmount,
            request.PaymentMethod,
            request.PaymentStatus,
            request.Notes);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return repair.ToDto();
    }
}

public sealed record DeleteRepairingCommand(string Id) : IRequest<Unit>;

public sealed class DeleteRepairingCommandHandler : IRequestHandler<DeleteRepairingCommand, Unit>
{
    private readonly IRepairingRepository _repairingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteRepairingCommandHandler(IRepairingRepository repairingRepository, IUnitOfWork unitOfWork)
    {
        _repairingRepository = repairingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Unit> Handle(DeleteRepairingCommand request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        _repairingRepository.Remove(repair);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Unit.Value;
    }
}

