using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Application.TimeTracking.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.CreateTimeEntry;

/// <summary>
/// Books time against a job (or the workshop in general). Callers may send
/// minutes or hours; minutes win, because the stopwatch counts minutes and
/// the form offers hours. The technician name is denormalised into the line
/// on purpose: timesheets must still print a name after the person leaves.
/// </summary>
public sealed record CreateTimeEntryCommand(
    string? Id,
    string EmployeeId,
    string? EmployeeName,
    string? Action,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    int? DurationMinutes,
    decimal? Hours,
    DateTime? StartedAtUtc,
    DateOnly? Date,
    string? Status) : IRequest<TimeEntryDto>;

public sealed class CreateTimeEntryCommandValidator : AbstractValidator<CreateTimeEntryCommand>
{
    public CreateTimeEntryCommandValidator()
    {
        RuleFor(x => x.Id).MaximumLength(TimeEntry.IdMaxLength);
        RuleFor(x => x.EmployeeId).NotEmpty().WithMessage("Select a technician.")
            .MaximumLength(TimeEntry.EmployeeIdMaxLength);
        RuleFor(x => x.EmployeeName).MaximumLength(TimeEntry.EmployeeNameMaxLength);
        RuleFor(x => x.JobCardId).MaximumLength(TimeEntry.JobCardIdMaxLength);
        RuleFor(x => x.JobRef).MaximumLength(TimeEntry.JobRefMaxLength);
        RuleFor(x => x.Notes).MaximumLength(TimeEntry.NotesMaxLength);
        RuleFor(x => x.DurationMinutes)
            .InclusiveBetween(0, TimeEntry.MaxDurationMinutes)
            .When(x => x.DurationMinutes.HasValue);
        RuleFor(x => x.Hours)
            .InclusiveBetween(0m, 24m)
            .WithMessage($"A single time entry cannot exceed {TimeEntry.MaxDurationMinutes / 60} hours.")
            .When(x => x.Hours.HasValue);
        RuleFor(x => x.Action)
            .Must(action => TimeEntryActionMapper.TryFromLabel(action, out _))
            .WithMessage("Action must be one of: job_labour, clock_in, clock_out, job_start, job_pause, job_complete.")
            .When(x => !string.IsNullOrWhiteSpace(x.Action));
        RuleFor(x => x.Status)
            .Must(status => TimeEntryStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: pending, approved, rejected.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
    }
}

public sealed class CreateTimeEntryCommandHandler : IRequestHandler<CreateTimeEntryCommand, TimeEntryDto>
{
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateTimeEntryCommandHandler(
        ITimeEntryRepository timeEntryRepository,
        ITechnicianRepository technicianRepository,
        IUnitOfWork unitOfWork)
    {
        _timeEntryRepository = timeEntryRepository;
        _technicianRepository = technicianRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TimeEntryDto> Handle(CreateTimeEntryCommand command, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(command.EmployeeId, cancellationToken);

        var employeeName = !string.IsNullOrWhiteSpace(command.EmployeeName)
            ? command.EmployeeName
            : technician?.Name;

        if (string.IsNullOrWhiteSpace(employeeName))
        {
            throw new NotFoundException("Technician", command.EmployeeId);
        }

        var minutes = TimeSpans.ToMinutes(command.DurationMinutes, command.Hours);

        var entry = new TimeEntry(
            command.Id,
            command.EmployeeId,
            employeeName,
            command.Action,
            command.JobCardId,
            command.JobRef,
            command.Notes,
            minutes,
            command.StartedAtUtc,
            command.Date,
            null,
            command.Status);

        await _timeEntryRepository.AddAsync(entry, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return entry.ToDto();
    }
}
