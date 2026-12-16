using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Commands.DeleteClient;

/// <summary>
/// Deletes a client together with its vehicles (the vehicles are part of the
/// Client aggregate and cannot outlive it).
/// </summary>
public sealed record DeleteClientCommand(Guid Id) : IRequest;

public sealed class DeleteClientCommandHandler : IRequestHandler<DeleteClientCommand>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteClientCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteClientCommand command, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(command.Id, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), command.Id);

        _clientRepository.Remove(client);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
