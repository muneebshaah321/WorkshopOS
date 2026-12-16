using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.EndClockSession;

/// <summary>
/// Clocks a technician out and books the worked time as a labour line.
/// Either the session id or the technician is enough — the floor button only
/// knows who is standing in front of it — and the session must be open, so a
/// double click cannot book the same hours twice.
/// </summary>
public sealed record EndClockSessionCommand(
    string? SessionId,
    string? TechnicianId,
    DateTime? EndedAtUtc,
    int? BreakMinutes,
    string? Notes) : IRequest<ClockOutResultDto>;

public sealed class EndClockSessionCommandValidator : AbstractValidator<EndClockSessionCommand>
{
    public EndClockSessionCommandValidator()
    {
        RuleFor(x => x.SessionId).MaximumLength(ClockSession.IdMaxLength);
        RuleFor(x => x.TechnicianId).MaximumLength(ClockSession.TechnicianIdMaxLength);
        RuleFor(x => x.BreakMinutes).GreaterThanOrEqualTo(0).When(x => x.BreakMinutes.HasValue);
        RuleFor(x => x.Notes).MaximumLength(ClockSession.NotesMaxLength);
        RuleFor(x => x)
            .Must(x => !string.IsNullOrWhiteSpace(x.SessionId) || !string.IsNullOrWhiteSpace(x.TechnicianId))
            .WithMessage("Provide the session or the technician to clock out.");
    }
}

public sealed class EndClockSessionCommandHandler : IRequestHandler<EndClockSessionCommand, ClockOutResultDto>
{
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IUnitOfWork _unitOfWork;

    public EndClockSessionCommandHandler(
        IClockSessionRepository clockSessionRepository,
        ITimeEntryRepository timeEntryRepository,
        IUnitOfWork unitOfWork)
    {
        _clockSessionRepository = clockSessionRepository;
        _timeEntryRepository = timeEntryRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClockOutResultDto> Handle(EndClockSessionCommand command, CancellationToken cancellationToken)
    {
        ClockSession? session;

        if (!string.IsNullOrWhiteSpace(command.SessionId))
        {
            session = await _clockSessionRepository.GetByIdAsync(command.SessionId, cancellationToken)
                ?? throw new NotFoundException("Clock session", command.SessionId);
        }
        else
        {
            session = await _clockSessionRepository.GetOpenByTechnicianAsync(
                command.TechnicianId!, cancellationToken);

            if (session is null)
            {
                throw new ConflictException("This technician is not clocked in.");
            }
        }

        if (!string.IsNullOrWhiteSpace(command.Notes))
        {
            session.UpdateNotes(command.Notes);
        }

        session.Close(command.EndedAtUtc, command.BreakMinutes);

        // The booked hour is the point of the whole workflow: attendance has
        // to reach the ledger that job costing and reports already read.
        var entry = TimeEntry.FromSession(session);

        await _timeEntryRepository.AddAsync(entry, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ClockOutResultDto(session.ToDto(DateTime.UtcNow), entry.ToDto());
    }
}
