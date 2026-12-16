using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.StartClockSession;

/// <summary>
/// Clocks a technician in, optionally pointed at the job card they are
/// starting. One person can only be clocked in once: the old frontend happily
/// created a second open session, which left the day impossible to close.
/// </summary>
public sealed record StartClockSessionCommand(
    string TechnicianId,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    DateTime? StartedAtUtc) : IRequest<ClockSessionDto>;

public sealed class StartClockSessionCommandValidator : AbstractValidator<StartClockSessionCommand>
{
    public StartClockSessionCommandValidator()
    {
        RuleFor(x => x.TechnicianId).NotEmpty().WithMessage("Select a technician.")
            .MaximumLength(ClockSession.TechnicianIdMaxLength);
        RuleFor(x => x.JobCardId).MaximumLength(ClockSession.JobCardIdMaxLength);
        RuleFor(x => x.JobRef).MaximumLength(ClockSession.JobRefMaxLength);
        RuleFor(x => x.Notes).MaximumLength(ClockSession.NotesMaxLength);
    }
}

public sealed class StartClockSessionCommandHandler : IRequestHandler<StartClockSessionCommand, ClockSessionDto>
{
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IUnitOfWork _unitOfWork;

    public StartClockSessionCommandHandler(
        IClockSessionRepository clockSessionRepository,
        ITechnicianRepository technicianRepository,
        IUnitOfWork unitOfWork)
    {
        _clockSessionRepository = clockSessionRepository;
        _technicianRepository = technicianRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClockSessionDto> Handle(StartClockSessionCommand command, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(command.TechnicianId, cancellationToken)
            ?? throw new NotFoundException("Technician", command.TechnicianId);

        Guard.AggregateShouldSatisfy(
            technician.IsActive,
            $"{technician.Name} is marked inactive and cannot clock in.");

        var open = await _clockSessionRepository.GetOpenByTechnicianAsync(command.TechnicianId, cancellationToken);
        if (open is not null)
        {
            throw new ConflictException(
                $"{technician.Name} is already clocked in since {open.StartedAtUtc:HH:mm} UTC. Clock them out first.");
        }

        var session = new ClockSession(
            id: null,
            command.TechnicianId,
            technician.Name,
            command.JobCardId,
            command.JobRef,
            command.StartedAtUtc,
            command.Notes);

        await _clockSessionRepository.AddAsync(session, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return session.ToDto(DateTime.UtcNow);
    }
}
