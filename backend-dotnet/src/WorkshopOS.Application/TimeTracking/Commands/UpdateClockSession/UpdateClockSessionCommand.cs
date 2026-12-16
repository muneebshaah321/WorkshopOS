using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.UpdateClockSession;

/// <summary>
/// Mid-shift corrections: move the session to the job actually being worked,
/// record a break, or add a note. Start and end times are deliberately not
/// editable here — they are the attendance record, and fixing them means
/// cancelling and reopening the session so the change is visible.
/// </summary>
public sealed record UpdateClockSessionCommand(
    string Id,
    string? JobCardId,
    string? JobRef,
    int? BreakMinutes,
    string? Notes) : IRequest<ClockSessionDto>;

public sealed class UpdateClockSessionCommandValidator : AbstractValidator<UpdateClockSessionCommand>
{
    public UpdateClockSessionCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(ClockSession.IdMaxLength);
        RuleFor(x => x.JobCardId).MaximumLength(ClockSession.JobCardIdMaxLength);
        RuleFor(x => x.JobRef).MaximumLength(ClockSession.JobRefMaxLength);
        RuleFor(x => x.BreakMinutes)
            .InclusiveBetween(0, ClockSession.StandardDayMinutes * 2)
            .When(x => x.BreakMinutes.HasValue);
        RuleFor(x => x.Notes).MaximumLength(ClockSession.NotesMaxLength);
    }
}

public sealed class UpdateClockSessionCommandHandler : IRequestHandler<UpdateClockSessionCommand, ClockSessionDto>
{
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateClockSessionCommandHandler(IClockSessionRepository clockSessionRepository, IUnitOfWork unitOfWork)
    {
        _clockSessionRepository = clockSessionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClockSessionDto> Handle(UpdateClockSessionCommand command, CancellationToken cancellationToken)
    {
        var session = await _clockSessionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Clock session", command.Id);

        if (!string.IsNullOrWhiteSpace(command.JobCardId) || command.JobRef is not null)
        {
            session.ReassignJob(command.JobCardId ?? session.JobCardId, command.JobRef ?? session.JobRef);
        }

        if (command.BreakMinutes.HasValue)
        {
            session.SetBreak(command.BreakMinutes.Value);
        }

        if (command.Notes is not null)
        {
            session.UpdateNotes(command.Notes);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return session.ToDto(DateTime.UtcNow);
    }
}
