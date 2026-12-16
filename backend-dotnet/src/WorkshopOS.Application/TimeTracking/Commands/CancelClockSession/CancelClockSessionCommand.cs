using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.CancelClockSession;

/// <summary>
/// Throws away a mistaken clock-in. Nothing was ever booked, so unlike a
/// closed session there is no ledger line to reverse.
/// </summary>
public sealed record CancelClockSessionCommand(string Id, string? Reason) : IRequest<ClockSessionDto>;

public sealed class CancelClockSessionCommandValidator : AbstractValidator<CancelClockSessionCommand>
{
    public CancelClockSessionCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Reason).MaximumLength(ClockSession.NotesMaxLength);
    }
}

public sealed class CancelClockSessionCommandHandler
    : IRequestHandler<CancelClockSessionCommand, ClockSessionDto>
{
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CancelClockSessionCommandHandler(IClockSessionRepository clockSessionRepository, IUnitOfWork unitOfWork)
    {
        _clockSessionRepository = clockSessionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClockSessionDto> Handle(
        CancelClockSessionCommand command,
        CancellationToken cancellationToken)
    {
        var session = await _clockSessionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Clock session", command.Id);

        if (!string.IsNullOrWhiteSpace(command.Reason))
        {
            session.UpdateNotes(command.Reason);
        }

        session.Cancel();
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return session.ToDto(DateTime.UtcNow);
    }
}
