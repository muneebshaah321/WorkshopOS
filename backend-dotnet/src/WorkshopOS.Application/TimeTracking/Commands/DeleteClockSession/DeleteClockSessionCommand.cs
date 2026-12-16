using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.DeleteClockSession;

/// <summary>
/// Removes an open or cancelled session. Closed ones are refused — their
/// hours are already on the timesheet, so the honest path is to reject that
/// ledger line rather than delete the evidence behind it.
/// </summary>
public sealed record DeleteClockSessionCommand(string Id) : IRequest;

public sealed class DeleteClockSessionCommandValidator : AbstractValidator<DeleteClockSessionCommand>
{
    public DeleteClockSessionCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteClockSessionCommandHandler : IRequestHandler<DeleteClockSessionCommand>
{
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteClockSessionCommandHandler(IClockSessionRepository clockSessionRepository, IUnitOfWork unitOfWork)
    {
        _clockSessionRepository = clockSessionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteClockSessionCommand command, CancellationToken cancellationToken)
    {
        var session = await _clockSessionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Clock session", command.Id);

        session.EnsureDeletable();

        _clockSessionRepository.Remove(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
