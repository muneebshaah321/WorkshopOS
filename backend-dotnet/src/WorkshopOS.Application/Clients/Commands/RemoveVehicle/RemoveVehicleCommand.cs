using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Commands.RemoveVehicle;

/// <summary>Removes a vehicle from a client's fleet.</summary>
public sealed record RemoveVehicleCommand(Guid ClientId, Guid VehicleId) : IRequest;

public sealed class RemoveVehicleCommandHandler : IRequestHandler<RemoveVehicleCommand>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public RemoveVehicleCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(RemoveVehicleCommand command, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(command.ClientId, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), command.ClientId);

        if (!client.RemoveVehicle(command.VehicleId))
        {
            throw new NotFoundException(nameof(Vehicle), command.VehicleId);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
