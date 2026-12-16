using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.VehicleExits.DTOs;
using WorkshopOS.Application.VehicleExits.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.VehicleExits;

namespace WorkshopOS.Application.VehicleExits.Commands;

public sealed record CreateVehicleExitCommand(
    string? Id,
    string ClientId,
    string? ClientName,
    string VehicleId,
    string? VehicleName,
    string? Status,
    bool RepairsCompleted,
    bool FinalInspectionDone,
    bool CustomerApproval,
    bool InvoiceSettled,
    bool DocumentsReady,
    bool ReplacedPartsReturned,
    bool ProblemsReported,
    bool RepairSummaryShared,
    bool WarrantyExplained,
    bool CustomerHandoverConfirmed,
    string? RepairSummary,
    string? ReportedProblems,
    string? WarrantyNotes,
    string? HandoverNotes,
    string? Notes,
    DateTime? ExitDate,
    bool IsDemo = false) : IRequest<VehicleExitDto>;

public sealed class CreateVehicleExitCommandValidator : AbstractValidator<CreateVehicleExitCommand>
{
    public CreateVehicleExitCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty().MaximumLength(VehicleExit.ClientIdMaxLength);
        RuleFor(x => x.VehicleId).NotEmpty().MaximumLength(VehicleExit.VehicleIdMaxLength);
    }
}

public sealed class CreateVehicleExitCommandHandler : IRequestHandler<CreateVehicleExitCommand, VehicleExitDto>
{
    private readonly IVehicleExitRepository _exitRepository;
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateVehicleExitCommandHandler(
        IVehicleExitRepository exitRepository,
        IClientRepository clientRepository,
        IUnitOfWork unitOfWork)
    {
        _exitRepository = exitRepository;
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleExitDto> Handle(CreateVehicleExitCommand request, CancellationToken cancellationToken)
    {
        var clientName = request.ClientName;
        var vehicleName = request.VehicleName;

        if ((string.IsNullOrWhiteSpace(clientName) || string.IsNullOrWhiteSpace(vehicleName))
            && Guid.TryParse(request.ClientId, out var clientGuid))
        {
            var client = await _clientRepository.GetByIdAsync(clientGuid, cancellationToken);
            if (client is not null)
            {
                clientName ??= client.Name;
                Guid.TryParse(request.VehicleId, out var vehGuid);
                var veh = client.Vehicles.FirstOrDefault(v => v.Id == vehGuid || v.RegistrationNumber == request.VehicleId);
                if (veh is not null && string.IsNullOrWhiteSpace(vehicleName))
                {
                    vehicleName = $"{veh.RegistrationNumber} ({veh.Make} {veh.Model})".Trim();
                }
            }
        }

        var gatePassNumber = await _exitRepository.NextGatePassNumberAsync(cancellationToken);

        var exit = new VehicleExit(
            id: request.Id,
            gatePassNumber: gatePassNumber,
            clientId: request.ClientId,
            clientName: clientName,
            vehicleId: request.VehicleId,
            vehicleName: vehicleName,
            status: request.Status,
            repairsCompleted: request.RepairsCompleted,
            finalInspectionDone: request.FinalInspectionDone,
            customerApproval: request.CustomerApproval,
            invoiceSettled: request.InvoiceSettled,
            documentsReady: request.DocumentsReady,
            replacedPartsReturned: request.ReplacedPartsReturned,
            problemsReported: request.ProblemsReported,
            repairSummaryShared: request.RepairSummaryShared,
            warrantyExplained: request.WarrantyExplained,
            customerHandoverConfirmed: request.CustomerHandoverConfirmed,
            repairSummary: request.RepairSummary,
            reportedProblems: request.ReportedProblems,
            warrantyNotes: request.WarrantyNotes,
            handoverNotes: request.HandoverNotes,
            notes: request.Notes,
            exitDate: request.ExitDate,
            isDemo: request.IsDemo);

        await _exitRepository.AddAsync(exit, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return exit.ToDto();
    }
}

public sealed record UpdateVehicleExitCommand(
    string Id,
    string ClientId,
    string? ClientName,
    string VehicleId,
    string? VehicleName,
    string? Status,
    bool RepairsCompleted,
    bool FinalInspectionDone,
    bool CustomerApproval,
    bool InvoiceSettled,
    bool DocumentsReady,
    bool ReplacedPartsReturned,
    bool ProblemsReported,
    bool RepairSummaryShared,
    bool WarrantyExplained,
    bool CustomerHandoverConfirmed,
    string? RepairSummary,
    string? ReportedProblems,
    string? WarrantyNotes,
    string? HandoverNotes,
    string? Notes,
    DateTime? ExitDate,
    bool IsDemo = false) : IRequest<VehicleExitDto>;

public sealed class UpdateVehicleExitCommandHandler : IRequestHandler<UpdateVehicleExitCommand, VehicleExitDto>
{
    private readonly IVehicleExitRepository _exitRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateVehicleExitCommandHandler(
        IVehicleExitRepository exitRepository,
        IUnitOfWork unitOfWork)
    {
        _exitRepository = exitRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleExitDto> Handle(UpdateVehicleExitCommand request, CancellationToken cancellationToken)
    {
        var exit = await _exitRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleExit), request.Id);

        exit.Update(
            clientId: request.ClientId,
            clientName: request.ClientName ?? exit.ClientName,
            vehicleId: request.VehicleId,
            vehicleName: request.VehicleName ?? exit.VehicleName,
            status: request.Status,
            repairsCompleted: request.RepairsCompleted,
            finalInspectionDone: request.FinalInspectionDone,
            customerApproval: request.CustomerApproval,
            invoiceSettled: request.InvoiceSettled,
            documentsReady: request.DocumentsReady,
            replacedPartsReturned: request.ReplacedPartsReturned,
            problemsReported: request.ProblemsReported,
            repairSummaryShared: request.RepairSummaryShared,
            warrantyExplained: request.WarrantyExplained,
            customerHandoverConfirmed: request.CustomerHandoverConfirmed,
            repairSummary: request.RepairSummary,
            reportedProblems: request.ReportedProblems,
            warrantyNotes: request.WarrantyNotes,
            handoverNotes: request.HandoverNotes,
            notes: request.Notes,
            exitDate: request.ExitDate,
            isDemo: request.IsDemo);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return exit.ToDto();
    }
}

public sealed record DeleteVehicleExitCommand(string Id) : IRequest;

public sealed class DeleteVehicleExitCommandHandler : IRequestHandler<DeleteVehicleExitCommand>
{
    private readonly IVehicleExitRepository _exitRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteVehicleExitCommandHandler(
        IVehicleExitRepository exitRepository,
        IUnitOfWork unitOfWork)
    {
        _exitRepository = exitRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteVehicleExitCommand request, CancellationToken cancellationToken)
    {
        var exit = await _exitRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleExit), request.Id);

        _exitRepository.Remove(exit);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

